import { db } from '../db'
import { guard, withCreateAudit, withUpdateAudit } from '../support'
import { nowIso } from '@/domain/time'
import type { Opportunity, OpportunityInput } from '@/domain/types'

export interface OpportunityQuery {
  /** 是否包含已归档，默认 false */
  includeArchived?: boolean
  /** 只看已归档 */
  onlyArchived?: boolean
}

export const opportunityRepo = {
  async list(query: OpportunityQuery = {}): Promise<Opportunity[]> {
    return guard('读取机会列表', async () => {
      const all = await db.opportunities.toArray()
      if (query.onlyArchived) return all.filter((o) => o.archived)
      if (query.includeArchived) return all
      return all.filter((o) => !o.archived)
    })
  },

  async get(id: string): Promise<Opportunity | undefined> {
    return guard('读取机会详情', () => db.opportunities.get(id))
  },

  async create(input: OpportunityInput): Promise<Opportunity> {
    return guard('创建机会', async () => {
      const record: Opportunity = withCreateAudit({
        archived: false,
        archivedAt: null,
        ...input,
      }) as Opportunity
      await db.opportunities.add(record)
      return record
    })
  },

  async update(id: string, patch: Partial<Opportunity>): Promise<Opportunity> {
    return guard('更新机会', async () => {
      await db.opportunities.update(id, withUpdateAudit(patch))
      const updated = await db.opportunities.get(id)
      if (!updated) throw new Error(`机会 ${id} 不存在`)
      return updated
    })
  },

  /** 归档 / 取消归档。归档独立于 status（ADR-2），不修改 status 字段 */
  async setArchived(id: string, archived: boolean): Promise<Opportunity> {
    return this.update(id, { archived, archivedAt: archived ? nowIso() : null })
  },

  /**
   * 删除机会并级联删除其节点与任务。
   * 用事务保证不留孤儿数据。
   */
  async remove(id: string): Promise<void> {
    return guard('删除机会', async () => {
      await db.transaction('rw', db.opportunities, db.milestones, db.tasks, async () => {
        await db.milestones.where('opportunityId').equals(id).delete()
        await db.tasks.where('opportunityId').equals(id).delete()
        await db.opportunities.delete(id)
      })
    })
  },

  /** 删除前统计级联影响，用于二次确认弹窗文案（BR-8） */
  async countCascade(id: string): Promise<{ milestones: number; tasks: number }> {
    return guard('统计关联数据', async () => {
      const [milestones, tasks] = await Promise.all([
        db.milestones.where('opportunityId').equals(id).count(),
        db.tasks.where('opportunityId').equals(id).count(),
      ])
      return { milestones, tasks }
    })
  },
}
