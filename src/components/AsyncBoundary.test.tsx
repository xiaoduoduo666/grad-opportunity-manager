import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { AsyncBoundary } from './AsyncBoundary'

/** BR-10：列表必须能表达 loading / 空 / 错误三种状态 */
describe('AsyncBoundary 三态（BR-10）', () => {
  it('loading 时显示骨架屏，不显示内容', () => {
    const { container } = render(
      <AsyncBoundary loading empty={false} emptyTitle="没有数据">
        <div>内容</div>
      </AsyncBoundary>,
    )
    expect(container.querySelector('.ant-skeleton')).not.toBeNull()
    expect(screen.queryByText('内容')).not.toBeInTheDocument()
  })

  it('空数据时显示空状态标题、说明与操作', () => {
    render(
      <AsyncBoundary
        loading={false}
        empty
        emptyTitle="还没有机会"
        emptyDescription="先添加一个想投的学校或岗位"
        emptyAction={<button type="button">创建第一个机会</button>}
      >
        <div>内容</div>
      </AsyncBoundary>,
    )
    expect(screen.getByText('还没有机会')).toBeInTheDocument()
    expect(screen.getByText('先添加一个想投的学校或岗位')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '创建第一个机会' })).toBeInTheDocument()
    expect(screen.queryByText('内容')).not.toBeInTheDocument()
  })

  it('出错时显示错误信息并可重试', async () => {
    const user = userEvent.setup()
    const onRetry = vi.fn()
    render(
      <AsyncBoundary
        loading={false}
        error={new Error('读取 IndexedDB 失败')}
        empty={false}
        emptyTitle="没有数据"
        onRetry={onRetry}
      >
        <div>内容</div>
      </AsyncBoundary>,
    )
    expect(screen.getByText('加载失败')).toBeInTheDocument()
    expect(screen.getByText('读取 IndexedDB 失败')).toBeInTheDocument()
    expect(screen.queryByText('内容')).not.toBeInTheDocument()

    // antd 会在两个汉字之间插入空格
    await user.click(screen.getByRole('button', { name: /重\s*试/ }))
    expect(onRetry).toHaveBeenCalledTimes(1)
  })

  it('三态都不满足时渲染子内容', () => {
    render(
      <AsyncBoundary loading={false} empty={false} emptyTitle="没有数据">
        <div>内容</div>
      </AsyncBoundary>,
    )
    expect(screen.getByText('内容')).toBeInTheDocument()
  })
})
