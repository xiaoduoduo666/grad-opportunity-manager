import { useState } from 'react'
import { App, Card } from 'antd'
import { useNavigate, useParams } from 'react-router'
import { milestoneRepo, opportunityRepo, useLiveOpportunities } from '@/data'
import type { OpportunityInput } from '@/domain/types'
import { AsyncBoundary } from '@/components/AsyncBoundary'
import { PageHeader } from '@/components/AppLayout'
import { OpportunityForm } from './OpportunityForm'
import type { MilestoneDraft } from './formValues'

export function OpportunityFormPage() {
  const { id } = useParams()
  const isEdit = Boolean(id)
  const navigate = useNavigate()
  const { message } = App.useApp()
  const opportunities = useLiveOpportunities()
  const [submitting, setSubmitting] = useState(false)
  const current = isEdit ? opportunities?.find((o) => o.id === id) : undefined

  async function onSubmit(input: OpportunityInput, milestone: MilestoneDraft | null) {
    setSubmitting(true)
    try {
      if (isEdit && id) {
        await opportunityRepo.update(id, input)
        message.success('已保存')
        navigate(`/opportunities/${id}`)
      } else {
        const created = await opportunityRepo.create(input)
        if (milestone) {
          await milestoneRepo.create({ ...milestone, opportunityId: created.id })
        }
        message.success(milestone ? '已创建，并添加了 1 个时间节点' : '已创建')
        navigate(`/opportunities/${created.id}`)
      }
    } catch (error) {
      message.error(error instanceof Error ? error.message : '保存失败')
    } finally {
      setSubmitting(false)
    }
  }

  if (isEdit) {
    return (
      <div>
        <PageHeader title="编辑机会" />
        <Card>
          <AsyncBoundary
            loading={opportunities === undefined}
            empty={!current}
            emptyTitle="没有找到这个机会"
          >
            {current ? (
              <OpportunityForm
                key={current.id}
                initial={current}
                submitting={submitting}
                submitText="保存"
                onSubmit={onSubmit}
              />
            ) : null}
          </AsyncBoundary>
        </Card>
      </div>
    )
  }

  return (
    <div>
      <PageHeader title="新建机会" />
      <Card>
        <OpportunityForm submitting={submitting} submitText="创建" onSubmit={onSubmit} />
      </Card>
    </div>
  )
}
