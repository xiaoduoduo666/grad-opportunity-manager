import { APP_TZ, nowIso } from '@/domain/time'
import {
  MILESTONE_STATUSES,
  MILESTONE_TYPES,
  OPPORTUNITY_CATEGORIES,
  OPPORTUNITY_STATUSES,
  PRIORITIES,
  TASK_STATUSES,
} from '@/domain/enums'
import type { Milestone, Opportunity, Task } from '@/domain/types'
import { SCHEMA_VERSION, db, getMeta, setMeta, META_KEYS } from '../db'
import { guard, RepositoryError } from '../support'

export const BACKUP_APP_ID = 'grad-opportunity-manager'

export interface BackupFile {
  app: typeof BACKUP_APP_ID
  schemaVersion: number
  timezone: string
  exportedAt: string
  opportunities: Opportunity[]
  milestones: Milestone[]
  tasks: Task[]
}

export type ImportMode = 'replace' | 'merge'

export interface ImportResult {
  opportunities: number
  milestones: number
  tasks: number
  skipped: number
  warnings: string[]
}

function isIso(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0 && !Number.isNaN(Date.parse(value))
}

function isIsoOrNull(value: unknown): value is string | null {
  return value === null || value === undefined || isIso(value)
}

function isIn<T extends string>(value: unknown, allowed: readonly T[]): value is T {
  return typeof value === 'string' && (allowed as readonly string[]).includes(value)
}

function asStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  return value.filter((item): item is string => typeof item === 'string')
}

function parseOpportunity(raw: unknown, index: number): Opportunity {
  if (!raw || typeof raw !== 'object') throw new Error(`机会 #${index + 1} 格式无效`)
  const r = raw as Record<string, unknown>
  if (typeof r.id !== 'string' || !r.id) throw new Error(`机会 #${index + 1} 缺少 id`)
  if (typeof r.name !== 'string' || !r.name.trim()) throw new Error(`机会 ${r.id} 缺少名称`)
  if (!isIn(r.category, OPPORTUNITY_CATEGORIES)) throw new Error(`机会 ${r.id} 类型无效`)
  if (!isIn(r.status, OPPORTUNITY_STATUSES)) throw new Error(`机会 ${r.id} 状态无效`)
  if (!isIn(r.priority, PRIORITIES)) throw new Error(`机会 ${r.id} 优先级无效`)
  if (!isIso(r.createdAt) || !isIso(r.updatedAt)) throw new Error(`机会 ${r.id} 时间戳无效`)
  return {
    id: r.id,
    name: r.name,
    category: r.category,
    organization: typeof r.organization === 'string' ? r.organization : undefined,
    unit: typeof r.unit === 'string' ? r.unit : undefined,
    direction: typeof r.direction === 'string' ? r.direction : undefined,
    city: typeof r.city === 'string' ? r.city : undefined,
    officialUrl: typeof r.officialUrl === 'string' ? r.officialUrl : undefined,
    applyUrl: typeof r.applyUrl === 'string' ? r.applyUrl : undefined,
    description: typeof r.description === 'string' ? r.description : undefined,
    tags: asStringArray(r.tags),
    status: r.status,
    priority: r.priority,
    note: typeof r.note === 'string' ? r.note : undefined,
    archived: Boolean(r.archived),
    archivedAt: isIsoOrNull(r.archivedAt) ? (r.archivedAt ?? null) : null,
    createdAt: r.createdAt,
    updatedAt: r.updatedAt,
  }
}

function parseMilestone(raw: unknown, index: number): Milestone {
  if (!raw || typeof raw !== 'object') throw new Error(`时间节点 #${index + 1} 格式无效`)
  const r = raw as Record<string, unknown>
  if (typeof r.id !== 'string' || !r.id) throw new Error(`时间节点 #${index + 1} 缺少 id`)
  if (typeof r.opportunityId !== 'string' || !r.opportunityId) throw new Error(`时间节点 ${r.id} 缺少所属机会`)
  if (!isIn(r.type, MILESTONE_TYPES)) throw new Error(`时间节点 ${r.id} 类型无效`)
  if (!isIn(r.status, MILESTONE_STATUSES)) throw new Error(`时间节点 ${r.id} 状态无效`)
  if (!isIsoOrNull(r.dueAt)) throw new Error(`时间节点 ${r.id} 截止时间无效`)
  if (!isIso(r.createdAt) || !isIso(r.updatedAt)) throw new Error(`时间节点 ${r.id} 时间戳无效`)
  return {
    id: r.id,
    opportunityId: r.opportunityId,
    type: r.type,
    customTypeLabel: typeof r.customTypeLabel === 'string' ? r.customTypeLabel : undefined,
    title: typeof r.title === 'string' ? r.title : undefined,
    dueAt: r.dueAt ?? null,
    status: r.status,
    note: typeof r.note === 'string' ? r.note : undefined,
    createdAt: r.createdAt,
    updatedAt: r.updatedAt,
  }
}

function parseTask(raw: unknown, index: number): Task {
  if (!raw || typeof raw !== 'object') throw new Error(`任务 #${index + 1} 格式无效`)
  const r = raw as Record<string, unknown>
  if (typeof r.id !== 'string' || !r.id) throw new Error(`任务 #${index + 1} 缺少 id`)
  if (typeof r.opportunityId !== 'string' || !r.opportunityId) throw new Error(`任务 ${r.id} 缺少所属机会`)
  if (typeof r.name !== 'string' || !r.name.trim()) throw new Error(`任务 ${r.id} 缺少名称`)
  if (!isIn(r.priority, PRIORITIES)) throw new Error(`任务 ${r.id} 优先级无效`)
  if (!isIn(r.status, TASK_STATUSES)) throw new Error(`任务 ${r.id} 状态无效`)
  if (!isIsoOrNull(r.dueAt)) throw new Error(`任务 ${r.id} 截止时间无效`)
  if (!isIso(r.createdAt) || !isIso(r.updatedAt)) throw new Error(`任务 ${r.id} 时间戳无效`)
  return {
    id: r.id,
    opportunityId: r.opportunityId,
    milestoneId: typeof r.milestoneId === 'string' ? r.milestoneId : r.milestoneId === null ? null : undefined,
    name: r.name,
    dueAt: r.dueAt ?? null,
    priority: r.priority,
    status: r.status,
    note: typeof r.note === 'string' ? r.note : undefined,
    completedAt: isIsoOrNull(r.completedAt) ? (r.completedAt ?? null) : null,
    createdAt: r.createdAt,
    updatedAt: r.updatedAt,
  }
}

export function parseBackup(input: unknown): BackupFile {
  if (!input || typeof input !== 'object') throw new RepositoryError('备份文件不是有效 JSON 对象')
  const raw = input as Record<string, unknown>
  if (raw.app !== BACKUP_APP_ID) {
    throw new RepositoryError('这不是本应用导出的备份文件')
  }
  if (typeof raw.schemaVersion !== 'number') throw new RepositoryError('备份缺少 schemaVersion')
  if (raw.schemaVersion > SCHEMA_VERSION) {
    throw new RepositoryError(
      `备份版本 ${raw.schemaVersion} 高于当前应用（${SCHEMA_VERSION}），请先升级应用再导入`,
    )
  }
  if (!Array.isArray(raw.opportunities) || !Array.isArray(raw.milestones) || !Array.isArray(raw.tasks)) {
    throw new RepositoryError('备份缺少 opportunities / milestones / tasks 数组')
  }

  const opportunities = raw.opportunities.map(parseOpportunity)
  const milestones = raw.milestones.map(parseMilestone)
  const tasks = raw.tasks.map(parseTask)

  const oppIds = new Set(opportunities.map((o) => o.id))
  for (const m of milestones) {
    if (!oppIds.has(m.opportunityId)) {
      throw new RepositoryError(`时间节点 ${m.id} 引用了不存在的机会 ${m.opportunityId}`)
    }
  }
  for (const t of tasks) {
    if (!oppIds.has(t.opportunityId)) {
      throw new RepositoryError(`任务 ${t.id} 引用了不存在的机会 ${t.opportunityId}`)
    }
  }

  return {
    app: BACKUP_APP_ID,
    schemaVersion: raw.schemaVersion,
    timezone: typeof raw.timezone === 'string' ? raw.timezone : APP_TZ,
    exportedAt: isIso(raw.exportedAt) ? raw.exportedAt : nowIso(),
    opportunities,
    milestones,
    tasks,
  }
}

export const backupRepo = {
  async exportAll(): Promise<BackupFile> {
    return guard('导出数据', async () => {
      const [opportunities, milestones, tasks] = await Promise.all([
        db.opportunities.toArray(),
        db.milestones.toArray(),
        db.tasks.toArray(),
      ])
      const payload: BackupFile = {
        app: BACKUP_APP_ID,
        schemaVersion: SCHEMA_VERSION,
        timezone: APP_TZ,
        exportedAt: nowIso(),
        opportunities,
        milestones,
        tasks,
      }
      await setMeta(META_KEYS.lastExportedAt, payload.exportedAt)
      return payload
    })
  },

  async importAll(raw: unknown, mode: ImportMode): Promise<ImportResult> {
    return guard('导入数据', async () => {
      const backup = parseBackup(raw)
      const warnings: string[] = []
      if (backup.timezone && backup.timezone !== APP_TZ) {
        warnings.push(`备份时区为 ${backup.timezone}，导入后仍按 ${APP_TZ} 展示与计算`)
      }

      if (mode === 'replace') {
        await db.transaction('rw', db.opportunities, db.milestones, db.tasks, async () => {
          await db.opportunities.clear()
          await db.milestones.clear()
          await db.tasks.clear()
          await db.opportunities.bulkAdd(backup.opportunities)
          await db.milestones.bulkAdd(backup.milestones)
          await db.tasks.bulkAdd(backup.tasks)
        })
        return {
          opportunities: backup.opportunities.length,
          milestones: backup.milestones.length,
          tasks: backup.tasks.length,
          skipped: 0,
          warnings,
        }
      }

      // merge：已有 id 跳过
      const [existingOpp, existingMs, existingTasks] = await Promise.all([
        db.opportunities.toArray(),
        db.milestones.toArray(),
        db.tasks.toArray(),
      ])
      const oppIds = new Set(existingOpp.map((o) => o.id))
      const msIds = new Set(existingMs.map((m) => m.id))
      const taskIds = new Set(existingTasks.map((t) => t.id))

      const newOpps = backup.opportunities.filter((o) => !oppIds.has(o.id))
      const knownOppIds = new Set([...oppIds, ...newOpps.map((o) => o.id)])
      const newMs = backup.milestones.filter((m) => !msIds.has(m.id) && knownOppIds.has(m.opportunityId))
      const newTasks = backup.tasks.filter((t) => !taskIds.has(t.id) && knownOppIds.has(t.opportunityId))

      const skipped =
        backup.opportunities.length -
        newOpps.length +
        (backup.milestones.length - newMs.length) +
        (backup.tasks.length - newTasks.length)

      await db.transaction('rw', db.opportunities, db.milestones, db.tasks, async () => {
        if (newOpps.length) await db.opportunities.bulkAdd(newOpps)
        if (newMs.length) await db.milestones.bulkAdd(newMs)
        if (newTasks.length) await db.tasks.bulkAdd(newTasks)
      })

      return {
        opportunities: newOpps.length,
        milestones: newMs.length,
        tasks: newTasks.length,
        skipped,
        warnings,
      }
    })
  },

  async clearAll(): Promise<void> {
    return guard('清空数据', async () => {
      await db.transaction('rw', db.opportunities, db.milestones, db.tasks, async () => {
        await db.opportunities.clear()
        await db.milestones.clear()
        await db.tasks.clear()
      })
    })
  },

  async lastExportedAt(): Promise<string | undefined> {
    return getMeta<string>(META_KEYS.lastExportedAt)
  },
}
