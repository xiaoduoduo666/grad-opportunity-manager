import { beforeEach, describe, expect, it } from 'vitest'
import { db, ensureMeta } from '@/data/db'
import { milestoneRepo, opportunityRepo, taskRepo, backupRepo } from '@/data'
import { buildAgenda, todayTasks } from '@/domain/rules'
import { EMPTY_FILTERS, filterOpportunities } from '@/domain/filters'
import { nowInTz, toStorage } from '@/domain/time'
import type { OpportunityCategory, Priority } from '@/domain/enums'

const CATEGORIES: OpportunityCategory[] = ['postgrad', 'job', 'internship', 'other']
const PRIORITIES: Priority[] = ['high', 'medium', 'low']

beforeEach(async () => {
  await db.delete()
  await db.open()
  await ensureMeta()
})

/** 批量写入 count 个机会，每个带 1 个节点 + 1 个任务 */
async function seedMany(count: number) {
  const base = nowInTz()
  for (let i = 0; i < count; i += 1) {
    const opp = await opportunityRepo.create({
      name: `机会 ${i}`,
      category: CATEGORIES[i % CATEGORIES.length],
      organization: `单位 ${i % 37}`,
      city: i % 2 === 0 ? '北京' : '上海',
      tags: [`标签${i % 11}`],
      status: 'watching',
      priority: PRIORITIES[i % PRIORITIES.length],
      archived: i % 50 === 0,
    })
    await milestoneRepo.create({
      opportunityId: opp.id,
      type: 'applyDeadline',
      // 覆盖已过期 / 今日 / 未来 / 待确认四种情况
      dueAt: i % 4 === 3 ? null : toStorage(base.add((i % 20) - 5, 'day')),
      status: 'pending',
    })
    await taskRepo.create({
      opportunityId: opp.id,
      name: `任务 ${i}`,
      dueAt: i % 3 === 0 ? null : toStorage(base.add((i % 9) - 2, 'day')),
      priority: PRIORITIES[i % PRIORITIES.length],
      status: i % 7 === 0 ? 'done' : 'pending',
    })
  }
}

describe('零记录边界', () => {
  it('空库下各派生结果均为空且不抛错', async () => {
    const [opportunities, milestones, tasks] = await Promise.all([
      opportunityRepo.list(),
      milestoneRepo.list(),
      taskRepo.list(),
    ])
    expect(opportunities).toHaveLength(0)

    const buckets = buildAgenda(opportunities, milestones, tasks)
    const total =
      buckets.overdue.length +
      buckets.today.length +
      buckets.next3Days.length +
      buckets.next7Days.length +
      buckets.later.length +
      buckets.tbd.length
    expect(total).toBe(0)
    expect(todayTasks(buckets)).toHaveLength(0)
    expect(filterOpportunities(opportunities, EMPTY_FILTERS, milestones, tasks)).toHaveLength(0)

    const backup = await backupRepo.exportAll()
    expect(backup.opportunities).toHaveLength(0)
    expect(backup.milestones).toHaveLength(0)
    expect(backup.tasks).toHaveLength(0)
  })
})

describe('500 条记录边界与性能', () => {
  it('读取、分组、筛选、备份在 500 个机会下保持正确且够快', async () => {
    await seedMany(500)

    const [opportunities, milestones, tasks] = await Promise.all([
      opportunityRepo.list({ includeArchived: true }),
      milestoneRepo.list(),
      taskRepo.list(),
    ])
    expect(opportunities).toHaveLength(500)
    expect(milestones).toHaveLength(500)
    expect(tasks).toHaveLength(500)
    // list() 默认排除归档（每 50 个一个）
    expect(await opportunityRepo.list()).toHaveLength(490)

    const t0 = performance.now()
    const buckets = buildAgenda(opportunities, milestones, tasks)
    const agendaMs = performance.now() - t0

    const bucketed = [
      ...buckets.overdue,
      ...buckets.today,
      ...buckets.next3Days,
      ...buckets.next7Days,
      ...buckets.later,
      ...buckets.tbd,
    ]
    // 已归档（每 50 个一个）与已完成任务都不进待办（BR-6）
    expect(bucketed.length).toBeGreaterThan(0)
    expect(new Set(bucketed.map((i) => i.id)).size).toBe(bucketed.length)
    expect(todayTasks(buckets).every((i) => i.kind === 'task')).toBe(true)

    const t1 = performance.now()
    const filtered = filterOpportunities(
      opportunities,
      { ...EMPTY_FILTERS, keyword: '机会 1', categories: ['internship'], sort: 'dueSoon' },
      milestones,
      tasks,
    )
    const filterMs = performance.now() - t1
    expect(filtered.every((o) => o.category === 'internship' && !o.archived)).toBe(true)

    const t2 = performance.now()
    const backup = await backupRepo.exportAll()
    const exportMs = performance.now() - t2
    expect(backup.opportunities).toHaveLength(500)

    // 纯计算部分应远快于一帧预算，导出允许更宽松
    expect(agendaMs).toBeLessThan(300)
    expect(filterMs).toBeLessThan(300)
    expect(exportMs).toBeLessThan(3000)
  }, 60_000)
})
