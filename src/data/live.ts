import { useLiveQuery } from 'dexie-react-hooks'
import { getMeta } from './db'
import { opportunityRepo } from './repositories/opportunityRepo'
import { milestoneRepo } from './repositories/milestoneRepo'
import { taskRepo } from './repositories/taskRepo'

/** 含归档的全量机会。加载中返回 undefined（BR-10）。 */
export function useLiveOpportunities() {
  return useLiveQuery(() => opportunityRepo.list({ includeArchived: true }))
}

export function useLiveMilestones() {
  return useLiveQuery(() => milestoneRepo.list())
}

export function useLiveTasks() {
  return useLiveQuery(() => taskRepo.list())
}

/** `{ value }` 在加载完成后才会出现，从而区分「还在读」和「没有这条 meta」。 */
export function useLiveMeta<T>(key: string) {
  return useLiveQuery(async (): Promise<{ value: T | undefined }> => {
    const value = await getMeta<T>(key)
    return { value }
  }, [key])
}
