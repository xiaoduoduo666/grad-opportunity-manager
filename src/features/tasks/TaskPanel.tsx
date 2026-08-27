import { useState } from 'react'
import { App, Button, Checkbox, Space, Table } from 'antd'
import { isTaskOverdue } from '@/domain/rules'
import { fromStorage } from '@/domain/time'
import { taskRepo } from '@/data'
import type { Milestone, Opportunity, Task, TaskInput } from '@/domain/types'
import { useUiStore } from '@/store/useUiStore'
import { ConfirmDeleteModal } from '@/components/ConfirmDeleteModal'
import { DeadlineTag, PriorityTag, TaskStatusTag } from '@/components/tags'
import { TaskFormModal } from './TaskFormModal'

export function TaskPanel({
  opportunity,
  tasks,
  milestones,
}: {
  opportunity: Opportunity
  tasks: Task[]
  milestones: Milestone[]
}) {
  const { message } = App.useApp()
  const now = fromStorage(useUiStore((s) => s.nowIso))
  const [editing, setEditing] = useState<Task | null | 'new'>(null)
  const [deleting, setDeleting] = useState<Task | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [busy, setBusy] = useState(false)

  async function onSubmit(input: TaskInput) {
    setSubmitting(true)
    try {
      if (editing && editing !== 'new') {
        await taskRepo.update(editing.id, input)
        // completedAt 只由 setStatus 负责，避免两处写同一字段
        await taskRepo.setStatus(editing.id, input.status)
        message.success('任务已保存')
      } else {
        const created = await taskRepo.create(input)
        await taskRepo.setStatus(created.id, input.status)
        message.success('任务已添加')
      }
      setEditing(null)
    } catch (error) {
      message.error(error instanceof Error ? error.message : '保存失败')
    } finally {
      setSubmitting(false)
    }
  }

  async function toggleDone(record: Task, done: boolean) {
    try {
      await taskRepo.setStatus(record.id, done ? 'done' : 'pending')
    } catch (error) {
      message.error(error instanceof Error ? error.message : '更新失败')
    }
  }

  async function confirmDelete() {
    if (!deleting) return
    setBusy(true)
    try {
      await taskRepo.remove(deleting.id)
      message.success('任务已删除')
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
          添加任务
        </Button>
      </div>
      <Table
        rowKey="id"
        size="small"
        pagination={false}
        dataSource={tasks}
        columns={[
          {
            title: '',
            width: 48,
            render: (_: unknown, record: Task) => (
              <Checkbox
                aria-label={`标记「${record.name}」完成`}
                checked={record.status === 'done'}
                onChange={(e) => void toggleDone(record, e.target.checked)}
              />
            ),
          },
          { title: '任务', dataIndex: 'name' },
          {
            title: '优先级',
            width: 120,
            render: (_: unknown, record: Task) => <PriorityTag value={record.priority} />,
          },
          {
            title: '状态',
            width: 110,
            render: (_: unknown, record: Task) => <TaskStatusTag status={record.status} />,
          },
          {
            title: '截止时间',
            render: (_: unknown, record: Task) => (
              <DeadlineTag dueAt={record.dueAt} overdue={isTaskOverdue(record, now)} now={now} />
            ),
          },
          {
            title: '操作',
            width: 160,
            render: (_: unknown, record: Task) => (
              <Space>
                <Button size="small" onClick={() => setEditing(record)}>
                  编辑
                </Button>
                <Button size="small" danger onClick={() => setDeleting(record)}>
                  删除
                </Button>
              </Space>
            ),
          },
        ]}
      />
      <TaskFormModal
        key={editing === 'new' ? 'new' : editing?.id}
        open={editing !== null}
        opportunityId={opportunity.id}
        milestones={milestones}
        initial={editing && editing !== 'new' ? editing : undefined}
        submitting={submitting}
        onCancel={() => setEditing(null)}
        onSubmit={onSubmit}
      />
      <ConfirmDeleteModal
        open={Boolean(deleting)}
        title="删除这个任务？"
        description={<p>将删除「{deleting?.name}」。此操作不可恢复。</p>}
        loading={busy}
        onOk={() => void confirmDelete()}
        onCancel={() => setDeleting(null)}
      />
    </div>
  )
}
