/** 数据层对外接口。UI / store 只从这里引入，不要直接碰 db.ts。 */

export { SCHEMA_VERSION, META_KEYS, ensureMeta, getMeta, setMeta } from './db'
export { RepositoryError } from './support'
export { opportunityRepo } from './repositories/opportunityRepo'
export { milestoneRepo } from './repositories/milestoneRepo'
export { taskRepo } from './repositories/taskRepo'
export { backupRepo, parseBackup, BACKUP_APP_ID } from './repositories/backupRepo'
export type { BackupFile, ImportMode, ImportResult } from './repositories/backupRepo'
export { useLiveOpportunities, useLiveMilestones, useLiveTasks, useLiveMeta } from './live'
