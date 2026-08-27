import { Button, Divider, Form, Input, Select } from 'antd'
import type { Opportunity, OpportunityInput } from '@/domain/types'
import {
  CATEGORY_OPTIONS,
  MILESTONE_TYPE_OPTIONS,
  OPPORTUNITY_STATUS_OPTIONS,
  PRIORITY_OPTIONS,
} from '@/domain/enums'
import {
  dueAtFormRule,
  noteRule,
  optionalUrlRule,
  requiredNameRule,
  TAG_LIMIT,
  TAG_MAX,
} from '@/domain/validation'
import { DateTimeField } from '@/components/DateTimeField'
import { toMilestoneDraft, toOpportunityInput, type MilestoneDraft, type OpportunityFormValues } from './formValues'

export function OpportunityForm({
  initial,
  submitting,
  submitText,
  onSubmit,
}: {
  initial?: Opportunity
  submitting?: boolean
  submitText: string
  onSubmit: (input: OpportunityInput, milestone: MilestoneDraft | null) => Promise<void>
}) {
  const [form] = Form.useForm<OpportunityFormValues>()
  const milestoneType = Form.useWatch('milestoneType', form)
  // 编辑时时间节点由详情页管理，这里只在新建时提供
  const isCreate = !initial

  return (
    <Form
      form={form}
      layout="vertical"
      initialValues={{
        name: initial?.name,
        category: initial?.category ?? 'postgrad',
        organization: initial?.organization,
        unit: initial?.unit,
        direction: initial?.direction,
        city: initial?.city,
        officialUrl: initial?.officialUrl,
        applyUrl: initial?.applyUrl,
        description: initial?.description,
        tags: initial?.tags ?? [],
        status: initial?.status ?? 'watching',
        priority: initial?.priority ?? 'medium',
        note: initial?.note,
      }}
      onFinish={(values) => onSubmit(toOpportunityInput(values), isCreate ? toMilestoneDraft(values) : null)}
      disabled={submitting}
    >
      <Form.Item name="name" label="名称" rules={requiredNameRule('名称')}>
        <Input maxLength={100} placeholder="如：清华大学计算机系保研" />
      </Form.Item>
      <Form.Item name="category" label="类型" rules={[{ required: true, message: '请选择类型' }]}>
        <Select options={CATEGORY_OPTIONS} />
      </Form.Item>
      <Form.Item name="organization" label="组织名称">
        <Input placeholder="学校 / 公司" />
      </Form.Item>
      <Form.Item name="unit" label="院系 / 部门 / 岗位">
        <Input />
      </Form.Item>
      <Form.Item name="direction" label="方向">
        <Input placeholder="如：计算机视觉、后端开发" />
      </Form.Item>
      <Form.Item name="city" label="城市">
        <Input />
      </Form.Item>
      <Form.Item name="officialUrl" label="官方公告链接" rules={[optionalUrlRule('官方公告链接')]}>
        <Input placeholder="https://" />
      </Form.Item>
      <Form.Item name="applyUrl" label="投递链接" rules={[optionalUrlRule('投递链接')]}>
        <Input placeholder="https://" />
      </Form.Item>
      {isCreate ? (
        <>
          <Divider titlePlacement="start" plain>
            首个时间节点（可选）
          </Divider>
          <Form.Item
            name="milestoneType"
            label="时间节点类型"
            extra="留空则不创建节点；只填时间未选类型时按「报名截止」记录。更多节点可在详情页继续添加"
          >
            <Select allowClear placeholder="不添加时间节点" options={MILESTONE_TYPE_OPTIONS} />
          </Form.Item>
          {milestoneType === 'custom' ? (
            <Form.Item
              name="milestoneCustomLabel"
              label="自定义类型名称"
              rules={requiredNameRule('自定义类型名称')}
            >
              <Input maxLength={100} />
            </Form.Item>
          ) : null}
          <Form.Item
            name="milestoneDueAt"
            label="节点截止时间"
            extra="可留空，将显示为「待确认」"
            rules={[dueAtFormRule]}
          >
            <DateTimeField />
          </Form.Item>
          <Divider titlePlacement="start" plain>
            其他信息
          </Divider>
        </>
      ) : null}
      <Form.Item name="status" label="状态" rules={[{ required: true, message: '请选择状态' }]}>
        <Select options={OPPORTUNITY_STATUS_OPTIONS} />
      </Form.Item>
      <Form.Item name="priority" label="优先级" rules={[{ required: true, message: '请选择优先级' }]}>
        <Select options={PRIORITY_OPTIONS} />
      </Form.Item>
      <Form.Item
        name="tags"
        label="标签"
        extra={`每个不超过 ${TAG_MAX} 字，最多 ${TAG_LIMIT} 个`}
      >
        <Select mode="tags" tokenSeparators={[',']} placeholder="输入后回车" />
      </Form.Item>
      <Form.Item name="description" label="描述" rules={[noteRule('描述')]}>
        <Input.TextArea rows={4} maxLength={2000} showCount />
      </Form.Item>
      <Form.Item name="note" label="备注" rules={[noteRule()]}>
        <Input.TextArea rows={3} maxLength={2000} showCount />
      </Form.Item>
      <Form.Item>
        <Button type="primary" htmlType="submit" loading={submitting}>
          {submitText}
        </Button>
      </Form.Item>
    </Form>
  )
}
