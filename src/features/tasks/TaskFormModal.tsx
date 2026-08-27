import { Form, Input, Modal, Select } from 'antd'
import { PRIORITY_OPTIONS, TASK_STATUS_OPTIONS } from '@/domain/enums'
import { dueAtFormRule, noteRule, requiredNameRule } from '@/domain/validation'
import { DateTimeField } from '@/components/DateTimeField'
import { toPickerValue, toStorage, type Dayjs } from '@/domain/time'
import { milestoneDisplayTitle } from '@/domain/rules'
import type { Milestone, Task, TaskInput } from '@/domain/types'

interface Values {
  name: string
  dueAt?: Dayjs | null
  priority: TaskInput['priority']
  status: TaskInput['status']
  milestoneId?: string | null
  note?: string
}

export function TaskFormModal({
  open,
  opportunityId,
  milestones,
  initial,
  submitting,
  onCancel,
  onSubmit,
}: {
  open: boolean
  opportunityId: string
  milestones: Milestone[]
  initial?: Task
  submitting?: boolean
  onCancel: () => void
  onSubmit: (input: TaskInput) => Promise<void>
}) {
  const [form] = Form.useForm<Values>()

  return (
    <Modal
      open={open}
      title={initial ? '编辑任务' : '新增任务'}
      onCancel={onCancel}
      onOk={() => form.submit()}
      confirmLoading={submitting}
      destroyOnHidden
    >
      <Form
        form={form}
        layout="vertical"
        initialValues={{
          name: initial?.name,
          dueAt: toPickerValue(initial?.dueAt),
          priority: initial?.priority ?? 'medium',
          status: initial?.status ?? 'pending',
          milestoneId: initial?.milestoneId ?? undefined,
          note: initial?.note,
        }}
        onFinish={(values) =>
          onSubmit({
            opportunityId,
            name: values.name.trim(),
            dueAt: toStorage(values.dueAt ?? null),
            priority: values.priority,
            status: values.status,
            milestoneId: values.milestoneId || null,
            note: values.note?.trim() || undefined,
          })
        }
      >
        <Form.Item name="name" label="名称" rules={requiredNameRule('任务名称')}>
          <Input maxLength={100} />
        </Form.Item>
        <Form.Item name="dueAt" label="截止时间" extra="可留空，将显示为「待确认」" rules={[dueAtFormRule]}>
          <DateTimeField />
        </Form.Item>
        <Form.Item name="priority" label="优先级" rules={[{ required: true, message: '请选择优先级' }]}>
          <Select options={PRIORITY_OPTIONS} />
        </Form.Item>
        <Form.Item name="status" label="状态" rules={[{ required: true, message: '请选择状态' }]}>
          <Select options={TASK_STATUS_OPTIONS} />
        </Form.Item>
        <Form.Item name="milestoneId" label="关联时间节点">
          <Select
            allowClear
            placeholder="可选"
            options={milestones.map((m) => ({ value: m.id, label: milestoneDisplayTitle(m) }))}
          />
        </Form.Item>
        <Form.Item name="note" label="备注" rules={[noteRule()]}>
          <Input.TextArea rows={3} maxLength={2000} showCount />
        </Form.Item>
      </Form>
    </Modal>
  )
}
