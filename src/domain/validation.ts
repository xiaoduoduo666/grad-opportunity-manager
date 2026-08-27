import {
  MILESTONE_TYPES,
  OPPORTUNITY_CATEGORIES,
  OPPORTUNITY_STATUSES,
  PRIORITIES,
  TASK_STATUSES,
  type MilestoneType,
} from './enums'

export const NAME_MAX = 100
export const NOTE_MAX = 2000
export const TAG_MAX = 20
export const TAG_LIMIT = 10
export const URL_PATTERN = /^https?:\/\/[^\s]+$/i

export function isHttpUrl(value: string): boolean {
  return URL_PATTERN.test(value.trim())
}

export function normalizeTags(tags: string[] | undefined): string[] {
  const seen = new Set<string>()
  const result: string[] = []
  for (const raw of tags ?? []) {
    const tag = raw.trim()
    if (!tag || tag.length > TAG_MAX) continue
    const key = tag.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    result.push(tag)
    if (result.length >= TAG_LIMIT) break
  }
  return result
}

export function optionalUrlRule(label: string) {
  return {
    validator: async (_rule: unknown, value: string | undefined) => {
      const v = value?.trim()
      if (!v) return
      if (!isHttpUrl(v)) throw new Error(`${label}需为 http 或 https 链接`)
    },
  }
}

export function requiredNameRule(label: string) {
  return [
    { required: true, message: `请填写${label}` },
    { whitespace: true, message: `请填写${label}` },
    { max: NAME_MAX, message: `${label}不超过 ${NAME_MAX} 字` },
  ]
}

export function noteRule(label = '备注') {
  return { max: NOTE_MAX, message: `${label}不超过 ${NOTE_MAX} 字` }
}

/** 截止时间必须同时含日期与时间（BR-3）；留空由「待确认」承接（BR-5） */
export const dueAtFormRule = {
  validator: async (_rule: unknown, value: { isValid: () => boolean } | null | undefined) => {
    if (!value) return
    if (!value.isValid()) throw new Error('截止时间无效')
  },
}

export function isMilestoneType(value: unknown): value is MilestoneType {
  return typeof value === 'string' && (MILESTONE_TYPES as readonly string[]).includes(value)
}

export function isKnownCategory(value: unknown): boolean {
  return typeof value === 'string' && (OPPORTUNITY_CATEGORIES as readonly string[]).includes(value)
}

export function isKnownOpportunityStatus(value: unknown): boolean {
  return typeof value === 'string' && (OPPORTUNITY_STATUSES as readonly string[]).includes(value)
}

export function isKnownPriority(value: unknown): boolean {
  return typeof value === 'string' && (PRIORITIES as readonly string[]).includes(value)
}

export function isKnownTaskStatus(value: unknown): boolean {
  return typeof value === 'string' && (TASK_STATUSES as readonly string[]).includes(value)
}
