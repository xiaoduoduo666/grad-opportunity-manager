import { PRIORITY_WEIGHT, type OpportunityCategory, type OpportunityStatus, type Priority } from './enums'
import type { Milestone, Opportunity, Task } from './types'

export type SortKey = 'dueSoon' | 'updatedAt' | 'priority'

export interface OpportunityFilters {
  keyword: string
  categories: OpportunityCategory[]
  statuses: OpportunityStatus[]
  priorities: Priority[]
  direction: string
  city: string
  tags: string[]
  includeArchived: boolean
  /** UTC ISO 下界（含） */
  dueFrom: string | null
  /** UTC ISO 上界（含） */
  dueTo: string | null
  sort: SortKey
}

export const EMPTY_FILTERS: OpportunityFilters = {
  keyword: '',
  categories: [],
  statuses: [],
  priorities: [],
  direction: '',
  city: '',
  tags: [],
  includeArchived: false,
  dueFrom: null,
  dueTo: null,
  sort: 'dueSoon',
}

function includesLoose(haystack: string | undefined, needle: string): boolean {
  if (!needle) return true
  return (haystack ?? '').toLowerCase().includes(needle.toLowerCase())
}

/** 机会下所有事项中最早的截止时间；无截止则 null */
export function earliestDueAt(
  opportunityId: string,
  milestones: Milestone[],
  tasks: Task[],
): string | null {
  let earliest: string | null = null
  let earliestMs = Number.POSITIVE_INFINITY

  const consider = (dueAt: string | null | undefined) => {
    if (!dueAt) return
    const ms = Date.parse(dueAt)
    if (ms < earliestMs) {
      earliestMs = ms
      earliest = dueAt
    }
  }

  for (const m of milestones) {
    if (m.opportunityId === opportunityId) consider(m.dueAt)
  }
  for (const t of tasks) {
    if (t.opportunityId === opportunityId) consider(t.dueAt)
  }
  return earliest
}

/**
 * 一次遍历得出每个机会最早的截止时间（毫秒时间戳）。
 * 排序时用它替代在比较器里反复调用 earliestDueAt，避免 O(n log n × 事项数) 的开销。
 */
export function earliestDueMsByOpportunity(
  milestones: Milestone[],
  tasks: Task[],
): Map<string, number> {
  const map = new Map<string, number>()
  const consider = (opportunityId: string, dueAt: string | null | undefined) => {
    if (!dueAt) return
    const ms = Date.parse(dueAt)
    const prev = map.get(opportunityId)
    if (prev === undefined || ms < prev) map.set(opportunityId, ms)
  }
  for (const m of milestones) consider(m.opportunityId, m.dueAt)
  for (const t of tasks) consider(t.opportunityId, t.dueAt)
  return map
}

function inDueRange(dueAt: string | null, from: string | null, to: string | null): boolean {
  if (!from && !to) return true
  if (!dueAt) return false
  const ms = Date.parse(dueAt)
  if (from && ms < Date.parse(from)) return false
  if (to && ms > Date.parse(to)) return false
  return true
}

export function opportunityMatches(
  opportunity: Opportunity,
  filters: OpportunityFilters,
  milestones: Milestone[],
  tasks: Task[],
): boolean {
  if (!filters.includeArchived && opportunity.archived) return false
  if (filters.categories.length && !filters.categories.includes(opportunity.category)) return false
  if (filters.statuses.length && !filters.statuses.includes(opportunity.status)) return false
  if (filters.priorities.length && !filters.priorities.includes(opportunity.priority)) return false
  if (filters.direction && !includesLoose(opportunity.direction, filters.direction)) return false
  if (filters.city && !includesLoose(opportunity.city, filters.city)) return false
  if (filters.tags.length && !filters.tags.every((tag) => opportunity.tags.includes(tag))) return false

  const keyword = filters.keyword.trim().toLowerCase()
  if (keyword) {
    const blob = [
      opportunity.name,
      opportunity.organization,
      opportunity.unit,
      opportunity.direction,
      opportunity.city,
      opportunity.description,
      opportunity.note,
      opportunity.tags.join(' '),
    ]
      .join(' ')
      .toLowerCase()
    if (!blob.includes(keyword)) return false
  }

  if (filters.dueFrom || filters.dueTo) {
    const dues = [
      ...milestones.filter((m) => m.opportunityId === opportunity.id).map((m) => m.dueAt),
      ...tasks.filter((t) => t.opportunityId === opportunity.id).map((t) => t.dueAt),
    ]
    const hit = dues.some((dueAt) => inDueRange(dueAt, filters.dueFrom, filters.dueTo))
    if (!hit) return false
  }

  return true
}

export function sortOpportunities(
  list: Opportunity[],
  sort: SortKey,
  milestones: Milestone[],
  tasks: Task[],
): Opportunity[] {
  const copy = [...list]
  const earliestMs = sort === 'dueSoon' ? earliestDueMsByOpportunity(milestones, tasks) : null
  copy.sort((a, b) => {
    if (sort === 'updatedAt') {
      return Date.parse(b.updatedAt) - Date.parse(a.updatedAt)
    }
    if (sort === 'priority') {
      const diff = PRIORITY_WEIGHT[a.priority] - PRIORITY_WEIGHT[b.priority]
      if (diff !== 0) return diff
      return Date.parse(b.updatedAt) - Date.parse(a.updatedAt)
    }
    const aDue = earliestMs?.get(a.id)
    const bDue = earliestMs?.get(b.id)
    if (aDue !== undefined && bDue !== undefined) return aDue - bDue
    if (aDue !== undefined && bDue === undefined) return -1
    if (aDue === undefined && bDue !== undefined) return 1
    return PRIORITY_WEIGHT[a.priority] - PRIORITY_WEIGHT[b.priority]
  })
  return copy
}

export function filterOpportunities(
  opportunities: Opportunity[],
  filters: OpportunityFilters,
  milestones: Milestone[],
  tasks: Task[],
): Opportunity[] {
  const matched = opportunities.filter((o) => opportunityMatches(o, filters, milestones, tasks))
  return sortOpportunities(matched, filters.sort, milestones, tasks)
}
