import { nowIso } from '@/domain/time'

/** 生成唯一 id。crypto.randomUUID 在所有目标浏览器（https/localhost）可用 */
export function newId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  // 极端回退，仅为类型完备
  return `id-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
}

/** 附加创建审计字段 */
export function withCreateAudit<T extends object>(input: T): T & {
  id: string
  createdAt: string
  updatedAt: string
} {
  const ts = nowIso()
  return { ...input, id: newId(), createdAt: ts, updatedAt: ts }
}

/** 附加更新审计字段，禁止外部覆盖 id / createdAt */
export function withUpdateAudit<T extends object>(patch: T): Omit<T, 'id' | 'createdAt'> & {
  updatedAt: string
} {
  const rest: Record<string, unknown> = { ...(patch as Record<string, unknown>) }
  delete rest.id
  delete rest.createdAt
  return { ...rest, updatedAt: nowIso() } as Omit<T, 'id' | 'createdAt'> & { updatedAt: string }
}

/** 仓储层统一错误：UI 用它给出可读提示 */
export class RepositoryError extends Error {
  cause?: unknown
  constructor(message: string, cause?: unknown) {
    super(message)
    this.name = 'RepositoryError'
    this.cause = cause
  }
}

/** 包装 Dexie 操作，统一错误语义 */
export async function guard<T>(operation: string, fn: () => Promise<T>): Promise<T> {
  try {
    return await fn()
  } catch (error) {
    throw new RepositoryError(`${operation}失败`, error)
  }
}
