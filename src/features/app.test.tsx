import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { db, ensureMeta } from '@/data/db'
import { milestoneRepo, opportunityRepo, taskRepo } from '@/data'
import { renderApp } from '@/test/renderApp'
import { nowIso } from '@/domain/time'

beforeEach(async () => {
  await db.delete()
  await db.open()
  await ensureMeta()
})

afterEach(async () => {
  await db.delete()
})

async function seed() {
  const opp = await opportunityRepo.create({
    name: '字节跳动后端实习',
    category: 'internship',
    organization: '字节跳动',
    officialUrl: 'https://jobs.bytedance.com/notice',
    applyUrl: 'https://jobs.bytedance.com/apply',
    tags: ['后端'],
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
    milestoneId: milestone.id,
  })
  return { opp, milestone }
}

describe('列表三态（BR-10）', () => {
  it('无数据时显示空状态与引导', async () => {
    renderApp('/opportunities')
    expect(await screen.findByText('还没有机会')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '创建第一个机会' })).toBeInTheDocument()
  })

  it('有数据时渲染机会行', async () => {
    await seed()
    renderApp('/opportunities')
    expect(await screen.findByRole('link', { name: /字节跳动后端实习/ })).toBeInTheDocument()
  })
})

describe('详情页（BR-1 / BR-2 / BR-5）', () => {
  it('两个链接分别渲染为独立按钮', async () => {
    const { opp } = await seed()
    renderApp(`/opportunities/${opp.id}`)
    const official = await screen.findByRole('link', { name: '官方公告' })
    const apply = screen.getByRole('link', { name: '投递入口' })
    expect(official).toHaveAttribute('href', 'https://jobs.bytedance.com/notice')
    expect(apply).toHaveAttribute('href', 'https://jobs.bytedance.com/apply')
  })

  it('一个机会可以挂多个节点，无截止时间显示「待确认」', async () => {
    const { opp } = await seed()
    await milestoneRepo.create({ opportunityId: opp.id, type: 'writtenExam', dueAt: null, status: 'tbd' })
    await milestoneRepo.create({ opportunityId: opp.id, type: 'interview', dueAt: null, status: 'tbd' })
    renderApp(`/opportunities/${opp.id}`)
    expect(await screen.findByRole('tab', { name: '时间节点（3）' })).toBeInTheDocument()
    expect(screen.getAllByText('待确认').length).toBeGreaterThan(0)
  })
})

describe('删除二次确认（BR-8）', () => {
  it('机会删除需要在弹窗中再次确认，并显示级联数量', async () => {
    const user = userEvent.setup()
    const { opp } = await seed()
    renderApp('/opportunities')

    const table = await screen.findByRole('table')
    const link = await within(table).findByRole('link', { name: /字节跳动后端实习/ })
    const row = link.closest('tr')
    expect(row).not.toBeNull()
    // antd 会在两个汉字之间插入空格，因此用正则匹配无障碍名称
    await user.click(within(row as HTMLElement).getByRole('button', { name: /删\s*除/ }))

    const dialog = await screen.findByRole('dialog')
    expect(dialog).toHaveTextContent('1 个时间节点')
    expect(dialog).toHaveTextContent('1 个任务')

    // 只打开弹窗不会删除
    expect(await opportunityRepo.get(opp.id)).toBeDefined()

    await user.click(within(dialog).getByRole('button', { name: /删\s*除/ }))
    await waitFor(async () => {
      expect(await opportunityRepo.get(opp.id)).toBeUndefined()
    })
  })
})

describe('可访问性基线', () => {
  it('筛选控件都有关联标签，可用 label 定位', async () => {
    renderApp('/opportunities')
    expect(await screen.findByLabelText('关键词')).toBeInTheDocument()
    for (const label of ['类型', '状态', '优先级', '排序', '方向', '城市', '标签', '归档']) {
      expect(screen.getByLabelText(label)).toBeInTheDocument()
    }
  })

  it('任务完成勾选框有可读名称，且可用键盘操作', async () => {
    const user = userEvent.setup()
    const { opp } = await seed()
    renderApp(`/opportunities/${opp.id}`)

    await user.click(await screen.findByRole('tab', { name: /任务/ }))
    const checkbox = await screen.findByRole('checkbox', { name: '标记「改简历」完成' })
    checkbox.focus()
    await user.keyboard('[Space]')
    await waitFor(async () => {
      const [task] = await taskRepo.listByOpportunity(opp.id)
      expect(task.status).toBe('done')
      expect(task.completedAt).not.toBeNull()
    })
  })
})

describe('表单校验（BR-9）', () => {
  it('名称必填、链接必须是 http(s)', async () => {
    const user = userEvent.setup()
    renderApp('/opportunities/new')

    await user.click(await screen.findByRole('button', { name: /创\s*建/ }))
    expect(await screen.findByText('请填写名称')).toBeInTheDocument()

    await user.type(screen.getByLabelText('名称'), '清华大学计算机系夏令营')
    await user.type(screen.getByLabelText('官方公告链接'), 'not-a-url')
    await user.click(screen.getByRole('button', { name: /创\s*建/ }))
    expect(await screen.findByText(/需为 http 或 https 链接/)).toBeInTheDocument()

    // 校验未通过时不应写库
    expect(await opportunityRepo.list()).toHaveLength(0)
  })
})

describe('节点与任务删除同样二次确认（BR-8）', () => {
  it('删除时间节点需确认', async () => {
    const user = userEvent.setup()
    const { opp, milestone } = await seed()
    renderApp(`/opportunities/${opp.id}`)

    const table = await screen.findByRole('table')
    await user.click(within(table).getAllByRole('button', { name: /删\s*除/ })[0])
    const dialog = await screen.findByRole('dialog')
    expect(dialog).toHaveTextContent('删除这个时间节点？')
    expect(await milestoneRepo.get(milestone.id)).toBeDefined()

    await user.click(within(dialog).getByRole('button', { name: /删\s*除/ }))
    await waitFor(async () => {
      expect(await milestoneRepo.get(milestone.id)).toBeUndefined()
    })
    // 级联规则：节点删除只解绑任务，任务本身保留
    expect(await taskRepo.listByOpportunity(opp.id)).toHaveLength(1)
  })

  it('删除任务需确认', async () => {
    const user = userEvent.setup()
    const { opp } = await seed()
    renderApp(`/opportunities/${opp.id}`)

    await user.click(await screen.findByRole('tab', { name: /任务/ }))
    const rows = await screen.findAllByRole('row')
    const taskRow = rows.find((row) => row.textContent?.includes('改简历'))
    await user.click(within(taskRow as HTMLElement).getByRole('button', { name: /删\s*除/ }))

    const dialog = await screen.findByRole('dialog')
    expect(dialog).toHaveTextContent('删除这个任务？')
    expect(await taskRepo.listByOpportunity(opp.id)).toHaveLength(1)

    await user.click(within(dialog).getByRole('button', { name: /删\s*除/ }))
    await waitFor(async () => {
      expect(await taskRepo.listByOpportunity(opp.id)).toHaveLength(0)
    })
  })
})

describe('新建机会时直接设置时间节点', () => {
  it('填了节点类型与截止时间就一并创建节点，无需再进详情页添加', async () => {
    const user = userEvent.setup()
    renderApp('/opportunities/new')

    await user.type(await screen.findByLabelText('名称'), '腾讯前端实习')

    // 时间节点类型：报名截止
    await user.click(screen.getByLabelText('时间节点类型'))
    await user.click(await screen.findByTitle('报名截止'))

    await user.click(screen.getByRole('button', { name: /创\s*建/ }))

    await waitFor(async () => {
      const [opp] = await opportunityRepo.list()
      expect(opp).toBeDefined()
      const milestones = await milestoneRepo.listByOpportunity(opp.id)
      expect(milestones).toHaveLength(1)
      expect(milestones[0].type).toBe('applyDeadline')
      // 没填时间 ⇒ 待确认，不猜日期（BR-5）
      expect(milestones[0].dueAt).toBeNull()
      expect(milestones[0].status).toBe('tbd')
    })
  })

  it('不选类型也不填时间就不创建节点', async () => {
    const user = userEvent.setup()
    renderApp('/opportunities/new')

    await user.type(await screen.findByLabelText('名称'), '阿里巴巴后端实习')
    await user.click(screen.getByRole('button', { name: /创\s*建/ }))

    await waitFor(async () => {
      const [opp] = await opportunityRepo.list()
      expect(opp).toBeDefined()
      expect(await milestoneRepo.listByOpportunity(opp.id)).toHaveLength(0)
    })
  })
})

describe('归档与过期语义（BR-6 / BR-7）', () => {
  it('归档机会后其事项不出现在首页待办', async () => {
    const { opp } = await seed()
    await milestoneRepo.create({
      opportunityId: opp.id,
      type: 'applyDeadline',
      dueAt: nowIso(),
      status: 'pending',
    })
    await opportunityRepo.setArchived(opp.id, true)
    renderApp('/')
    await waitFor(() => {
      expect(screen.queryByText('字节跳动后端实习')).not.toBeInTheDocument()
    })
  })

  it('节点过期不会改动机会状态', async () => {
    const { opp } = await seed()
    await milestoneRepo.create({
      opportunityId: opp.id,
      type: 'applyDeadline',
      dueAt: '2020-01-01T00:00:00.000Z',
      status: 'pending',
    })
    renderApp(`/opportunities/${opp.id}`)
    expect((await screen.findAllByText(/已过期/)).length).toBeGreaterThan(0)
    const after = await opportunityRepo.get(opp.id)
    expect(after?.status).toBe('watching')
  })
})
