import { describe, expect, it } from 'vitest'
import dayjs from 'dayjs'
import {
  dueAtFormRule,
  isHttpUrl,
  NAME_MAX,
  normalizeTags,
  NOTE_MAX,
  noteRule,
  optionalUrlRule,
  requiredNameRule,
  TAG_LIMIT,
  TAG_MAX,
} from './validation'

async function runValidator(
  rule: { validator: (r: unknown, v: never) => Promise<void> },
  value: unknown,
): Promise<string | null> {
  try {
    await rule.validator(null, value as never)
    return null
  } catch (error) {
    return error instanceof Error ? error.message : String(error)
  }
}

describe('BR-9 链接校验', () => {
  it('只接受 http / https', () => {
    expect(isHttpUrl('https://example.com/a')).toBe(true)
    expect(isHttpUrl('http://example.com')).toBe(true)
    expect(isHttpUrl(' https://example.com ')).toBe(true)
    expect(isHttpUrl('example.com')).toBe(false)
    expect(isHttpUrl('ftp://example.com')).toBe(false)
    expect(isHttpUrl('javascript:alert(1)')).toBe(false)
    expect(isHttpUrl('https://exa mple.com')).toBe(false)
  })

  it('留空放行，格式错误报出字段名', async () => {
    const rule = optionalUrlRule('官方公告链接')
    expect(await runValidator(rule, undefined)).toBeNull()
    expect(await runValidator(rule, '   ')).toBeNull()
    expect(await runValidator(rule, 'https://a.cn')).toBeNull()
    expect(await runValidator(rule, 'not-a-url')).toBe('官方公告链接需为 http 或 https 链接')
  })
})

describe('BR-9 必填与长度上限', () => {
  it('名称规则含必填、空白与长度上限', () => {
    const rules = requiredNameRule('名称')
    expect(rules).toEqual([
      { required: true, message: '请填写名称' },
      { whitespace: true, message: '请填写名称' },
      { max: NAME_MAX, message: `名称不超过 ${NAME_MAX} 字` },
    ])
  })

  it('备注长度上限', () => {
    expect(noteRule()).toEqual({ max: NOTE_MAX, message: `备注不超过 ${NOTE_MAX} 字` })
    expect(noteRule('描述')).toEqual({ max: NOTE_MAX, message: `描述不超过 ${NOTE_MAX} 字` })
  })
})

describe('标签规范化', () => {
  it('去空白、去重（忽略大小写）、丢弃超长、限制数量', () => {
    expect(normalizeTags(undefined)).toEqual([])
    expect(normalizeTags([' 后端 ', '后端', '后端'])).toEqual(['后端'])
    expect(normalizeTags(['AI', 'ai'])).toEqual(['AI'])
    expect(normalizeTags(['', '   '])).toEqual([])
    expect(normalizeTags(['x'.repeat(TAG_MAX + 1), '正常'])).toEqual(['正常'])
    expect(normalizeTags(Array.from({ length: TAG_LIMIT + 5 }, (_, i) => `t${i}`))).toHaveLength(TAG_LIMIT)
  })
})

describe('BR-3 截止时间校验规则', () => {
  it('留空放行，非法时间拒绝', async () => {
    expect(await runValidator(dueAtFormRule, null)).toBeNull()
    expect(await runValidator(dueAtFormRule, undefined)).toBeNull()
    expect(await runValidator(dueAtFormRule, dayjs('2026-09-01 23:59'))).toBeNull()
    expect(await runValidator(dueAtFormRule, dayjs('不是时间'))).toBe('截止时间无效')
  })
})
