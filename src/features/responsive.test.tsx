import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import { db, ensureMeta } from '@/data/db'
import { milestoneRepo, opportunityRepo, taskRepo } from '@/data'
import { renderApp } from '@/test/renderApp'

const DESKTOP_WIDTH = window.innerWidth

function setWidth(width: number) {
  Object.defineProperty(window, 'innerWidth', { writable: true, configurable: true, value: width })
  window.dispatchEvent(new Event('resize'))
}

beforeEach(async () => {
  await db.delete()
  await db.open()
  await ensureMeta()
})

afterEach(async () => {
  setWidth(DESKTOP_WIDTH)
  await db.delete()
})

async function seedOne() {
  const opp = await opportunityRepo.create({
    name: '字节跳动后端实习',
    category: 'internship',
    organization: '字节跳动',
    tags: [],
    status: 'watching',
    priority: 'high',
  })
  const milestone = await milestoneRepo.create({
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
  return { opp, milestone }
}

describe('移动端窄屏（375px）', () => {
  it('用卡片列表与底部导航替代表格与侧边栏', async () => {
    await seedOne()
    setWidth(375)
    renderApp('/opportunities')

    await waitFor(() => {
      expect(screen.getByRole('navigation', { name: '主导航' })).toBeInTheDocument()
    })
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
    expect(await screen.findByRole('link', { name: /字节跳动后端实习/ })).toBeInTheDocument()

    const nav = screen.getByRole('navigation', { name: '主导航' })
    for (const label of ['首页', '机会', '日历', '设置']) {
      expect(nav).toHaveTextContent(label)
    }
  })

  it('桌面宽度下渲染表格', async () => {
    await seedOne()
    renderApp('/opportunities')
    expect(await screen.findByRole('table')).toBeInTheDocument()
  })
})
