import type {
  MilestoneStatus,
  MilestoneType,
  OpportunityCategory,
  OpportunityStatus,
  Priority,
  TaskStatus,
} from './enums'

/**
 * 所有时间字段统一以 UTC ISO 8601 字符串存储（如 '2026-09-15T15:59:00.000Z'）。
 * 展示与「到期」计算时转换为 Asia/Shanghai，见 domain/time.ts。
 */
export type IsoDateTime = string

/** 机会：顶层实体 */
export interface Opportunity {
  id: string
  /** 名称，必填 */
  name: string
  category: OpportunityCategory
  /** 组织名称，如「清华大学」「字节跳动」 */
  organization?: string
  /** 院系 / 部门 / 岗位 */
  unit?: string
  /** 方向，如「计算机视觉」「后端开发」 */
  direction?: string
  city?: string
  /** 官方公告链接（与投递链接分别保存，BR-2） */
  officialUrl?: string
  /** 投递链接（与官方公告链接分别保存，BR-2） */
  applyUrl?: string
  description?: string
  tags: string[]
  status: OpportunityStatus
  priority: Priority
  note?: string
  /** 归档标记，与 status 分离（ADR-2） */
  archived: boolean
  archivedAt?: IsoDateTime | null
  createdAt: IsoDateTime
  updatedAt: IsoDateTime
}

/** 时间节点：一个机会可有多个（BR-1） */
export interface Milestone {
  id: string
  opportunityId: string
  type: MilestoneType
  /** type === 'custom' 时必填 */
  customTypeLabel?: string
  /** 可选补充说明，如「第二轮技术面」 */
  title?: string
  /** null ⇒ 待确认，不猜日期（BR-5） */
  dueAt: IsoDateTime | null
  status: MilestoneStatus
  note?: string
  createdAt: IsoDateTime
  updatedAt: IsoDateTime
}

/** 任务：一个机会可有多个 */
export interface Task {
  id: string
  opportunityId: string
  /** 可选：任务挂在某个节点下 */
  milestoneId?: string | null
  name: string
  /** null ⇒ 待确认，不猜日期（BR-5） */
  dueAt: IsoDateTime | null
  priority: Priority
  status: TaskStatus
  note?: string
  completedAt?: IsoDateTime | null
  createdAt: IsoDateTime
  updatedAt: IsoDateTime
}

/** meta 表：schema 版本、时区等 */
export interface MetaRecord {
  key: string
  value: unknown
}

// ---------- 派生类型（不落库，仅用于 Dashboard / 日历） ----------

/** 统一「待办事项」视图：节点与任务在首页混排时用它 */
export type AgendaItemKind = 'milestone' | 'task'

export interface AgendaItem {
  kind: AgendaItemKind
  /** 节点或任务自身的 id */
  id: string
  opportunityId: string
  opportunityName: string
  /** 展示标题：节点用「类型名 · title」，任务用 name */
  title: string
  /** 类型标签文案，节点为节点类型，任务固定为「任务」 */
  typeLabel: string
  /** 标签色 */
  typeColor: string
  dueAt: IsoDateTime | null
  /** 任务有优先级；节点继承所属机会的优先级 */
  priority: Priority
  /** 原始状态值，用于渲染状态标签 */
  statusLabel: string
  statusColor: string
  /** 展示层派生：是否已过期（不落库，ADR-3） */
  overdue: boolean
}

/** 到期分桶结果，互斥且总数守恒（ADR-4） */
export interface DueBuckets {
  /** 已过期但未完成 */
  overdue: AgendaItem[]
  /** 今日到期（now 之后到今日 24:00） */
  today: AgendaItem[]
  /** 未来 1–3 天 */
  next3Days: AgendaItem[]
  /** 未来 4–7 天，与 next3Days 互斥 */
  next7Days: AgendaItem[]
  /** 超过 7 天 */
  later: AgendaItem[]
  /** 无截止时间 */
  tbd: AgendaItem[]
}

// ---------- 输入类型 ----------

type Auditable = 'id' | 'createdAt' | 'updatedAt'

export type OpportunityInput = Omit<Opportunity, Auditable | 'archived' | 'archivedAt'> &
  Partial<Pick<Opportunity, 'archived' | 'archivedAt'>>
export type MilestoneInput = Omit<Milestone, Auditable>
export type TaskInput = Omit<Task, Auditable>
