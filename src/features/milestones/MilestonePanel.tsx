import { useMemo, useState } from 'react'
import { App, Button, Space, Table, Timeline } from 'antd'
import { compareByDue, isMilestoneOverdue, milestoneDisplayTitle, milestoneToAgendaItem } from '@/domain/rules'
import { fromStorage } from '@/domain/time'
import { milestoneRepo } from '@/data'
import type { Milestone, MilestoneInput, Opportunity } from '@/domain/types'
import { useUiStore } from '@/store/useUiStore'
import { ConfirmDeleteModal } from '@/components/ConfirmDeleteModal'
import { DeadlineTag, MilestoneStatusTag, MilestoneTypeTag } from '@/components/tags'
import { MilestoneFormModal } from './MilestoneFormModal'

export function MilestonePanel({ opportunity, milestones }: { opportunity: Opportunity; milestones: Milestone[] }) {
  const { message } = App.useApp()
  const now = fromStorage(useUiStore((s) => s.nowIso))
  const [editing, setEditing] = useState<Milestone | null | 'new'>(null)
  const [deleting, setDeleting] = useState<Milestone | null>(null)
  const [linked, setLinked] = useState(0)
  const [busy, setBusy] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  async function saveMilestone(input: MilestoneInput) {
    setSubmitting(true)
    try {
      if (editing && editing !== 'new') {
        await milestoneRepo.update(editing.id, input)
        message.success('节点已更新')
      } else {
        await milestoneRepo.create(input)
        message.success('节点已添加')
      }
      setEditing(null)
    } catch (error) {
      message.error(error instanceof Error ? error.message : '保存失败')
    } finally {
      setSubmitting(false)
    }
  }

  const sorted = useMemo(() => {
    return [...milestones].sort((a, b) =>
      compareByDue(milestoneToAgendaItem(a, opportunity, now), milestoneToAgendaItem(b, opportunity, now)),
    )
  }, [milestones, opportunity, now])

  async function openDelete(record: Milestone) {
    setLinked(await milestoneRepo.countLinkedTasks(record.id))
    setDeleting(record)
  }

  async function confirmDelete() {
    if (!deleting) return
    setBusy(true)
    try {
      await milestoneRepo.remove(deleting.id)
      message.success('节点已删除')
      setDeleting(null)
    } catch (error) {
      message.error(error instanceof Error ? error.message : '删除失败')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div>
      <div className="panel-toolbar">
        <Button type="primary" onClick={() => setEditing('new')}>
          添加时间节点
        </Button>
      </div>
      <Timeline
        className="milestone-timeline"
        items={sorted.map((item) => ({
          color: isMilestoneOverdue(item, now) ? 'red' : 'blue',
          children: (
            <Space direction="vertical" size={4}>
              <Space wrap>
                <strong>{milestoneDisplayTitle(item)}</strong>
                <MilestoneTypeTag milestone={item} />
                <MilestoneStatusTag status={item.status} />
                <DeadlineTag dueAt={item.dueAt} overdue={isMilestoneOverdue(item, now)} now={now} />
              </Space>
              {item.note ? <div className="muted">{item.note}</div> : null}
            </Space>
          ),
        }))}
      />
      <Table
        rowKey="id"
        size="small"
        pagination={false}
        dataSource={sorted}
        columns={[
          { title: '节点', render: (_: unknown, record: Milestone) => milestoneDisplayTitle(record) },
          { title: '状态', width: 110, render: (_: unknown, record: Milestone) => <MilestoneStatusTag status={record.status} /> },
          {
            title: '截止时间',
            render: (_: unknown, record: Milestone) => (
              <DeadlineTag dueAt={record.dueAt} overdue={isMilestoneOverdue(record, now)} now={now} />
            ),
          },
          {
            title: '操作',
            width: 160,
            render: (_: unknown, record: Milestone) => (
              <Space>
                <Button size="small" onClick={() => setEditing(record)}>
                  编辑
                </Button>
                <Button size="small" danger onClick={() => void openDelete(record)}>
                  删除
                </Button>
              </Space>
            ),
          },
        ]}
      />
      <MilestoneFormModal
        key={editing === 'new' ? 'new' : editing?.id}
        open={editing !== null}
        opportunityId={opportunity.id}
        initial={editing && editing !== 'new' ? editing : undefined}
        submitting={submitting}
        onCancel={() => setEditing(null)}
        onSubmit={saveMilestone}
      />
      <ConfirmDeleteModal
        open={Boolean(deleting)}
        title="删除这个时间节点？"
        description={
          <p>
            将删除「{deleting ? milestoneDisplayTitle(deleting) : ''}」。
            {linked > 0 ? ` 该节点下有 ${linked} 个任务，任务不会被删除，仅解除关联。` : ''}
          </p>
        }
        loading={busy}
        onOk={() => void confirmDelete()}
        onCancel={() => setDeleting(null)}
      />
    </div>
  )
}
