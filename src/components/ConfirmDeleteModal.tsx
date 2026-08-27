import { Modal } from 'antd'
import type { ReactNode } from 'react'

export function ConfirmDeleteModal({
  open,
  title = '确认删除？',
  description,
  okText = '删除',
  loading,
  onOk,
  onCancel,
}: {
  open: boolean
  title?: string
  description: ReactNode
  okText?: string
  loading?: boolean
  onOk: () => void
  onCancel: () => void
}) {
  return (
    <Modal
      open={open}
      title={title}
      okText={okText}
      okButtonProps={{ danger: true, loading }}
      cancelText="取消"
      onOk={onOk}
      onCancel={onCancel}
      destroyOnHidden
    >
      {description}
    </Modal>
  )
}
