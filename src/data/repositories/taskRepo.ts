import { db } from '../db'
import { guard, withCreateAudit, withUpdateAudit } from '../support'
import { nowIso } from '@/domain/time'
import type { Task, TaskInput } from '@/domain/types'
import type { TaskStatus } from '@/domain/enums'

export const taskRepo = {
  async list(): Promise<Task[]> {
    return guard('读取任务', () => db.tasks.toArray())
  },

  async listByOpportunity(opportunityId: string): Promise<Task[]> {
    return guard('读取任务', () => db.tasks.where('opportunityId').equals(opportunityId).toArray())
  },

  async get(id: string): Promise<Task | undefined> {
    return guard('读取任务', () => db.tasks.get(id))
  },

  async create(input: TaskInput): Promise<Task> {
    return guard('创建任务', async () => {
      const record = withCreateAudit(input) as Task
      await db.tasks.add(record)
      return record
    })
  },

  async update(id: string, patch: Partial<Task>): Promise<Task> {
    return guard('更新任务', async () => {
      await db.tasks.update(id, withUpdateAudit(patch))
      const updated = await db.tasks.get(id)
      if (!updated) throw new Error(`任务 ${id} 不存在`)
      return updated
    })
  },

  /** 切换状态；进入已完成时写入 completedAt，离开已完成时清空 */
  async setStatus(id: string, status: TaskStatus): Promise<Task> {
    const patch: Partial<Task> = {
      status,
      completedAt: status === 'done' ? nowIso() : null,
    }
    return this.update(id, patch)
  },

  async remove(id: string): Promise<void> {
    return guard('删除任务', () => db.tasks.delete(id).then(() => undefined))
  },
}
