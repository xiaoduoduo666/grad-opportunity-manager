import Dexie, { type EntityTable } from 'dexie'
import type { MetaRecord, Milestone, Opportunity, Task } from '@/domain/types'
import { APP_TZ } from '@/domain/time'

/** 当前 schema 版本，写入 meta 表，导入数据时校验（风险 8） */
export const SCHEMA_VERSION = 1

export const META_KEYS = {
  schemaVersion: 'schemaVersion',
  timezone: 'timezone',
  lastExportedAt: 'lastExportedAt',
  onboardedAt: 'onboardedAt',
} as const

class AppDatabase extends Dexie {
  opportunities!: EntityTable<Opportunity, 'id'>
  milestones!: EntityTable<Milestone, 'id'>
  tasks!: EntityTable<Task, 'id'>
  meta!: EntityTable<MetaRecord, 'key'>

  constructor() {
    super('grad-opportunity-manager')

    // 索引选取依据：列表筛选（category/status/priority/direction/city/archived）
    // 与 Dashboard 分桶（[status+dueAt]）的实际查询模式。
    this.version(1).stores({
      opportunities: 'id, name, category, status, priority, direction, city, archived, updatedAt',
      milestones: 'id, opportunityId, type, status, dueAt, [status+dueAt]',
      tasks: 'id, opportunityId, milestoneId, status, priority, dueAt, [status+dueAt]',
      meta: 'key',
    })

    // 后续加字段时在此追加 this.version(2).stores({...}).upgrade(tx => ...)
    // 新字段一律可选并带默认值，避免旧数据不兼容。
  }
}

export const db = new AppDatabase()

/** 初始化 meta（幂等，可重复调用） */
export async function ensureMeta(): Promise<void> {
  await db.transaction('rw', db.meta, async () => {
    const existing = await db.meta.get(META_KEYS.schemaVersion)
    if (!existing) {
      await db.meta.bulkPut([
        { key: META_KEYS.schemaVersion, value: SCHEMA_VERSION },
        { key: META_KEYS.timezone, value: APP_TZ },
      ])
    }
  })
}

export async function getMeta<T>(key: string): Promise<T | undefined> {
  const record = await db.meta.get(key)
  return record?.value as T | undefined
}

export async function setMeta(key: string, value: unknown): Promise<void> {
  await db.meta.put({ key, value })
}
