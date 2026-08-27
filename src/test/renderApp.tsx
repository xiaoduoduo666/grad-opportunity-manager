import type { ReactNode } from 'react'
import { App as AntdApp, ConfigProvider } from 'antd'
import zhCN from 'antd/locale/zh_CN'
import { MemoryRouter } from 'react-router'
import { render } from '@testing-library/react'
import { AppRoutes } from '@/routes'

/** 在内存路由中挂载整个应用，用于路由/页面冒烟测试 */
export function renderApp(initialPath = '/') {
  return render(
    <ConfigProvider locale={zhCN}>
      <AntdApp>
        <MemoryRouter initialEntries={[initialPath]}>
          <AppRoutes />
        </MemoryRouter>
      </AntdApp>
    </ConfigProvider>,
  )
}

/** 只挂载某个组件，但保留 antd + 路由上下文 */
export function renderWithProviders(node: ReactNode, initialPath = '/') {
  return render(
    <ConfigProvider locale={zhCN}>
      <AntdApp>
        <MemoryRouter initialEntries={[initialPath]}>{node}</MemoryRouter>
      </AntdApp>
    </ConfigProvider>,
  )
}
