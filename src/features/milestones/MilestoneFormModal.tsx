import { Form, Input, Modal, Select } from 'antd'
import {
  MILESTONE_STATUS_OPTIONS,
  MILESTONE_TYPE_OPTIONS,
} from '@/domain/enums'
import { dueAtFormRule, noteRule, requiredNameRule } from '@/domain/validation'
import { DateTimeField } from '@/components/DateTimeField'
import { toPickerValue, toStorage, type Dayjs } from '@/domain/time'
import type { Milestone, MilestoneInput } from '@/domain/types'

interface Values {
  type: MilestoneInput['type']
  customTypeLabel?: string
  title?: string
  dueAt?: Dayjs | null
  status: MilestoneInput['status']
  note?: string
}

export function MilestoneFormModal({
  open,
  opportunityId,
  initial,
  submitting,
  onCancel,
  onSubmit,
}: {
  open: boolean
  opportunityId: string
  initial?: Milestone
  submitting?: boolean
  onCancel: () => void
  onSubmit: (input: MilestoneInput) => Promise<void>
}) {
  const [form] = Form.useForm<Values>()
  const type = Form.useWatch('type', form)

  return (
    <Modal
      open={open}
      title={initial ? '编辑时间节点' : '新增时间节点'}
      onCancel={onCancel}
      onOk={() => form.submit()}
      confirmLoading={submitting}
      destroyOnHidden
    >
      <Form
        form={form}
        layout="vertical"
        initialValues={{
          type: initial?.type ?? 'applyDeadline',
          customTypeLabel: initial?.customTypeLabel,
          title: initial?.title,
          dueAt: toPickerValue(initial?.dueAt),
          status: initial?.status ?? (initial?.dueAt ? 'pending' : 'tbd'),
          note: initial?.note,
        }}
        onFinish={(values) => {
          const dueAt = toStorage(values.dueAt ?? null)
          let status = values.status
          if (!dueAt && status === 'pending') status = 'tbd'
          if (dueAt && status === 'tbd') status = 'pending'
          return onSubmit({
            opportunityId,
            type: values.type,
            customTypeLabel: values.type === 'custom' ? values.customTypeLabel?.trim() : undefined,
            title: values.title?.trim() || undefined,
            dueAt,
            status,
            note: values.note?.trim() || undefined,
          })
        }}
      >
        <Form.Item name="type" label="类型" rules={[{ required: true, message: '请选择类型' }]}>
          <Select options={MILESTONE_TYPE_OPTIONS} />
        </Form.Item>
        {type === 'custom' ? (
          <Form.Item name="customTypeLabel" label="自定义类型名称" rules={requiredNameRule('自定义类型名称')}>
            <Input maxLength={100} />
          </Form.Item>
        ) : null}
        <Form.Item name="title" label="补充说明">
          <Input placeholder="如：第二轮技术面" />
        </Form.Item>
        <Form.Item name="dueAt" label="截止时间" extra="可留空，将显示为「待确认」" rules={[dueAtFormRule]}>
          <DateTimeField />
        </Form.Item>
        <Form.Item name="status" label="状态" rules={[{ required: true, message: '请选择状态' }]}>
          <Select options={MILESTONE_STATUS_OPTIONS} />
        </Form.Item>
        <Form.Item name="note" label="备注" rules={[noteRule()]}>
          <Input.TextArea rows={3} maxLength={2000} showCount />
        </Form.Item>
      </Form>
    </Modal>
  )
}
