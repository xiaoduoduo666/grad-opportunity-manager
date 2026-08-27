import { useMemo, useState } from 'react'
import { App, Button, Card, Grid, List, Space, Table, Tag, Typography } from 'antd'
import { Link, useNavigate } from 'react-router'
import { opportunityRepo, useLiveMilestones, useLiveOpportunities, useLiveTasks } from '@/data'
import { filterOpportunities, earliestDueAt } from '@/domain/filters'
import { formatDateTime } from '@/domain/time'
import { useFilterStore } from '@/store/useFilterStore'
import { AsyncBoundary } from '@/components/AsyncBoundary'
import { ConfirmDeleteModal } from '@/components/ConfirmDeleteModal'
import { PageHeader } from '@/components/AppLayout'
import { CategoryTag, DeadlineTag, OpportunityStatusTag, PriorityTag } from '@/components/tags'
import { OpportunityFilterBar } from './OpportunityFilterBar'
import type { Opportunity } from '@/domain/types'

export function OpportunityListPage() {
  const { message } = App.useApp()
  const navigate = useNavigate()
  const screens = Grid.useBreakpoint()
  const isMobile = !screens.md
  const filters = useFilterStore()
  const opportunities = useLiveOpportunities()
  const milestones = useLiveMilestones()
  const tasks = useLiveTasks()
  const [deleting, setDeleting] = useState<Opportunity | null>(null)
  const [cascade, setCascade] = useState<{ milestones: number; tasks: number } | null>(null)
  const [busy, setBusy] = useState(false)

  const loading = opportunities === undefined || milestones === undefined || tasks === undefined
  const list = useMemo(() => {
    if (!opportunities || !milestones || !tasks) return []
    return filterOpportunities(opportunities, filters, milestones, tasks)
  }, [opportunities, milestones, tasks, filters])

  async function askDelete(record: Opportunity) {
    const counts = await opportunityRepo.countCascade(record.id)
    setCascade(counts)
    setDeleting(record)
  }

  async function confirmDelete() {
    if (!deleting) return
    setBusy(true)
    try {
      await opportunityRepo.remove(deleting.id)
      message.success('已删除')
      setDeleting(null)
    } catch (error) {
      message.error(error instanceof Error ? error.message : '删除失败')
    } finally {
      setBusy(false)
    }
  }

  async function toggleArchive(record: Opportunity) {
    try {
      await opportunityRepo.setArchived(record.id, !record.archived)
      message.success(record.archived ? '已取消归档' : '已归档')
    } catch (error) {
      message.error(error instanceof Error ? error.message : '操作失败')
    }
  }

  const columns = [
    {
      title: '名称',
      dataIndex: 'name',
      render: (name: string, record: Opportunity) => (
        <Link to={`/opportunities/${record.id}`}>
          {name}
          {record.archived ? <Tag style={{ marginLeft: 8 }}>已归档</Tag> : null}
        </Link>
      ),
    },
    {
      title: '类型',
      dataIndex: 'category',
      width: 90,
      render: (_: unknown, record: Opportunity) => <CategoryTag category={record.category} />,
    },
    {
      title: '组织',
      render: (_: unknown, record: Opportunity) => record.organization || '—',
    },
    {
      title: '状态',
      width: 100,
      render: (_: unknown, record: Opportunity) => <OpportunityStatusTag status={record.status} />,
    },
    {
      title: '优先级',
      width: 120,
      render: (_: unknown, record: Opportunity) => <PriorityTag value={record.priority} />,
    },
    {
      title: '最近截止',
      render: (_: unknown, record: Opportunity) => (
        <DeadlineTag dueAt={earliestDueAt(record.id, milestones ?? [], tasks ?? [])} />
      ),
    },
    {
      title: '更新',
      width: 150,
      render: (_: unknown, record: Opportunity) => formatDateTime(record.updatedAt),
    },
    {
      title: '操作',
      width: 220,
      render: (_: unknown, record: Opportunity) => (
        <Space size="small" wrap>
          <Button size="small" onClick={() => navigate(`/opportunities/${record.id}`)}>
            查看
          </Button>
          <Button size="small" onClick={() => navigate(`/opportunities/${record.id}/edit`)}>
            编辑
          </Button>
          <Button size="small" onClick={() => void toggleArchive(record)}>
            {record.archived ? '取消归档' : '归档'}
          </Button>
          <Button size="small" danger onClick={() => void askDelete(record)}>
            删除
          </Button>
        </Space>
      ),
    },
  ]

  return (
    <div>
      <PageHeader
        title="机会"
        extra={
          <Link to="/opportunities/new">
            <Button type="primary">新建机会</Button>
          </Link>
        }
      />
      <OpportunityFilterBar opportunities={opportunities ?? []} />
      <AsyncBoundary
        loading={loading}
        empty={list.length === 0}
        emptyTitle={opportunities?.length ? '没有符合筛选条件的机会' : '还没有机会'}
        emptyDescription="手动添加保研、校招、实习等机会，围绕截止日期管理节点和任务。"
        emptyAction={
          <Link to="/opportunities/new">
            <Button type="primary">创建第一个机会</Button>
          </Link>
        }
      >
        {isMobile ? (
          <List
            dataSource={list}
            renderItem={(record) => (
              <Card size="small" className="opp-card" key={record.id}>
                <Typography.Title level={5} style={{ marginTop: 0 }}>
                  <Link to={`/opportunities/${record.id}`}>{record.name}</Link>
                </Typography.Title>
                <Space wrap size={[4, 4]}>
                  <CategoryTag category={record.category} />
                  <OpportunityStatusTag status={record.status} />
                  <PriorityTag value={record.priority} />
                  {record.archived ? <Tag>已归档</Tag> : null}
                </Space>
                <div className="muted" style={{ marginTop: 8 }}>
                  {record.organization || '未填组织'} · {record.city || '未填城市'}
                </div>
                <div style={{ marginTop: 8 }}>
                  <DeadlineTag dueAt={earliestDueAt(record.id, milestones ?? [], tasks ?? [])} />
                </div>
                <Space wrap style={{ marginTop: 12 }}>
                  <Button size="small" onClick={() => navigate(`/opportunities/${record.id}/edit`)}>
                    编辑
                  </Button>
                  <Button size="small" onClick={() => void toggleArchive(record)}>
                    {record.archived ? '取消归档' : '归档'}
                  </Button>
                  <Button size="small" danger onClick={() => void askDelete(record)}>
                    删除
                  </Button>
                </Space>
              </Card>
            )}
          />
        ) : (
          <Table
            rowKey="id"
            size="small"
            columns={columns}
            dataSource={list}
            pagination={{ pageSize: 20, showSizeChanger: true }}
          />
        )}
      </AsyncBoundary>
      <ConfirmDeleteModal
        open={Boolean(deleting)}
        title="删除机会？"
        description={
          <div>
            将删除「{deleting?.name}」及其 {cascade?.milestones ?? 0} 个时间节点、{cascade?.tasks ?? 0} 个任务。此操作不可恢复。
          </div>
        }
        loading={busy}
        onOk={() => void confirmDelete()}
        onCancel={() => setDeleting(null)}
      />
    </div>
  )
}
