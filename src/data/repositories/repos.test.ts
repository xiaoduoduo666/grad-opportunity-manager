import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { db, ensureMeta, SCHEMA_VERSION } from '../db'
import { opportunityRepo } from './opportunityRepo'
import { milestoneRepo } from './milestoneRepo'
import { taskRepo } from './taskRepo'
import { backupRepo, parseBackup, BACKUP_APP_ID } from './backupRepo'
import type { OpportunityInput } from '@/domain/types'

const oppInput = (patch: Partial<OpportunityInput> = {}): OpportunityInput => ({
  name: '字节跳动后端实习',
  category: 'internship',
  tags: ['后端'],
  status: 'watching',
  priority: 'high',
  ...patch,
})

beforeEach(async () => {
  await db.delete()
  await db.open()
  await ensureMeta()
})

afterEach(async () => {
  await db.delete()
})

describe('opportunityRepo 级联与归档', () => {
  it('删除机会时级联删除节点与任务', async () => {
    const opp = await opportunityRepo.create(oppInput())
    await milestoneRepo.create({
      opportunityId: opp.id,
      type: 'interview',
      dueAt: '2026-09-20T15:59:00.000Z',
      status: 'pending',
    })
    await taskRepo.create({
      opportunityId: opp.id,
      name: '刷题',
      dueAt: '2026-09-18T10:00:00.000Z',
      priority: 'medium',
      status: 'pending',
    })
    const cascade = await opportunityRepo.countCascade(opp.id)
    expect(cascade).toEqual({ milestones: 1, tasks: 1 })

    await opportunityRepo.remove(opp.id)
    expect(await opportunityRepo.get(opp.id)).toBeUndefined()
    expect(await milestoneRepo.list()).toHaveLength(0)
    expect(await taskRepo.list()).toHaveLength(0)
  })

  it('归档不改 status（ADR-2 / BR-7）', async () => {
    const opp = await opportunityRepo.create(oppInput({ status: 'preparing' }))
    const archived = await opportunityRepo.setArchived(opp.id, true)
    expect(archived.archived).toBe(true)
    expect(archived.status).toBe('preparing')
    expect(archived.archivedAt).toBeTruthy()

    const restored = await opportunityRepo.setArchived(opp.id, false)
    expect(restored.archived).toBe(false)
    expect(restored.status).toBe('preparing')
    expect(restored.archivedAt).toBeNull()
  })

  it('默认 list 不含归档', async () => {
    const a = await opportunityRepo.create(oppInput({ name: '活跃' }))
    const b = await opportunityRepo.create(oppInput({ name: '归档候选' }))
    await opportunityRepo.setArchived(b.id, true)
    const listed = await opportunityRepo.list()
    expect(listed.map((o) => o.id)).toEqual([a.id])
    expect(await opportunityRepo.list({ includeArchived: true })).toHaveLength(2)
  })
})

describe('milestoneRepo 删除只解绑任务', () => {
  it('删除节点后任务仍在，milestoneId 置空', async () => {
    const opp = await opportunityRepo.create(oppInput())
    const ms = await milestoneRepo.create({
      opportunityId: opp.id,
      type: 'writtenExam',
      dueAt: null,
      status: 'tbd',
    })
    const task = await taskRepo.create({
      opportunityId: opp.id,
      milestoneId: ms.id,
      name: '打印准考证',
      dueAt: null,
      priority: 'high',
      status: 'pending',
    })
    expect(await milestoneRepo.countLinkedTasks(ms.id)).toBe(1)
    await milestoneRepo.remove(ms.id)
    const kept = await taskRepo.get(task.id)
    expect(kept).toBeTruthy()
    expect(kept?.milestoneId).toBeNull()
  })
})

describe('backupRepo 导出导入', () => {
  it('导出后清空再导入，数据完全恢复', async () => {
    const opp = await opportunityRepo.create(oppInput({ officialUrl: 'https://example.com/a', applyUrl: 'https://example.com/b' }))
    await milestoneRepo.create({
      opportunityId: opp.id,
      type: 'applyDeadline',
      dueAt: '2026-09-15T15:59:00.000Z',
      status: 'pending',
    })
    await taskRepo.create({
      opportunityId: opp.id,
      name: '网申',
      dueAt: '2026-09-14T10:00:00.000Z',
      priority: 'high',
      status: 'pending',
    })

    const exported = await backupRepo.exportAll()
    expect(exported.app).toBe(BACKUP_APP_ID)
    expect(exported.schemaVersion).toBe(SCHEMA_VERSION)
    expect(exported.opportunities).toHaveLength(1)
    expect(exported.opportunities[0]?.officialUrl).toBe('https://example.com/a')
    expect(exported.opportunities[0]?.applyUrl).toBe('https://example.com/b')

    await backupRepo.clearAll()
    expect(await opportunityRepo.list({ includeArchived: true })).toHaveLength(0)

    const result = await backupRepo.importAll(exported, 'replace')
    expect(result.opportunities).toBe(1)
    expect(result.milestones).toBe(1)
    expect(result.tasks).toBe(1)
    const restored = await opportunityRepo.list({ includeArchived: true })
    expect(restored[0]?.name).toBe(opp.name)
    expect(restored[0]?.officialUrl).toBe('https://example.com/a')
    expect(restored[0]?.applyUrl).toBe('https://example.com/b')
  })

  it('merge 模式跳过已有 id', async () => {
    const opp = await opportunityRepo.create(oppInput({ name: '本地已有' }))
    const backup = await backupRepo.exportAll()
    backup.opportunities[0] = { ...backup.opportunities[0]!, name: '备份里的新名字' }
    const result = await backupRepo.importAll(backup, 'merge')
    expect(result.skipped).toBeGreaterThan(0)
    expect(result.opportunities).toBe(0)
    const kept = await opportunityRepo.get(opp.id)
    expect(kept?.name).toBe('本地已有')
  })

  it('拒绝错误 app 标识与过高版本', () => {
    expect(() => parseBackup({ app: 'other', schemaVersion: 1, opportunities: [], milestones: [], tasks: [] })).toThrow(
      /不是本应用/,
    )
    expect(() =>
      parseBackup({ app: BACKUP_APP_ID, schemaVersion: 99, opportunities: [], milestones: [], tasks: [] }),
    ).toThrow(/高于当前应用/)
  })

  it('拒绝孤儿节点', () => {
    expect(() =>
      parseBackup({
        app: BACKUP_APP_ID,
        schemaVersion: 1,
        opportunities: [],
        milestones: [
          {
            id: 'ms',
            opportunityId: 'missing',
            type: 'interview',
            dueAt: null,
            status: 'tbd',
            createdAt: '2026-01-01T00:00:00.000Z',
            updatedAt: '2026-01-01T00:00:00.000Z',
          },
        ],
        tasks: [],
      }),
    ).toThrow(/不存在的机会/)
  })
})
