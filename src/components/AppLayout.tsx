import { useEffect, useMemo, type ReactNode } from 'react'
import { Badge, Drawer, Grid, Layout, Menu, Space, Typography } from 'antd'
import {
  CalendarOutlined,
  HomeOutlined,
  MenuOutlined,
  SettingOutlined,
  UnorderedListOutlined,
} from '@ant-design/icons'
import { Link, Outlet, useLocation, useNavigate } from 'react-router'
import { useLiveMilestones, useLiveOpportunities, useLiveTasks } from '@/data'
import { buildAgenda } from '@/domain/rules'
import { APP_NAME } from '@/domain/copy'
import { fromStorage } from '@/domain/time'
import { useUiStore } from '@/store/useUiStore'

const { Header, Sider, Content } = Layout

const NAV_KEYS = ['/', '/opportunities', '/calendar', '/settings'] as const

export function AppLayout() {
  const location = useLocation()
  const navigate = useNavigate()
  const screens = Grid.useBreakpoint()
  const isMobile = !screens.md
  const siderOpen = useUiStore((s) => s.siderOpen)
  const setSiderOpen = useUiStore((s) => s.setSiderOpen)
  const nowIso = useUiStore((s) => s.nowIso)
  const tick = useUiStore((s) => s.tick)

  const opportunities = useLiveOpportunities()
  const milestones = useLiveMilestones()
  const tasks = useLiveTasks()

  useEffect(() => {
    const id = window.setInterval(tick, 60_000)
    const onFocus = () => tick()
    const onVis = () => {
      if (document.visibilityState === 'visible') tick()
    }
    window.addEventListener('focus', onFocus)
    document.addEventListener('visibilitychange', onVis)
    return () => {
      window.clearInterval(id)
      window.removeEventListener('focus', onFocus)
      document.removeEventListener('visibilitychange', onVis)
    }
  }, [tick])

  const counts = useMemo(() => {
    if (!opportunities || !milestones || !tasks) return { overdue: 0, today: 0 }
    const buckets = buildAgenda(opportunities, milestones, tasks, fromStorage(nowIso))
    return { overdue: buckets.overdue.length, today: buckets.today.length }
  }, [opportunities, milestones, tasks, nowIso])

  const selected = NAV_KEYS.find((key) => (key === '/' ? location.pathname === '/' : location.pathname.startsWith(key))) ?? '/'

  const items = [
    {
      key: '/',
      icon: <HomeOutlined />,
      label: (
        <Badge
          count={counts.overdue || counts.today}
          overflowCount={99}
          color={counts.overdue ? '#ff4d4f' : '#1677ff'}
          size="small"
        >
          <span style={{ paddingRight: 10 }}>首页</span>
        </Badge>
      ),
    },
    { key: '/opportunities', icon: <UnorderedListOutlined />, label: '机会' },
    { key: '/calendar', icon: <CalendarOutlined />, label: '日历' },
    { key: '/settings', icon: <SettingOutlined />, label: '设置' },
  ]

  const menu = (
    <Menu
      mode={isMobile ? 'inline' : 'inline'}
      selectedKeys={[selected]}
      items={items}
      onClick={({ key }) => {
        navigate(key)
        setSiderOpen(false)
      }}
    />
  )

  return (
    <Layout className="app-shell">
      {!isMobile ? (
        <Sider theme="light" width={220} className="app-sider">
          <div className="app-brand">
            <Typography.Title level={5} style={{ margin: 0 }}>
              {APP_NAME}
            </Typography.Title>
          </div>
          {menu}
        </Sider>
      ) : (
        <Drawer
          title={APP_NAME}
          placement="left"
          open={siderOpen}
          onClose={() => setSiderOpen(false)}
          width={260}
        >
          {menu}
        </Drawer>
      )}
      <Layout>
        <Header className="app-header">
          <Space>
            {isMobile ? (
              <MenuOutlined
                role="button"
                aria-label="打开导航"
                tabIndex={0}
                className="app-menu-btn"
                onClick={() => setSiderOpen(true)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') setSiderOpen(true)
                }}
              />
            ) : null}
            <Typography.Text strong className="app-header-title">
              {APP_NAME}
            </Typography.Text>
          </Space>
        </Header>
        <Content className={`app-content${isMobile ? ' has-bottom-nav' : ''}`}>
          <Outlet />
        </Content>
        {isMobile ? (
          <nav className="bottom-nav" aria-label="主导航">
            {items.map((item) => (
              <Link
                key={item.key}
                to={item.key}
                className={`bottom-nav-item${selected === item.key ? ' active' : ''}`}
              >
                {item.icon}
                <span>{item.key === '/' ? '首页' : item.label}</span>
              </Link>
            ))}
          </nav>
        ) : null}
      </Layout>
    </Layout>
  )
}

export function PageHeader({
  title,
  extra,
  children,
}: {
  title: ReactNode
  extra?: ReactNode
  children?: ReactNode
}) {
  return (
    <div className="page-header">
      <div className="page-header-row">
        <Typography.Title level={3} style={{ margin: 0 }}>
          {title}
        </Typography.Title>
        <Space wrap>{extra}</Space>
      </div>
      {children}
    </div>
  )
}
