import { useState } from 'react'
import { App, Button, Space, Tag, Tabs, Typography } from 'antd'
import { Link, useNavigate, useParams } from 'react-router'
import { opportunityRepo, useLiveMilestones, useLiveOpportunities, useLiveTasks } from '@/data'
import { OVERDUE_HINT } from '@/domain/copy'
import { AsyncBoundary } from '@/components/AsyncBoundary'
import { ConfirmDeleteModal } from '@/components/ConfirmDeleteModal'
import { PageHeader } from '@/components/AppLayout'
import { CategoryTag, OpportunityStatusTag, PriorityTag } from '@/components/tags'
import { MilestonePanel } from '@/features/milestones/MilestonePanel'
import { TaskPanel } from '@/features/tasks/TaskPanel'
import type { Opportunity } from '@/domain/types'

export function OpportunityDetailPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { message } = App.useApp()
  const opportunities = useLiveOpportunities()
  const milestones = useLiveMilestones()
  const tasks = useLiveTasks()
  const [deleting, setDeleting] = useState<Opportunity | null>(null)
  const [cascade, setCascade] = useState<{ milestones: number; tasks: number } | null>(null)
  const [busy, setBusy] = useState(false)

  const current = opportunities?.find((o) => o.id === id)
  const relatedMilestones = (milestones ?? []).filter((m) => m.opportunityId === id)
  const relatedTasks = (tasks ?? []).filter((t) => t.opportunityId === id)
  const loading = opportunities === undefined || milestones === undefined || tasks === undefined

  async function askDelete() {
    if (!current) return
    setCascade(await opportunityRepo.countCascade(current.id))
    setDeleting(current)
  }

  async function confirmDelete() {
    if (!deleting) return
    setBusy(true)
    try {
      await opportunityRepo.remove(deleting.id)
      message.success('已删除')
      navigate('/opportunities')
    } catch (error) {
      message.error(error instanceof Error ? error.message : '删除失败')
    } finally {
      setBusy(false)
    }
  }

  async function toggleArchive() {
    if (!current) return
    try {
      await opportunityRepo.setArchived(current.id, !current.archived)
      message.success(current.archived ? '已取消归档' : '已归档')
    } catch (error) {
      message.error(error instanceof Error ? error.message : '操作失败')
    }
  }

  return (
    <div>
      <AsyncBoundary
        loading={loading}
        empty={!current}
        emptyTitle="没有找到这个机会"
        emptyAction={
          <Link to="/opportunities">
            <Button>返回列表</Button>
          </Link>
        }
      >
        {current ? (
          <>
            <PageHeader
              title={current.name}
              extra={
                <Space wrap>
                  <Button onClick={() => navigate(`/opportunities/${current.id}/edit`)}>编辑</Button>
                  <Button onClick={() => void toggleArchive()}>{current.archived ? '取消归档' : '归档'}</Button>
                  <Button danger onClick={() => void askDelete()}>
                    删除
                  </Button>
                </Space>
              }
            />
            <Space wrap size={[8, 8]} className="detail-meta">
              <CategoryTag category={current.category} />
              <OpportunityStatusTag status={current.status} />
              <PriorityTag value={current.priority} />
              {current.archived ? <Tag>已归档</Tag> : null}
            </Space>
            <div className="detail-fields">
              <Field label="组织" value={current.organization} />
              <Field label="院系 / 部门 / 岗位" value={current.unit} />
              <Field label="方向" value={current.direction} />
              <Field label="城市" value={current.city} />
            </div>
            <Space wrap style={{ margin: '12px 0 16px' }}>
              {current.officialUrl ? (
                <Button href={current.officialUrl} target="_blank" rel="noreferrer">
                  官方公告
                </Button>
              ) : null}
              {current.applyUrl ? (
                <Button type="primary" href={current.applyUrl} target="_blank" rel="noreferrer">
                  投递入口
                </Button>
              ) : null}
              {!current.officialUrl && !current.applyUrl ? <span className="muted">尚未填写公告或投递链接</span> : null}
            </Space>
            {current.tags.length ? (
              <Space wrap style={{ marginBottom: 16 }}>
                {current.tags.map((tag) => (
                  <Tag key={tag}>{tag}</Tag>
                ))}
              </Space>
            ) : null}
            <Typography.Paragraph type="secondary">{OVERDUE_HINT}</Typography.Paragraph>
            <Tabs
              items={[
                {
                  key: 'milestones',
                  label: `时间节点（${relatedMilestones.length}）`,
                  children: <MilestonePanel opportunity={current} milestones={relatedMilestones} />,
                },
                {
                  key: 'tasks',
                  label: `任务（${relatedTasks.length}）`,
                  children: (
                    <TaskPanel opportunity={current} tasks={relatedTasks} milestones={relatedMilestones} />
                  ),
                },
                {
                  key: 'notes',
                  label: '描述与备注',
                  children: (
                    <div className="notes-tab">
                      <Typography.Title level={5}>描述</Typography.Title>
                      <Typography.Paragraph>{current.description || '暂无描述'}</Typography.Paragraph>
                      <Typography.Title level={5}>备注</Typography.Title>
                      <Typography.Paragraph>{current.note || '暂无备注'}</Typography.Paragraph>
                    </div>
                  ),
                },
              ]}
            />
          </>
        ) : null}
      </AsyncBoundary>
      <ConfirmDeleteModal
        open={Boolean(deleting)}
        title="删除机会？"
        description={
          <div>
            将删除「{deleting?.name}」及其 {cascade?.milestones ?? 0} 个时间节点、{cascade?.tasks ?? 0}{' '}
            个任务。此操作不可恢复。
          </div>
        }
        loading={busy}
        onOk={() => void confirmDelete()}
        onCancel={() => setDeleting(null)}
      />
    </div>
  )
}

function Field({ label, value }: { label: string; value?: string }) {
  return (
    <div className="detail-field">
      <span className="detail-label">{label}</span>
      <span>{value || '—'}</span>
    </div>
  )
}
