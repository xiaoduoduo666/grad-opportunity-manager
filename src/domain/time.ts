import dayjs, { type Dayjs } from 'dayjs'
import utc from 'dayjs/plugin/utc'
import timezone from 'dayjs/plugin/timezone'
import 'dayjs/locale/zh-cn'

dayjs.extend(utc)
dayjs.extend(timezone)
dayjs.locale('zh-cn')

/**
 * 应用固定时区（BR-4）。
 * 所有「今天」「到期」的判定都基于该时区，而不是设备本地时区 ——
 * 用户在海外或系统时区设置错误时，分组结果仍与国内一致。
 */
export const APP_TZ = 'Asia/Shanghai'

/** 统一的日期时间展示格式 */
export const DATETIME_FORMAT = 'YYYY-MM-DD HH:mm'
export const DATE_FORMAT = 'YYYY-MM-DD'
export const TIME_FORMAT = 'HH:mm'

/**
 * 把用户在表单中选择的时间（视为 Asia/Shanghai 墙上时间）转为 UTC ISO 字符串用于存储。
 *
 * 注意：DatePicker 给出的 Dayjs 带设备时区，其「墙上时间」才是用户看到并想表达的值，
 * 因此这里取墙上时间的各字段，重新按 APP_TZ 解释。
 */
export function toStorage(value: Dayjs | null | undefined): string | null {
  if (!value) return null
  const wallClock = value.format('YYYY-MM-DDTHH:mm:ss')
  return dayjs.tz(wallClock, APP_TZ).utc().toISOString()
}

/** 把存储的 UTC ISO 字符串转为 Asia/Shanghai 的 Dayjs */
export function fromStorage(iso: string): Dayjs {
  return dayjs.utc(iso).tz(APP_TZ)
}

/**
 * 把存储值转为可直接喂给 DatePicker 的 Dayjs。
 * DatePicker 按设备本地时区渲染，所以需要构造一个「本地时区下墙上时间等于北京时间」的 Dayjs。
 */
export function toPickerValue(iso: string | null | undefined): Dayjs | null {
  if (!iso) return null
  return dayjs(fromStorage(iso).format('YYYY-MM-DDTHH:mm:ss'))
}

/** 当前时刻（Asia/Shanghai） */
export function nowInTz(): Dayjs {
  return dayjs().tz(APP_TZ)
}

/** 格式化为 'YYYY-MM-DD HH:mm'（Asia/Shanghai） */
export function formatDateTime(iso: string | null | undefined): string | null {
  if (!iso) return null
  return fromStorage(iso).format(DATETIME_FORMAT)
}

/** 格式化为 'YYYY-MM-DD'（Asia/Shanghai） */
export function formatDate(iso: string | null | undefined): string | null {
  if (!iso) return null
  return fromStorage(iso).format(DATE_FORMAT)
}

/** Asia/Shanghai 下的自然日 key，用于日历按天分组 */
export function dayKey(iso: string): string {
  return fromStorage(iso).format(DATE_FORMAT)
}

/** 把任意 Dayjs（通常来自 Calendar 的单元格）转为 Asia/Shanghai 的自然日 key */
export function dayKeyFromLocal(value: Dayjs): string {
  return value.format(DATE_FORMAT)
}

/** 当前时间戳 ISO（UTC），用于 createdAt / updatedAt */
export function nowIso(): string {
  return dayjs().utc().toISOString()
}

/**
 * 距今的中文相对描述，如「还剩 2 天」「已过期 3 小时」。
 * 只用于展示，不参与任何判定。
 */
export function humanizeUntil(iso: string | null | undefined, now: Dayjs = nowInTz()): string | null {
  if (!iso) return null
  const target = fromStorage(iso)
  const diffMinutes = target.diff(now, 'minute')
  const abs = Math.abs(diffMinutes)
  const prefix = diffMinutes >= 0 ? '还剩' : '已过期'

  if (abs < 60) return `${prefix} ${abs} 分钟`
  if (abs < 60 * 24) return `${prefix} ${Math.floor(abs / 60)} 小时`
  return `${prefix} ${Math.floor(abs / (60 * 24))} 天`
}

// ---------- 到期分桶（互斥，ADR-4） ----------

export type DueBucketKey = 'overdue' | 'today' | 'next3Days' | 'next7Days' | 'later' | 'tbd'

/**
 * 判断一个截止时间落入哪个分桶。分桶互斥：每个事项只属于一个桶。
 *
 * 以 todayStart = now 在 Asia/Shanghai 下的当日 00:00 为基准：
 *   overdue    : due <  now
 *   today      : now  <= due <  todayStart + 1d
 *   next3Days  : todayStart+1d <= due < todayStart+4d   （第 1–3 天）
 *   next7Days  : todayStart+4d <= due < todayStart+8d   （第 4–7 天）
 *   later      : due >= todayStart + 8d
 *   tbd        : due == null
 */
export function bucketOf(dueAt: string | null | undefined, now: Dayjs = nowInTz()): DueBucketKey {
  return bucketOfIn(dueAt, dueWindow(now))
}

/**
 * 分桶所需的时间边界（毫秒时间戳）。
 * 时区换算只在算边界时做一次；单个事项的先后比较是瞬时比较，不需要再换算时区，
 * 这样列表规模变大时也不会反复走 Intl 的时区转换。
 */
export interface DueWindow {
  /** 现在 */
  nowMs: number
  /** 当日 24:00（= 次日 00:00） */
  todayEndMs: number
  /** 当日 00:00 + 4 天 */
  day4Ms: number
  /** 当日 00:00 + 8 天 */
  day8Ms: number
}

export function dueWindow(now: Dayjs = nowInTz()): DueWindow {
  const todayStart = now.startOf('day')
  return {
    nowMs: now.valueOf(),
    todayEndMs: todayStart.add(1, 'day').valueOf(),
    day4Ms: todayStart.add(4, 'day').valueOf(),
    day8Ms: todayStart.add(8, 'day').valueOf(),
  }
}

/** 与 bucketOf 语义完全一致，但复用已算好的边界 */
export function bucketOfIn(dueAt: string | null | undefined, window: DueWindow): DueBucketKey {
  if (!dueAt) return 'tbd'
  const due = Date.parse(dueAt)
  if (due < window.nowMs) return 'overdue'
  if (due < window.todayEndMs) return 'today'
  if (due < window.day4Ms) return 'next3Days'
  if (due < window.day8Ms) return 'next7Days'
  return 'later'
}

/** 截止时间是否已过（纯展示层派生，不落库，ADR-3） */
export function isPastDue(dueAt: string | null | undefined, now: Dayjs = nowInTz()): boolean {
  if (!dueAt) return false
  return Date.parse(dueAt) < now.valueOf()
}

/** 是否落在 Asia/Shanghai 的今天 */
export function isToday(dueAt: string | null | undefined, now: Dayjs = nowInTz()): boolean {
  if (!dueAt) return false
  return fromStorage(dueAt).isSame(now, 'day')
}

export { dayjs }
export type { Dayjs }
