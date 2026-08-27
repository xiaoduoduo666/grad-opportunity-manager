import { db } from '../db'
import { guard, withCreateAudit, withUpdateAudit } from '../support'
import type { Milestone, MilestoneInput } from '@/domain/types'

export const milestoneRepo = {
  async list(): Promise<Milestone[]> {
    return guard('读取时间节点', () => db.milestones.toArray())
  },

  /** 某个机会下的全部节点（BR-1：一个机会可有多个） */
  async listByOpportunity(opportunityId: string): Promise<Milestone[]> {
    return guard('读取时间节点', () => db.milestones.where('opportunityId').equals(opportunityId).toArray())
  },

  async get(id: string): Promise<Milestone | undefined> {
    return guard('读取时间节点', () => db.milestones.get(id))
  },

  async create(input: MilestoneInput): Promise<Milestone> {
    return guard('创建时间节点', async () => {
      const record = withCreateAudit(input) as Milestone
      await db.milestones.add(record)
      return record
    })
  },

  async update(id: string, patch: Partial<Milestone>): Promise<Milestone> {
    return guard('更新时间节点', async () => {
      await db.milestones.update(id, withUpdateAudit(patch))
      const updated = await db.milestones.get(id)
      if (!updated) throw new Error(`时间节点 ${id} 不存在`)
      return updated
    })
  },

  /**
   * 删除节点。挂在该节点下的任务不删除，只解除关联 ——
   * 任务是用户自己写的待办，不应因节点被删而丢失。
   */
  async remove(id: string): Promise<void> {
    return guard('删除时间节点', async () => {
      await db.transaction('rw', db.milestones, db.tasks, async () => {
        await db.tasks.where('milestoneId').equals(id).modify({ milestoneId: null })
        await db.milestones.delete(id)
      })
    })
  },

  async countLinkedTasks(id: string): Promise<number> {
    return guard('统计关联任务', () => db.tasks.where('milestoneId').equals(id).count())
  },
}
