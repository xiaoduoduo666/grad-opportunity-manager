import { describe, expect, it } from 'vitest'
import dayjs from 'dayjs'
import { fromStorage, toStorage } from '@/domain/time'
import {
  buildAgenda,
  bucketByDue,
  compareByDue,
  isActionableMilestone,
  isActionableTask,
  isMilestoneOverdue,
  isTaskOverdue,
  milestoneDisplayTitle,
  milestoneToAgendaItem,
  taskToAgendaItem,
  todayTasks,
} from '@/domain/rules'
import type { Milestone, Opportunity, Task } from '@/domain/types'

const NOW = fromStorage('2026-09-15T02:00:00.000Z') // 北京时间 2026-09-15 10:00
const at = (beijing: string) => toStorage(dayjs(beijing))

function makeOpportunity(patch: Partial<Opportunity> = {}): Opportunity {
  return {
    id: 'opp-1',
    name: '清华大学计算机系保研',
    category: 'postgrad',
    tags: [],
    status: 'preparing',
    priority: 'high',
    archived: false,
    archivedAt: null,
    createdAt: '2026-08-01T00:00:00.000Z',
    updatedAt: '2026-08-01T00:00:00.000Z',
    ...patch,
  }
}

function makeMilestone(patch: Partial<Milestone> = {}): Milestone {
  return {
    id: 'ms-1',
    opportunityId: 'opp-1',
    type: 'applyDeadline',
    dueAt: at('2026-09-20T23:59:00'),
    status: 'pending',
    createdAt: '2026-08-01T00:00:00.000Z',
    updatedAt: '2026-08-01T00:00:00.000Z',
    ...patch,
  }
}

function makeTask(patch: Partial<Task> = {}): Task {
  return {
    id: 'task-1',
    opportunityId: 'opp-1',
    name: '准备个人陈述',
    dueAt: at('2026-09-16T18:00:00'),
    priority: 'medium',
    status: 'pending',
    createdAt: '2026-08-01T00:00:00.000Z',
    updatedAt: '2026-08-01T00:00:00.000Z',
    ...patch,
  }
}

describe('BR-6 待办可见性：完成/放弃/归档不进待办', () => {
  it('待处理节点可进待办', () => {
    expect(isActionableMilestone(makeMilestone(), makeOpportunity())).toBe(true)
  })

  it('节点终态（已完成/已错过/不适用）不进待办', () => {
    for (const status of ['done', 'missed', 'na'] as const) {
      expect(isActionableMilestone(makeMilestone({ status }), makeOpportunity())).toBe(false)
    }
  })

  it('节点非终态（待确认/待处理/进行中）进待办', () => {
    for (const status of ['tbd', 'pending', 'inProgress'] as const) {
      expect(isActionableMilestone(makeMilestone({ status }), makeOpportunity())).toBe(true)
    }
  })

  it('任务终态（已完成/已放弃）不进待办', () => {
    for (const status of ['done', 'abandoned'] as const) {
      expect(isActionableTask(makeTask({ status }), makeOpportunity())).toBe(false)
    }
  })

  it('归档机会下的节点与任务都不进待办', () => {
    const archived = makeOpportunity({ archived: true })
    expect(isActionableMilestone(makeMilestone(), archived)).toBe(false)
    expect(isActionableTask(makeTask(), archived)).toBe(false)
  })

  it('机会已放弃但未归档时，其未完成事项仍可见（状态独立，BR-7）', () => {
    const abandoned = makeOpportunity({ status: 'abandoned' })
    expect(isActionableMilestone(makeMilestone(), abandoned)).toBe(true)
  })

  it('找不到所属机会时不进待办', () => {
    expect(isActionableMilestone(makeMilestone(), undefined)).toBe(false)
    expect(isActionableTask(makeTask(), undefined)).toBe(false)
  })
})

describe('BR-7 过期 ≠ 机会结束：过期只是展示层派生', () => {
  it('未完成且已过截止时间 → 显示过期', () => {
    const overdue = makeMilestone({ dueAt: at('2026-09-14T23:59:00') })
    expect(isMilestoneOverdue(overdue, NOW)).toBe(true)
  })

  it('已完成的节点即使超时也不显示过期', () => {
    const done = makeMilestone({ dueAt: at('2026-09-14T23:59:00'), status: 'done' })
    expect(isMilestoneOverdue(done, NOW)).toBe(false)
  })

  it('无截止时间不显示过期（BR-5）', () => {
    expect(isMilestoneOverdue(makeMilestone({ dueAt: null, status: 'tbd' }), NOW)).toBe(false)
  })

  it('过期判定不读写机会 status —— 过期节点不改变机会状态字段', () => {
    const opp = makeOpportunity({ status: 'preparing' })
    const overdue = makeMilestone({ dueAt: at('2026-09-01T10:00:00') })
    expect(isMilestoneOverdue(overdue, NOW)).toBe(true)
    // 关键断言：判定后机会状态原样不变，节点状态也原样不变
    expect(opp.status).toBe('preparing')
    expect(overdue.status).toBe('pending')
  })

  it('任务过期同理', () => {
    expect(isTaskOverdue(makeTask({ dueAt: at('2026-09-01T10:00:00') }), NOW)).toBe(true)
    expect(isTaskOverdue(makeTask({ dueAt: at('2026-09-01T10:00:00'), status: 'done' }), NOW)).toBe(false)
  })
})

describe('节点标题展示', () => {
  it('自定义类型用 customTypeLabel', () => {
    const ms = makeMilestone({ type: 'custom', customTypeLabel: '导师面谈' })
    expect(milestoneDisplayTitle(ms)).toBe('导师面谈')
  })

  it('自定义类型缺标签时回退为「自定义」', () => {
    const ms = makeMilestone({ type: 'custom', customTypeLabel: '  ' })
    expect(milestoneDisplayTitle(ms)).toBe('自定义')
  })

  it('有补充标题时拼接', () => {
    const ms = makeMilestone({ type: 'interview', title: '第二轮技术面' })
    expect(milestoneDisplayTitle(ms)).toBe('面试 · 第二轮技术面')
  })

  it('无补充标题时只显示类型', () => {
    expect(milestoneDisplayTitle(makeMilestone({ type: 'writtenExam' }))).toBe('笔试')
  })
})

describe('AgendaItem 转换', () => {
  it('节点继承所属机会的优先级', () => {
    const opp = makeOpportunity({ priority: 'high' })
    const item = milestoneToAgendaItem(makeMilestone(), opp, NOW)
    expect(item.priority).toBe('high')
    expect(item.kind).toBe('milestone')
    expect(item.opportunityName).toBe('清华大学计算机系保研')
  })

  it('任务用自身优先级', () => {
    const item = taskToAgendaItem(makeTask({ priority: 'low' }), makeOpportunity({ priority: 'high' }), NOW)
    expect(item.priority).toBe('low')
    expect(item.typeLabel).toBe('任务')
  })
})

describe('compareByDue 排序', () => {
  it('按截止时间升序', () => {
    const early = milestoneToAgendaItem(makeMilestone({ dueAt: at('2026-09-16T10:00:00') }), makeOpportunity(), NOW)
    const late = milestoneToAgendaItem(makeMilestone({ dueAt: at('2026-09-18T10:00:00') }), makeOpportunity(), NOW)
    expect(compareByDue(early, late)).toBeLessThan(0)
    expect(compareByDue(late, early)).toBeGreaterThan(0)
  })

  it('无截止时间排在有截止时间之后', () => {
    const withDue = milestoneToAgendaItem(makeMilestone(), makeOpportunity(), NOW)
    const noDue = milestoneToAgendaItem(makeMilestone({ dueAt: null, status: 'tbd' }), makeOpportunity(), NOW)
    expect(compareByDue(withDue, noDue)).toBeLessThan(0)
    expect(compareByDue(noDue, withDue)).toBeGreaterThan(0)
  })

  it('同截止时间按优先级：高 → 中 → 低', () => {
    const same = at('2026-09-17T10:00:00')
    const high = taskToAgendaItem(makeTask({ dueAt: same, priority: 'high' }), makeOpportunity(), NOW)
    const low = taskToAgendaItem(makeTask({ dueAt: same, priority: 'low' }), makeOpportunity(), NOW)
    expect(compareByDue(high, low)).toBeLessThan(0)
  })
})

describe('bucketByDue 互斥且总数守恒（ADR-4）', () => {
  const opp = makeOpportunity()

  const items = [
    at('2026-09-10T10:00:00'), // overdue
    at('2026-09-15T09:00:00'), // overdue
    at('2026-09-15T20:00:00'), // today
    at('2026-09-16T10:00:00'), // next3Days
    at('2026-09-18T23:00:00'), // next3Days
    at('2026-09-19T00:00:00'), // next7Days
    at('2026-09-22T23:00:00'), // next7Days
    at('2026-09-23T00:00:00'), // later
    null, // tbd
  ].map((dueAt, i) =>
    taskToAgendaItem(makeTask({ id: `t-${i}`, dueAt, status: dueAt ? 'pending' : 'pending' }), opp, NOW),
  )

  const buckets = bucketByDue(items, NOW)

  it('各桶数量正确', () => {
    expect(buckets.overdue).toHaveLength(2)
    expect(buckets.today).toHaveLength(1)
    expect(buckets.next3Days).toHaveLength(2)
    expect(buckets.next7Days).toHaveLength(2)
    expect(buckets.later).toHaveLength(1)
    expect(buckets.tbd).toHaveLength(1)
  })

  it('总数守恒：各桶之和等于输入总数', () => {
    const total =
      buckets.overdue.length +
      buckets.today.length +
      buckets.next3Days.length +
      buckets.next7Days.length +
      buckets.later.length +
      buckets.tbd.length
    expect(total).toBe(items.length)
  })

  it('互斥：任一 id 只出现在一个桶中', () => {
    const seen = new Map<string, string>()
    for (const [bucketName, list] of Object.entries(buckets)) {
      for (const item of list) {
        expect(seen.has(item.id)).toBe(false)
        seen.set(item.id, bucketName)
      }
    }
    expect(seen.size).toBe(items.length)
  })

  it('next7Days 不包含 next3Days 的内容（互斥语义）', () => {
    const next3Ids = new Set(buckets.next3Days.map((i) => i.id))
    for (const item of buckets.next7Days) {
      expect(next3Ids.has(item.id)).toBe(false)
    }
  })

  it('桶内按截止时间升序', () => {
    const dues = buckets.overdue.map((i) => fromStorage(i.dueAt!).valueOf())
    expect(dues).toEqual([...dues].sort((a, b) => a - b))
  })
})

describe('buildAgenda 端到端', () => {
  const active = makeOpportunity({ id: 'opp-active', name: '字节跳动后端实习', priority: 'high' })
  const archived = makeOpportunity({ id: 'opp-archived', name: '已归档机会', archived: true })

  const milestones: Milestone[] = [
    makeMilestone({ id: 'ms-pending', opportunityId: 'opp-active', dueAt: at('2026-09-16T10:00:00') }),
    makeMilestone({ id: 'ms-done', opportunityId: 'opp-active', dueAt: at('2026-09-16T11:00:00'), status: 'done' }),
    makeMilestone({ id: 'ms-tbd', opportunityId: 'opp-active', dueAt: null, status: 'tbd' }),
    makeMilestone({ id: 'ms-archived', opportunityId: 'opp-archived', dueAt: at('2026-09-16T12:00:00') }),
    makeMilestone({ id: 'ms-orphan', opportunityId: 'opp-missing', dueAt: at('2026-09-16T13:00:00') }),
  ]

  const tasks: Task[] = [
    makeTask({ id: 'task-pending', opportunityId: 'opp-active', dueAt: at('2026-09-15T20:00:00') }),
    makeTask({ id: 'task-overdue', opportunityId: 'opp-active', dueAt: at('2026-09-14T20:00:00') }),
    makeTask({
      id: 'task-abandoned',
      opportunityId: 'opp-active',
      dueAt: at('2026-09-15T21:00:00'),
      status: 'abandoned',
    }),
  ]

  const buckets = buildAgenda([active, archived], milestones, tasks, NOW)
  const allIds = Object.values(buckets)
    .flat()
    .map((i) => i.id)

  it('排除已完成节点、已放弃任务（BR-6）', () => {
    expect(allIds).not.toContain('ms-done')
    expect(allIds).not.toContain('task-abandoned')
  })

  it('排除归档机会下的事项（BR-6）', () => {
    expect(allIds).not.toContain('ms-archived')
  })

  it('排除找不到机会的孤儿事项', () => {
    expect(allIds).not.toContain('ms-orphan')
  })

  it('保留待处理事项，无截止时间进 tbd（BR-5）', () => {
    expect(allIds).toContain('ms-pending')
    expect(buckets.tbd.map((i) => i.id)).toEqual(['ms-tbd'])
  })

  it('过期未完成任务进 overdue', () => {
    expect(buckets.overdue.map((i) => i.id)).toEqual(['task-overdue'])
  })

  it('今日到期', () => {
    expect(buckets.today.map((i) => i.id)).toEqual(['task-pending'])
  })

  it('todayTasks 只含任务，不含节点', () => {
    const result = todayTasks(buckets)
    expect(result.every((i) => i.kind === 'task')).toBe(true)
    expect(result.map((i) => i.id).sort()).toEqual(['task-overdue', 'task-pending'])
  })
})
