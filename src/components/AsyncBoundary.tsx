import type { ReactNode } from 'react'
import { Button, Empty, Result, Skeleton } from 'antd'

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string
  description?: string
  action?: ReactNode
}) {
  return (
    <Empty
      image={Empty.PRESENTED_IMAGE_SIMPLE}
      description={
        <span>
          <strong className="empty-title">{title}</strong>
          {description ? <span className="empty-desc">{description}</span> : null}
        </span>
      }
    >
      {action}
    </Empty>
  )
}

export function ErrorState({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  const text = error instanceof Error ? error.message : '读取数据时出错'
  return (
    <Result
      status="error"
      title="加载失败"
      subTitle={text}
      extra={
        onRetry ? (
          <Button type="primary" onClick={onRetry}>
            重试
          </Button>
        ) : null
      }
    />
  )
}

export function AsyncBoundary({
  loading,
  error,
  empty,
  emptyTitle,
  emptyDescription,
  emptyAction,
  onRetry,
  children,
}: {
  loading: boolean
  error?: unknown
  empty: boolean
  emptyTitle: string
  emptyDescription?: string
  emptyAction?: ReactNode
  onRetry?: () => void
  children: ReactNode
}) {
  if (loading) return <Skeleton active paragraph={{ rows: 4 }} />
  if (error) return <ErrorState error={error} onRetry={onRetry} />
  if (empty) return <EmptyState title={emptyTitle} description={emptyDescription} action={emptyAction} />
  return <>{children}</>
}
