import { normalizeTags } from '@/domain/validation'
import { toStorage, type Dayjs } from '@/domain/time'
import type { MilestoneInput, OpportunityInput } from '@/domain/types'

/** 新建机会时可顺手填的第一个时间节点（省去先建机会再进详情页的往返） */
export type MilestoneDraft = Omit<MilestoneInput, 'opportunityId'>

export interface OpportunityFormValues {
  name: string
  category: OpportunityInput['category']
  organization?: string
  unit?: string
  direction?: string
  city?: string
  officialUrl?: string
  applyUrl?: string
  description?: string
  tags?: string[]
  status: OpportunityInput['status']
  priority: OpportunityInput['priority']
  note?: string
  /** 以下三项只在「新建」时出现，用于顺手创建第一个时间节点 */
  milestoneType?: MilestoneInput['type'] | null
  milestoneCustomLabel?: string
  milestoneDueAt?: Dayjs | null
}

/** 表单值 → 仓储入参：去空白、空串转 undefined、标签去重限量 */
export function toOpportunityInput(values: OpportunityFormValues): OpportunityInput {
  const trim = (v?: string) => v?.trim() || undefined
  return {
    name: values.name.trim(),
    category: values.category,
    organization: trim(values.organization),
    unit: trim(values.unit),
    direction: trim(values.direction),
    city: trim(values.city),
    officialUrl: trim(values.officialUrl),
    applyUrl: trim(values.applyUrl),
    description: trim(values.description),
    tags: normalizeTags(values.tags),
    status: values.status,
    priority: values.priority,
    note: trim(values.note),
  }
}

/**
 * 表单值 → 时间节点入参；没填类型也没填时间时返回 null（不凭空造节点）。
 * 只填了时间未选类型时按「报名截止」记录，表单文案已写明。
 * 无截止时间 ⇒ status 用 'tbd'，对应「待确认」（BR-5）。
 */
export function toMilestoneDraft(values: OpportunityFormValues): MilestoneDraft | null {
  const dueAt = toStorage(values.milestoneDueAt ?? null)
  const type = values.milestoneType ?? (dueAt ? 'applyDeadline' : null)
  if (!type) return null
  return {
    type,
    customTypeLabel: type === 'custom' ? values.milestoneCustomLabel?.trim() : undefined,
    dueAt,
    status: dueAt ? 'pending' : 'tbd',
  }
}
