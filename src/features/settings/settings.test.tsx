import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { db, ensureMeta } from '@/data/db'
import { backupRepo, milestoneRepo, opportunityRepo, taskRepo, META_KEYS } from '@/data'
import { getMeta } from '@/data/db'
import { renderApp } from '@/test/renderApp'

beforeEach(async () => {
  await db.delete()
  await db.open()
  await ensureMeta()
  // jsdom 没有 createObjectURL，导出用它触发下载
  URL.createObjectURL = vi.fn(() => 'blob:mock')
  URL.revokeObjectURL = vi.fn()
})

afterEach(async () => {
  vi.restoreAllMocks()
  await db.delete()
})

async function seedOne() {
  const opp = await opportunityRepo.create({
    name: '字节跳动后端实习',
    category: 'internship',
    organization: '字节跳动',
    tags: ['后端'],
    status: 'watching',
    priority: 'high',
  })
  await milestoneRepo.create({
    opportunityId: opp.id,
    type: 'applyDeadline',
    dueAt: null,
    status: 'tbd',
  })
  await taskRepo.create({
    opportunityId: opp.id,
    name: '改简历',
    dueAt: null,
    priority: 'high',
    status: 'pending',
  })
  return opp
}

describe('设置页备份与清空', () => {
  it('导出会记录上次导出时间', async () => {
    const user = userEvent.setup()
    await seedOne()
    renderApp('/settings')

    await user.click(await screen.findByRole('button', { name: /导出 JSON/ }))
    await waitFor(async () => {
      expect(await getMeta<string>(META_KEYS.lastExportedAt)).toBeDefined()
    })
    expect(URL.createObjectURL).toHaveBeenCalled()
  })

  it('导入备份文件后数据恢复（覆盖模式）', async () => {
    const user = userEvent.setup()
    const opp = await seedOne()
    const backup = await backupRepo.exportAll()
    await backupRepo.clearAll()
    expect(await opportunityRepo.list()).toHaveLength(0)

    renderApp('/settings')
    await user.click(await screen.findByRole('radio', { name: /覆盖/ }))

    const file = new File([JSON.stringify(backup)], 'backup.json', { type: 'application/json' })
    const input = document.querySelector('input[type="file"]') as HTMLInputElement
    await user.upload(input, file)

    await waitFor(async () => {
      expect(await opportunityRepo.get(opp.id)).toBeDefined()
    })
    expect(await milestoneRepo.listByOpportunity(opp.id)).toHaveLength(1)
    expect(await taskRepo.listByOpportunity(opp.id)).toHaveLength(1)
  })

  it('清空数据需要输入「确认清空」，输入错误不会删除（BR-8）', async () => {
    const user = userEvent.setup()
    const opp = await seedOne()
    renderApp('/settings')

    await user.click(await screen.findByRole('button', { name: /清空全部数据/ }))
    const dialog = await screen.findByRole('dialog')

    // 不输入直接确认：数据仍在
    await user.click(await screen.findByRole('button', { name: /确认清空/ }))
    expect(await opportunityRepo.get(opp.id)).toBeDefined()

    await user.type(screen.getByLabelText('输入确认清空'), '确认清空')
    await user.click(await screen.findByRole('button', { name: /确认清空/ }))

    await waitFor(async () => {
      expect(await opportunityRepo.get(opp.id)).toBeUndefined()
    })
    expect(await milestoneRepo.list()).toHaveLength(0)
    expect(await taskRepo.list()).toHaveLength(0)
    expect(dialog).toBeTruthy()
  })
})
