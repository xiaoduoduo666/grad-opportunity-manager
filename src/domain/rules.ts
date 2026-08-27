import {
  MILESTONE_STATUS_COLOR,
  MILESTONE_STATUS_LABEL,
  MILESTONE_TYPE_COLOR,
  MILESTONE_TYPE_LABEL,
  PRIORITY_WEIGHT,
  TASK_STATUS_COLOR,
  TASK_STATUS_LABEL,
  type MilestoneStatus,
  type TaskStatus,
} from './enums'
import type { AgendaItem, DueBuckets, Milestone, Opportunity, Task } from './types'
import { bucketOfIn, dueWindow, isPastDue, nowInTz, type Dayjs } from './time'

/** 节点的终态：不再需要行动 */
const TERMINAL_MILESTONE_STATUSES: readonly MilestoneStatus[] = ['done', 'missed', 'na']
/** 任务的终态 */
const TERMINAL_TASK_STATUSES: readonly TaskStatus[] = ['done', 'abandoned']

export function isTerminalMilestoneStatus(status: MilestoneStatus): boolean {
  return TERMINAL_MILESTONE_STATUSES.includes(status)
}

export function isTerminalTaskStatus(status: TaskStatus): boolean {
  return TERMINAL_TASK_STATUSES.includes(status)
}

/**
 * 待办可见性（BR-6）：已完成、已放弃、已归档的事项不进待办列表。
 * 归档判定看所属机会的 archived 字段 —— 归档机会下的所有事项都不进待办。
 */
export function isActionableMilestone(milestone: Milestone, opportunity: Opportunity | undefined): boolean {
  if (!opportunity || opportunity.archived) return false
  return !isTerminalMilestoneStatus(milestone.status)
}

export function isActionableTask(task: Task, opportunity: Opportunity | undefined): boolean {
  if (!opportunity || opportunity.archived) return false
  return !isTerminalTaskStatus(task.status)
}

/**
 * 节点是否显示「已过期」标签。
 *
 * BR-7：过期 ≠ 机会结束。这里只做展示层派生 —— 不写库、不改 status、
 * 更不改所属机会的 status。「已错过」只能由用户手动设置。
 */
export function isMilestoneOverdue(milestone: Milestone, now: Dayjs = nowInTz()): boolean {
  if (isTerminalMilestoneStatus(milestone.status)) return false
  return isPastDue(milestone.dueAt, now)
}

export function isTaskOverdue(task: Task, now: Dayjs = nowInTz()): boolean {
  if (isTerminalTaskStatus(task.status)) return false
  return isPastDue(task.dueAt, now)
}

// ---------- 转为统一 AgendaItem ----------

export function milestoneTypeLabel(milestone: Milestone): string {
  if (milestone.type === 'custom') {
    return milestone.customTypeLabel?.trim() || MILESTONE_TYPE_LABEL.custom
  }
  return MILESTONE_TYPE_LABEL[milestone.type]
}

export function milestoneDisplayTitle(milestone: Milestone): string {
  const typeLabel = milestoneTypeLabel(milestone)
  const extra = milestone.title?.trim()
  return extra ? `${typeLabel} · ${extra}` : typeLabel
}

export function milestoneToAgendaItem(
  milestone: Milestone,
  opportunity: Opportunity,
  now: Dayjs = nowInTz(),
): AgendaItem {
  return {
    kind: 'milestone',
    id: milestone.id,
    opportunityId: opportunity.id,
    opportunityName: opportunity.name,
    title: milestoneDisplayTitle(milestone),
    typeLabel: milestoneTypeLabel(milestone),
    typeColor: MILESTONE_TYPE_COLOR[milestone.type],
    dueAt: milestone.dueAt,
    // 节点自身没有优先级，继承所属机会的优先级
    priority: opportunity.priority,
    statusLabel: MILESTONE_STATUS_LABEL[milestone.status],
    statusColor: MILESTONE_STATUS_COLOR[milestone.status],
    overdue: isMilestoneOverdue(milestone, now),
  }
}

export function taskToAgendaItem(task: Task, opportunity: Opportunity, now: Dayjs = nowInTz()): AgendaItem {
  return {
    kind: 'task',
    id: task.id,
    opportunityId: opportunity.id,
    opportunityName: opportunity.name,
    title: task.name,
    typeLabel: '任务',
    typeColor: 'geekblue',
    dueAt: task.dueAt,
    priority: task.priority,
    statusLabel: TASK_STATUS_LABEL[task.status],
    statusColor: TASK_STATUS_COLOR[task.status],
    overdue: isTaskOverdue(task, now),
  }
}

// ---------- 排序 ----------

/** 按截止时间升序；无截止时间排最后；同时间按优先级 */
export function compareByDue(a: AgendaItem, b: AgendaItem): number {
  if (a.dueAt && b.dueAt) {
    // 存的是 UTC ISO，直接比时间戳即可，无需时区换算
    const diff = Date.parse(a.dueAt) - Date.parse(b.dueAt)
    if (diff !== 0) return diff
  } else if (a.dueAt && !b.dueAt) {
    return -1
  } else if (!a.dueAt && b.dueAt) {
    return 1
  }
  return PRIORITY_WEIGHT[a.priority] - PRIORITY_WEIGHT[b.priority]
}

// ---------- 分桶 ----------

/**
 * 把待办事项分入互斥的到期分桶（ADR-4）。
 * 调用方需先用 isActionableX 过滤掉终态与归档项。
 */
export function bucketByDue(items: AgendaItem[], now: Dayjs = nowInTz()): DueBuckets {
  const buckets: DueBuckets = {
    overdue: [],
    today: [],
    next3Days: [],
    next7Days: [],
    later: [],
    tbd: [],
  }

  const window = dueWindow(now)
  for (const item of items) {
    buckets[bucketOfIn(item.dueAt, window)].push(item)
  }

  for (const key of Object.keys(buckets) as (keyof DueBuckets)[]) {
    buckets[key].sort(compareByDue)
  }

  return buckets
}

/**
 * 构建首页议程：从原始数据出发，过滤 + 转换 + 分桶。
 * 这是 Dashboard 的唯一数据来源，保证 BR-6 / BR-7 只在这里实现一次。
 */
export function buildAgenda(
  opportunities: Opportunity[],
  milestones: Milestone[],
  tasks: Task[],
  now: Dayjs = nowInTz(),
): DueBuckets {
  const oppById = new Map(opportunities.map((o) => [o.id, o]))
  const items: AgendaItem[] = []

  for (const milestone of milestones) {
    const opp = oppById.get(milestone.opportunityId)
    if (!opp) continue
    if (!isActionableMilestone(milestone, opp)) continue
    items.push(milestoneToAgendaItem(milestone, opp, now))
  }

  for (const task of tasks) {
    const opp = oppById.get(task.opportunityId)
    if (!opp) continue
    if (!isActionableTask(task, opp)) continue
    items.push(taskToAgendaItem(task, opp, now))
  }

  return bucketByDue(items, now)
}

/** 今日待办任务（只含任务，不含节点） */
export function todayTasks(buckets: DueBuckets): AgendaItem[] {
  return [...buckets.overdue, ...buckets.today].filter((item) => item.kind === 'task')
}
