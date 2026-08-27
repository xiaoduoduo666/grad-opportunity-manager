/**
 * 全部枚举与中文标签映射。
 * 这是中文文案的唯一来源，UI 只读这里，不要在组件里硬编码中文状态名。
 */

// ---------- 机会类型 ----------
export const OPPORTUNITY_CATEGORIES = ['postgrad', 'job', 'internship', 'other'] as const
export type OpportunityCategory = (typeof OPPORTUNITY_CATEGORIES)[number]

export const OPPORTUNITY_CATEGORY_LABEL: Record<OpportunityCategory, string> = {
  postgrad: '升学',
  job: '就业',
  internship: '实习',
  other: '其他',
}

// ---------- 机会状态 ----------
// 归档不在此枚举中，使用独立的 archived 布尔字段（见 ADR-2）
export const OPPORTUNITY_STATUSES = [
  'watching',
  'preparing',
  'applied',
  'inProgress',
  'offered',
  'abandoned',
  'rejected',
] as const
export type OpportunityStatus = (typeof OPPORTUNITY_STATUSES)[number]

export const OPPORTUNITY_STATUS_LABEL: Record<OpportunityStatus, string> = {
  watching: '关注中',
  preparing: '准备中',
  applied: '已投递',
  inProgress: '进行中',
  offered: '已录取',
  abandoned: '已放弃',
  rejected: '未通过',
}

/** 机会状态的展示色（antd Tag color） */
export const OPPORTUNITY_STATUS_COLOR: Record<OpportunityStatus, string> = {
  watching: 'default',
  preparing: 'blue',
  applied: 'cyan',
  inProgress: 'processing',
  offered: 'success',
  abandoned: 'default',
  rejected: 'error',
}

// ---------- 时间节点类型 ----------
export const MILESTONE_TYPES = [
  'applyDeadline',
  'materialSubmit',
  'assessment',
  'writtenExam',
  'interview',
  'reexam',
  'resultAnnounce',
  'offerConfirmDeadline',
  'custom',
] as const
export type MilestoneType = (typeof MILESTONE_TYPES)[number]

export const MILESTONE_TYPE_LABEL: Record<MilestoneType, string> = {
  applyDeadline: '报名截止',
  materialSubmit: '材料提交',
  assessment: '测评',
  writtenExam: '笔试',
  interview: '面试',
  reexam: '复试',
  resultAnnounce: '结果公布',
  offerConfirmDeadline: 'Offer 截止确认',
  custom: '自定义',
}

/** 日历徽标与标签用色 */
export const MILESTONE_TYPE_COLOR: Record<MilestoneType, string> = {
  applyDeadline: 'red',
  materialSubmit: 'orange',
  assessment: 'gold',
  writtenExam: 'blue',
  interview: 'purple',
  reexam: 'magenta',
  resultAnnounce: 'green',
  offerConfirmDeadline: 'volcano',
  custom: 'default',
}

// ---------- 时间节点状态 ----------
export const MILESTONE_STATUSES = ['tbd', 'pending', 'inProgress', 'done', 'missed', 'na'] as const
export type MilestoneStatus = (typeof MILESTONE_STATUSES)[number]

export const MILESTONE_STATUS_LABEL: Record<MilestoneStatus, string> = {
  tbd: '待确认',
  pending: '待处理',
  inProgress: '进行中',
  done: '已完成',
  missed: '已错过',
  na: '不适用',
}

export const MILESTONE_STATUS_COLOR: Record<MilestoneStatus, string> = {
  tbd: 'default',
  pending: 'blue',
  inProgress: 'processing',
  done: 'success',
  missed: 'error',
  na: 'default',
}

// ---------- 任务状态 ----------
export const TASK_STATUSES = ['pending', 'inProgress', 'done', 'abandoned'] as const
export type TaskStatus = (typeof TASK_STATUSES)[number]

export const TASK_STATUS_LABEL: Record<TaskStatus, string> = {
  pending: '待处理',
  inProgress: '进行中',
  done: '已完成',
  abandoned: '已放弃',
}

export const TASK_STATUS_COLOR: Record<TaskStatus, string> = {
  pending: 'blue',
  inProgress: 'processing',
  done: 'success',
  abandoned: 'default',
}

// ---------- 优先级 ----------
export const PRIORITIES = ['high', 'medium', 'low'] as const
export type Priority = (typeof PRIORITIES)[number]

export const PRIORITY_LABEL: Record<Priority, string> = {
  high: '高',
  medium: '中',
  low: '低',
}

export const PRIORITY_COLOR: Record<Priority, string> = {
  high: 'red',
  medium: 'orange',
  low: 'default',
}

/** 优先级排序权重，数字越小越靠前 */
export const PRIORITY_WEIGHT: Record<Priority, number> = {
  high: 0,
  medium: 1,
  low: 2,
}

// ---------- 通用：把枚举转成 antd Select options ----------
export function toOptions<T extends string>(
  values: readonly T[],
  labels: Record<T, string>,
): { value: T; label: string }[] {
  return values.map((value) => ({ value, label: labels[value] }))
}

export const CATEGORY_OPTIONS = toOptions(OPPORTUNITY_CATEGORIES, OPPORTUNITY_CATEGORY_LABEL)
export const OPPORTUNITY_STATUS_OPTIONS = toOptions(OPPORTUNITY_STATUSES, OPPORTUNITY_STATUS_LABEL)
export const MILESTONE_TYPE_OPTIONS = toOptions(MILESTONE_TYPES, MILESTONE_TYPE_LABEL)
export const MILESTONE_STATUS_OPTIONS = toOptions(MILESTONE_STATUSES, MILESTONE_STATUS_LABEL)
export const TASK_STATUS_OPTIONS = toOptions(TASK_STATUSES, TASK_STATUS_LABEL)
export const PRIORITY_OPTIONS = toOptions(PRIORITIES, PRIORITY_LABEL)

/** 「待确认」的统一展示文案（BR-5：无截止时间不猜日期） */
export const TBD_TEXT = '待确认'
