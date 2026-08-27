import { describe, expect, it } from 'vitest'
import dayjs from 'dayjs'
import {
  APP_TZ,
  bucketOf,
  formatDateTime,
  fromStorage,
  humanizeUntil,
  isPastDue,
  isToday,
  nowInTz,
  toPickerValue,
  toStorage,
} from '@/domain/time'

/**
 * 这些测试通过 `npm test` 运行时 TZ=UTC，用于验证：
 * 即使设备时区不是 Asia/Shanghai，所有判定仍按北京时间进行（BR-4 / 风险 2）。
 */

describe('时区基线', () => {
  it('时区逻辑不依赖设备时区：无论设备时区为何，判定均按北京时间', () => {
    // `npm test` 固定以 TZ=UTC 运行（package.json），刻意让设备时区 ≠ Asia/Shanghai，
    // 以证明所有判定都走 APP_TZ 而非设备时区。
    // 也可用 `npm run test:tz-local` 在本机时区下跑，本文件其余断言应同样通过。
    const deviceOffset = dayjs().utcOffset()
    const deviceTz = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env?.TZ
    if (deviceTz === 'UTC') {
      expect(Math.abs(deviceOffset)).toBe(0)
    }
    // 关键断言：与设备时区无关，fromStorage 始终给出 UTC+8
    expect(fromStorage('2026-09-15T02:00:00.000Z').utcOffset()).toBe(480)
    expect(fromStorage('2026-09-15T02:00:00.000Z').format('YYYY-MM-DD HH:mm')).toBe('2026-09-15 10:00')
  })

  it('APP_TZ 固定为 Asia/Shanghai', () => {
    expect(APP_TZ).toBe('Asia/Shanghai')
  })

  it('nowInTz 返回 UTC+8 的时刻', () => {
    expect(nowInTz().utcOffset()).toBe(480)
  })
})

describe('toStorage / fromStorage 往返', () => {
  it('把用户选择的墙上时间按北京时间解释后存为 UTC', () => {
    // 用户在表单里选了 2026-09-15 23:59（其意图是北京时间）
    const picked = dayjs('2026-09-15T23:59:00')
    expect(toStorage(picked)).toBe('2026-09-15T15:59:00.000Z')
  })

  it('fromStorage 把 UTC 还原为北京时间的墙上时间', () => {
    expect(fromStorage('2026-09-15T15:59:00.000Z').format('YYYY-MM-DD HH:mm')).toBe('2026-09-15 23:59')
  })

  it('往返不丢失分钟精度', () => {
    const iso = '2026-01-01T00:00:00.000Z'
    const back = toPickerValue(iso)
    expect(back).not.toBeNull()
    expect(toStorage(back)).toBe(iso)
  })

  it('null / undefined 安全', () => {
    expect(toStorage(null)).toBeNull()
    expect(toStorage(undefined)).toBeNull()
    expect(toPickerValue(null)).toBeNull()
    expect(formatDateTime(null)).toBeNull()
  })

  it('跨日边界：北京时间 00:30 对应前一天的 UTC', () => {
    expect(toStorage(dayjs('2026-03-01T00:30:00'))).toBe('2026-02-28T16:30:00.000Z')
    expect(formatDateTime('2026-02-28T16:30:00.000Z')).toBe('2026-03-01 00:30')
  })

  it('中国无夏令时：1 月与 7 月偏移一致，均为 UTC+8', () => {
    expect(fromStorage('2026-01-15T04:00:00.000Z').utcOffset()).toBe(480)
    expect(fromStorage('2026-07-15T04:00:00.000Z').utcOffset()).toBe(480)
    expect(formatDateTime('2026-01-15T04:00:00.000Z')).toBe('2026-01-15 12:00')
    expect(formatDateTime('2026-07-15T04:00:00.000Z')).toBe('2026-07-15 12:00')
  })
})

describe('bucketOf 互斥分桶（ADR-4）', () => {
  // 基准 now：北京时间 2026-09-15 10:00（= UTC 02:00）
  const now = fromStorage('2026-09-15T02:00:00.000Z')

  const at = (beijing: string) => toStorage(dayjs(beijing))!

  it('无截止时间 → tbd（BR-5，不猜日期）', () => {
    expect(bucketOf(null, now)).toBe('tbd')
    expect(bucketOf(undefined, now)).toBe('tbd')
  })

  it('已过时刻 → overdue', () => {
    expect(bucketOf(at('2026-09-15T09:59:00'), now)).toBe('overdue')
    expect(bucketOf(at('2026-09-14T23:59:00'), now)).toBe('overdue')
    expect(bucketOf(at('2026-01-01T00:00:00'), now)).toBe('overdue')
  })

  it('今天但还未到点 → today', () => {
    expect(bucketOf(at('2026-09-15T10:01:00'), now)).toBe('today')
    expect(bucketOf(at('2026-09-15T23:59:00'), now)).toBe('today')
  })

  it('今天 00:00 到 now 之间 → overdue，不是 today', () => {
    expect(bucketOf(at('2026-09-15T00:00:00'), now)).toBe('overdue')
  })

  it('第 1–3 天 → next3Days', () => {
    expect(bucketOf(at('2026-09-16T00:00:00'), now)).toBe('next3Days')
    expect(bucketOf(at('2026-09-17T12:00:00'), now)).toBe('next3Days')
    expect(bucketOf(at('2026-09-18T23:59:00'), now)).toBe('next3Days')
  })

  it('第 4–7 天 → next7Days，与 next3Days 互斥', () => {
    expect(bucketOf(at('2026-09-19T00:00:00'), now)).toBe('next7Days')
    expect(bucketOf(at('2026-09-22T23:59:00'), now)).toBe('next7Days')
  })

  it('第 8 天及以后 → later', () => {
    expect(bucketOf(at('2026-09-23T00:00:00'), now)).toBe('later')
    expect(bucketOf(at('2027-01-01T00:00:00'), now)).toBe('later')
  })

  it('边界精确到分钟，无重叠无缝隙', () => {
    // next3Days 的上界 = next7Days 的下界
    expect(bucketOf(at('2026-09-18T23:59:59'), now)).toBe('next3Days')
    expect(bucketOf(at('2026-09-19T00:00:00'), now)).toBe('next7Days')
    // next7Days 的上界 = later 的下界
    expect(bucketOf(at('2026-09-22T23:59:59'), now)).toBe('next7Days')
    expect(bucketOf(at('2026-09-23T00:00:00'), now)).toBe('later')
  })

  it('跨月：月末为基准时分桶跨到下个月', () => {
    const monthEnd = fromStorage(toStorage(dayjs('2026-01-30T22:00:00'))!)
    expect(bucketOf(at('2026-01-31T10:00:00'), monthEnd)).toBe('next3Days')
    expect(bucketOf(at('2026-02-02T10:00:00'), monthEnd)).toBe('next3Days')
    expect(bucketOf(at('2026-02-03T10:00:00'), monthEnd)).toBe('next7Days')
  })

  it('跨年：12 月末为基准时分桶跨到次年', () => {
    const yearEnd = fromStorage(toStorage(dayjs('2026-12-30T20:00:00'))!)
    expect(bucketOf(at('2026-12-31T23:00:00'), yearEnd)).toBe('next3Days')
    expect(bucketOf(at('2027-01-02T09:00:00'), yearEnd)).toBe('next3Days')
    expect(bucketOf(at('2027-01-05T09:00:00'), yearEnd)).toBe('next7Days')
  })

  it('临近午夜为基准：23:30 时「今天」只剩 30 分钟', () => {
    const lateNight = fromStorage(toStorage(dayjs('2026-09-15T23:30:00'))!)
    expect(bucketOf(at('2026-09-15T23:45:00'), lateNight)).toBe('today')
    // 次日 00:01 已属于第 1 天，而非 today
    expect(bucketOf(at('2026-09-16T00:01:00'), lateNight)).toBe('next3Days')
  })

  it('刚过午夜为基准：00:10 时昨天的项已过期', () => {
    const justAfterMidnight = fromStorage(toStorage(dayjs('2026-09-16T00:10:00'))!)
    expect(bucketOf(at('2026-09-15T23:45:00'), justAfterMidnight)).toBe('overdue')
    expect(bucketOf(at('2026-09-16T18:00:00'), justAfterMidnight)).toBe('today')
  })

  it('闰年 2 月边界：2028-02-29 存在，天数推进不跳日', () => {
    // 基准 2028-02-27 10:00 → todayStart=02-27，next3Days=[02-28, 03-02)
    const feb = fromStorage(toStorage(dayjs('2028-02-27T10:00:00'))!)
    expect(bucketOf(at('2028-02-28T10:00:00'), feb)).toBe('next3Days')
    expect(bucketOf(at('2028-02-29T10:00:00'), feb)).toBe('next3Days')
    expect(bucketOf(at('2028-03-01T10:00:00'), feb)).toBe('next3Days')
    // next7Days=[03-02, 03-06)
    expect(bucketOf(at('2028-03-02T00:00:00'), feb)).toBe('next7Days')
    expect(bucketOf(at('2028-03-06T00:00:00'), feb)).toBe('later')
  })

  it('平年 2 月边界：2027 年 2 月只有 28 天，跨月不跳日', () => {
    // 基准 2027-02-26 10:00 → todayStart=02-26，next3Days=[02-27, 03-02)
    const feb = fromStorage(toStorage(dayjs('2027-02-26T10:00:00'))!)
    expect(bucketOf(at('2027-02-27T10:00:00'), feb)).toBe('next3Days')
    expect(bucketOf(at('2027-02-28T10:00:00'), feb)).toBe('next3Days')
    expect(bucketOf(at('2027-03-01T10:00:00'), feb)).toBe('next3Days')
    // 2027-02-29 不存在，第 4 天直接是 03-02
    expect(bucketOf(at('2027-03-02T00:00:00'), feb)).toBe('next7Days')
  })
})

describe('isPastDue / isToday', () => {
  const now = fromStorage('2026-09-15T02:00:00.000Z') // 北京 10:00

  it('无截止时间不算过期（BR-5）', () => {
    expect(isPastDue(null, now)).toBe(false)
    expect(isToday(null, now)).toBe(false)
  })

  it('过期判定基于北京时间', () => {
    expect(isPastDue(toStorage(dayjs('2026-09-15T09:00:00')), now)).toBe(true)
    expect(isPastDue(toStorage(dayjs('2026-09-15T11:00:00')), now)).toBe(false)
  })

  it('isToday 用北京时间的自然日，而非 UTC 日', () => {
    // 北京 2026-09-15 00:30 = UTC 2026-09-14 16:30，UTC 日历上是 14 日
    expect(isToday('2026-09-14T16:30:00.000Z', now)).toBe(true)
    // 北京 2026-09-16 00:30 已是次日
    expect(isToday('2026-09-15T16:30:00.000Z', now)).toBe(false)
  })
})

describe('humanizeUntil', () => {
  const now = fromStorage('2026-09-15T02:00:00.000Z') // 北京 10:00

  it('分钟 / 小时 / 天三档', () => {
    expect(humanizeUntil(toStorage(dayjs('2026-09-15T10:30:00')), now)).toBe('还剩 30 分钟')
    expect(humanizeUntil(toStorage(dayjs('2026-09-15T15:00:00')), now)).toBe('还剩 5 小时')
    expect(humanizeUntil(toStorage(dayjs('2026-09-18T10:00:00')), now)).toBe('还剩 3 天')
  })

  it('过期显示已过期', () => {
    expect(humanizeUntil(toStorage(dayjs('2026-09-15T09:00:00')), now)).toBe('已过期 1 小时')
    expect(humanizeUntil(toStorage(dayjs('2026-09-13T10:00:00')), now)).toBe('已过期 2 天')
  })

  it('无截止时间返回 null', () => {
    expect(humanizeUntil(null, now)).toBeNull()
  })
})
