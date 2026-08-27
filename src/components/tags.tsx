import { Tag } from 'antd'
import {
  MILESTONE_STATUS_COLOR,
  MILESTONE_STATUS_LABEL,
  MILESTONE_TYPE_COLOR,
  OPPORTUNITY_CATEGORY_LABEL,
  OPPORTUNITY_STATUS_COLOR,
  OPPORTUNITY_STATUS_LABEL,
  PRIORITY_COLOR,
  PRIORITY_LABEL,
  TBD_TEXT,
  type MilestoneStatus,
  type MilestoneType,
  type OpportunityCategory,
  type OpportunityStatus,
  type Priority,
  type TaskStatus,
  TASK_STATUS_COLOR,
  TASK_STATUS_LABEL,
} from '@/domain/enums'
import { formatDateTime, humanizeUntil, type Dayjs } from '@/domain/time'
import { milestoneTypeLabel } from '@/domain/rules'
import type { Milestone } from '@/domain/types'

export function OpportunityStatusTag({ status }: { status: OpportunityStatus }) {
  return <Tag color={OPPORTUNITY_STATUS_COLOR[status]}>{OPPORTUNITY_STATUS_LABEL[status]}</Tag>
}

export function CategoryTag({ category }: { category: OpportunityCategory }) {
  return <Tag>{OPPORTUNITY_CATEGORY_LABEL[category]}</Tag>
}

export function PriorityTag({ value }: { value: Priority }) {
  return <Tag color={PRIORITY_COLOR[value]}>优先级：{PRIORITY_LABEL[value]}</Tag>
}

export function MilestoneStatusTag({ status }: { status: MilestoneStatus }) {
  return <Tag color={MILESTONE_STATUS_COLOR[status]}>{MILESTONE_STATUS_LABEL[status]}</Tag>
}

export function TaskStatusTag({ status }: { status: TaskStatus }) {
  return <Tag color={TASK_STATUS_COLOR[status]}>{TASK_STATUS_LABEL[status]}</Tag>
}

export function MilestoneTypeTag({ milestone }: { milestone: Pick<Milestone, 'type' | 'customTypeLabel'> }) {
  const type: MilestoneType = milestone.type
  return <Tag color={MILESTONE_TYPE_COLOR[type]}>{milestoneTypeLabel(milestone as Milestone)}</Tag>
}

export function DeadlineTag({
  dueAt,
  overdue = false,
  now,
}: {
  dueAt: string | null
  overdue?: boolean
  now?: Dayjs
}) {
  if (!dueAt) return <Tag>{TBD_TEXT}</Tag>
  const when = formatDateTime(dueAt)
  const relative = humanizeUntil(dueAt, now)
  if (overdue) {
    return (
      <Tag color="error">
        已过期 · {when}
        {relative ? `（${relative}）` : ''}
      </Tag>
    )
  }
  return (
    <Tag>
      {when}
      {relative ? ` · ${relative}` : ''}
    </Tag>
  )
}
