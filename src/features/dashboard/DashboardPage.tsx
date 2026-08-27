import { useMemo, useState } from 'react'
import { Alert, App, Button, Card, Col, Row, Statistic } from 'antd'
import { Link } from 'react-router'
import {
  META_KEYS,
  milestoneRepo,
  setMeta,
  taskRepo,
  useLiveMeta,
  useLiveMilestones,
  useLiveOpportunities,
  useLiveTasks,
} from '@/data'
import { LOCAL_DATA_NOTICE, NO_PUSH_NOTICE, OVERDUE_HINT } from '@/domain/copy'
import { buildAgenda, todayTasks } from '@/domain/rules'
import { fromStorage } from '@/domain/time'
import type { AgendaItem } from '@/domain/types'
import { useUiStore } from '@/store/useUiStore'
import { AgendaRow } from '@/components/AgendaRow'
import { AsyncBoundary } from '@/components/AsyncBoundary'
import { PageHeader } from '@/components/AppLayout'

const SECTIONS: { key: 'overdue' | 'today' | 'next3Days' | 'next7Days' | 'tbd'; title: string; extra?: string }[] = [
  { key: 'overdue', title: '已过期但未完成', extra: OVERDUE_HINT },
  { key: 'today', title: '今日到期' },
  { key: 'next3Days', title: '未来 1–3 天到期' },
  { key: 'next7Days', title: '未来 4–7 天到期' },
  { key: 'tbd', title: '待确认（无截止时间）' },
]

export function DashboardPage() {
  const { message } = App.useApp()
  const nowIso = useUiStore((s) => s.nowIso)
  const now = fromStorage(nowIso)
  const opportunities = useLiveOpportunities()
  const milestones = useLiveMilestones()
  const tasks = useLiveTasks()
  const onboarded = useLiveMeta<string>(META_KEYS.onboardedAt)
  const lastExported = useLiveMeta<string>(META_KEYS.lastExportedAt)
  const [pendingId, setPendingId] = useState<string | null>(null)

  const loading = opportunities === undefined || milestones === undefined || tasks === undefined
  const buckets = useMemo(() => {
    if (!opportunities || !milestones || !tasks) return null
    return buildAgenda(opportunities, milestones, tasks, now)
  }, [opportunities, milestones, tasks, now])

  const activeCount = (opportunities ?? []).filter((o) => !o.archived).length
  const weekCount = buckets ? buckets.today.length + buckets.next3Days.length + buckets.next7Days.length : 0

  const showBackupNudge = (() => {
    if (!lastExported) return false
    if (!lastExported.value) return activeCount > 0
    const age = now.valueOf() - fromStorage(lastExported.value).valueOf()
    return age > 7 * 24 * 60 * 60 * 1000
  })()

  async function markDone(item: AgendaItem) {
    setPendingId(item.id)
    try {
      if (item.kind === 'milestone') await milestoneRepo.update(item.id, { status: 'done' })
      else await taskRepo.setStatus(item.id, 'done')
      message.success('已标记完成')
    } catch (error) {
      message.error(error instanceof Error ? error.message : '操作失败')
    } finally {
      setPendingId(null)
    }
  }

  const taskItems = buckets ? todayTasks(buckets) : []

  return (
    <div>
      <PageHeader
        title="首页"
        extra={
          <Link to="/opportunities/new">
            <Button type="primary">新建机会</Button>
          </Link>
        }
      />
      {onboarded && !onboarded.value ? (
        <Alert
          className="page-alert"
          type="info"
          showIcon
          message="使用前请了解"
          description={
            <div>
              <p>{LOCAL_DATA_NOTICE}</p>
              <p style={{ marginBottom: 0 }}>{NO_PUSH_NOTICE}</p>
            </div>
          }
          action={
            <Button size="small" onClick={() => void setMeta(META_KEYS.onboardedAt, nowIso)}>
              知道了
            </Button>
          }
        />
      ) : null}
      {showBackupNudge ? (
        <Alert
          className="page-alert"
          type="warning"
          showIcon
          message="建议导出备份"
          description="超过 7 天未导出，或尚未导出过。招聘季数据丢失代价很高，请到「设置」导出 JSON。"
          action={
            <Link to="/settings">
              <Button size="small">去设置</Button>
            </Link>
          }
        />
      ) : null}

      <Row gutter={[12, 12]} className="stat-row">
        <Col xs={12} md={6}>
          <Card size="small">
            <Statistic title="进行中的机会" value={activeCount} />
          </Card>
        </Col>
        <Col xs={12} md={6}>
          <Card size="small">
            <Statistic title="今日到期" value={buckets?.today.length ?? 0} />
          </Card>
        </Col>
        <Col xs={12} md={6}>
          <Card size="small">
            <Statistic title="本周到期" value={weekCount} />
          </Card>
        </Col>
        <Col xs={12} md={6}>
          <Card size="small">
            <Statistic title="已过期未完成" value={buckets?.overdue.length ?? 0} valueStyle={{ color: '#cf1322' }} />
          </Card>
        </Col>
      </Row>

      <AsyncBoundary
        loading={loading}
        empty={false}
        emptyTitle=""
      >
        {SECTIONS.map((section) => {
          const list = buckets?.[section.key] ?? []
          return (
            <Card
              key={section.key}
              size="small"
              className={`agenda-card${section.key === 'overdue' ? ' is-overdue' : ''}`}
              title={section.title}
              extra={list.length ? `${list.length} 项` : null}
            >
              {section.extra ? <div className="section-hint">{section.extra}</div> : null}
              {list.length === 0 ? (
                <div className="muted">暂无事项</div>
              ) : (
                list.map((item) => (
                  <AgendaRow
                    key={`${item.kind}-${item.id}`}
                    item={item}
                    now={now}
                    onComplete={markDone}
                    completing={pendingId === item.id}
                  />
                ))
              )}
            </Card>
          )
        })}
        <Card size="small" className="agenda-card" title="今日待办任务" extra="仅含任务，可能与上方分组重复">
          {taskItems.length === 0 ? (
            <div className="muted">暂无任务</div>
          ) : (
            taskItems.map((item) => (
              <AgendaRow
                key={`task-focus-${item.id}`}
                item={item}
                now={now}
                onComplete={markDone}
                completing={pendingId === item.id}
              />
            ))
          )}
        </Card>
      </AsyncBoundary>
    </div>
  )
}
