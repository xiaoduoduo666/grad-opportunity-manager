import { describe, expect, it } from 'vitest'
import dayjs from 'dayjs'
import { EMPTY_FILTERS, filterOpportunities, opportunityMatches } from '@/domain/filters'
import { toStorage } from '@/domain/time'
import type { Milestone, Opportunity, Task } from '@/domain/types'

function opp(patch: Partial<Opportunity> = {}): Opportunity {
  return {
    id: 'opp-1',
    name: '清华大学计算机系保研',
    category: 'postgrad',
    organization: '清华大学',
    unit: '计算机系',
    direction: '计算机视觉',
    city: '北京',
    tags: ['保研', 'CV'],
    status: 'preparing',
    priority: 'high',
    archived: false,
    createdAt: '2026-08-01T00:00:00.000Z',
    updatedAt: '2026-08-01T00:00:00.000Z',
    ...patch,
  }
}

function ms(patch: Partial<Milestone> = {}): Milestone {
  return {
    id: 'ms-1',
    opportunityId: 'opp-1',
    type: 'applyDeadline',
    dueAt: toStorage(dayjs('2026-09-20T23:59:00')),
    status: 'pending',
    createdAt: '2026-08-01T00:00:00.000Z',
    updatedAt: '2026-08-01T00:00:00.000Z',
    ...patch,
  }
}

function task(patch: Partial<Task> = {}): Task {
  return {
    id: 'task-1',
    opportunityId: 'opp-1',
    name: '准备个人陈述',
    dueAt: toStorage(dayjs('2026-09-16T18:00:00')),
    priority: 'medium',
    status: 'pending',
    createdAt: '2026-08-01T00:00:00.000Z',
    updatedAt: '2026-08-01T00:00:00.000Z',
    ...patch,
  }
}

describe('机会筛选', () => {
  const milestones = [ms()]
  const tasks = [task()]

  it('默认不含归档', () => {
    expect(opportunityMatches(opp({ archived: true }), EMPTY_FILTERS, milestones, tasks)).toBe(false)
    expect(opportunityMatches(opp(), EMPTY_FILTERS, milestones, tasks)).toBe(true)
  })

  it('includeArchived 时可看到归档', () => {
    expect(
      opportunityMatches(opp({ archived: true }), { ...EMPTY_FILTERS, includeArchived: true }, milestones, tasks),
    ).toBe(true)
  })

  it('关键词匹配名称与组织', () => {
    expect(opportunityMatches(opp(), { ...EMPTY_FILTERS, keyword: '清华' }, milestones, tasks)).toBe(true)
    expect(opportunityMatches(opp(), { ...EMPTY_FILTERS, keyword: '阿里' }, milestones, tasks)).toBe(false)
  })

  it('类型 / 状态 / 优先级多选为并集内匹配', () => {
    expect(opportunityMatches(opp(), { ...EMPTY_FILTERS, categories: ['job'] }, milestones, tasks)).toBe(false)
    expect(opportunityMatches(opp(), { ...EMPTY_FILTERS, categories: ['postgrad', 'job'] }, milestones, tasks)).toBe(
      true,
    )
    expect(opportunityMatches(opp(), { ...EMPTY_FILTERS, priorities: ['low'] }, milestones, tasks)).toBe(false)
  })

  it('截止时间范围命中任一节点或任务即可', () => {
    const from = toStorage(dayjs('2026-09-16T00:00:00'))
    const to = toStorage(dayjs('2026-09-16T23:59:59'))
    expect(opportunityMatches(opp(), { ...EMPTY_FILTERS, dueFrom: from, dueTo: to }, milestones, tasks)).toBe(true)
    const missFrom = toStorage(dayjs('2026-10-01T00:00:00'))
    expect(opportunityMatches(opp(), { ...EMPTY_FILTERS, dueFrom: missFrom }, milestones, tasks)).toBe(false)
  })

  it('排序：最近截止在前，无截止排后', () => {
    const a = opp({ id: 'a', name: 'A', priority: 'low' })
    const b = opp({ id: 'b', name: 'B', priority: 'high' })
    const result = filterOpportunities(
      [a, b],
      EMPTY_FILTERS,
      [ms({ id: 'm-a', opportunityId: 'a', dueAt: toStorage(dayjs('2026-12-01T10:00:00')) })],
      [task({ id: 't-b', opportunityId: 'b', dueAt: toStorage(dayjs('2026-09-01T10:00:00')) })],
    )
    expect(result.map((o) => o.id)).toEqual(['b', 'a'])
  })
})
