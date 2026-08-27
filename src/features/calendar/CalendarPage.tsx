import { useMemo, useState } from 'react'
import { Badge, Calendar, Drawer, Grid, Tag } from 'antd'
import type { Dayjs } from 'dayjs'
import { useLiveMilestones, useLiveOpportunities, useLiveTasks } from '@/data'
import { filterOpportunities } from '@/domain/filters'
import { milestoneToAgendaItem, taskToAgendaItem } from '@/domain/rules'
import { dayKey, dayKeyFromLocal, fromStorage, nowInTz } from '@/domain/time'
import type { AgendaItem } from '@/domain/types'
import { useFilterStore } from '@/store/useFilterStore'
import { useUiStore } from '@/store/useUiStore'
import { AgendaRow } from '@/components/AgendaRow'
import { AsyncBoundary } from '@/components/AsyncBoundary'
import { PageHeader } from '@/components/AppLayout'
import { OpportunityFilterBar } from '@/features/opportunities/OpportunityFilterBar'

export function CalendarPage() {
  const screens = Grid.useBreakpoint()
  const isMobile = !screens.md
  const filters = useFilterStore()
  const now = fromStorage(useUiStore((s) => s.nowIso))
  const opportunities = useLiveOpportunities()
  const milestones = useLiveMilestones()
  const tasks = useLiveTasks()
  const [selectedKey, setSelectedKey] = useState(() => nowInTz().format('YYYY-MM-DD'))
  const [drawerOpen, setDrawerOpen] = useState(false)

  const loading = opportunities === undefined || milestones === undefined || tasks === undefined
  const matched = useMemo(() => {
    if (!opportunities || !milestones || !tasks) return []
    return filterOpportunities(opportunities, filters, milestones, tasks)
  }, [opportunities, milestones, tasks, filters])

  const items = useMemo(() => {
    if (!milestones || !tasks) return []
    const oppById = new Map(matched.map((o) => [o.id, o]))
    const result: AgendaItem[] = []
    for (const milestone of milestones) {
      const opp = oppById.get(milestone.opportunityId)
      if (!opp || !milestone.dueAt) continue
      result.push(milestoneToAgendaItem(milestone, opp, now))
    }
    for (const task of tasks) {
      const opp = oppById.get(task.opportunityId)
      if (!opp || !task.dueAt) continue
      result.push(taskToAgendaItem(task, opp, now))
    }
    return result
  }, [matched, milestones, tasks, now])

  const byDay = useMemo(() => {
    const map = new Map<string, AgendaItem[]>()
    for (const item of items) {
      if (!item.dueAt) continue
      const key = dayKey(item.dueAt)
      const list = map.get(key) ?? []
      list.push(item)
      map.set(key, list)
    }
    return map
  }, [items])

  const shanghaiToday = now.format('YYYY-MM-DD')
  const selectedItems = byDay.get(selectedKey) ?? []

  function onSelect(date: Dayjs) {
    setSelectedKey(dayKeyFromLocal(date))
    if (!isMobile) setDrawerOpen(true)
  }

  const dayList = (
    <div>
      <div className="cal-day-title">{selectedKey}</div>
      {selectedItems.length === 0 ? (
        <div className="muted">这一天没有事项</div>
      ) : (
        selectedItems.map((item) => <AgendaRow key={`${item.kind}-${item.id}`} item={item} now={now} />)
      )}
    </div>
  )

  return (
    <div>
      <PageHeader title="日历" />
      <OpportunityFilterBar opportunities={opportunities ?? []} />
      <AsyncBoundary loading={loading} empty={false} emptyTitle="">
        <Calendar
          fullscreen={!isMobile}
          onSelect={onSelect}
          cellRender={(current, info) => {
            if (info.type !== 'date') return info.originNode
            const key = dayKeyFromLocal(current)
            const dayItems = byDay.get(key) ?? []
            const overdue = dayItems.some((item) => item.overdue)
            return (
              <div className={`cal-cell${key === shanghaiToday ? ' is-today' : ''}`}>
                {info.originNode}
                <div className="cal-badges">
                  {dayItems.slice(0, 3).map((item) => (
                    <Tag key={`${item.kind}-${item.id}`} color={item.overdue ? 'error' : item.typeColor}>
                      {item.typeLabel}
                    </Tag>
                  ))}
                  {dayItems.length > 3 ? <span className="muted">+{dayItems.length - 3}</span> : null}
                  {overdue && dayItems.length === 0 ? <Badge status="error" /> : null}
                </div>
              </div>
            )
          }}
        />
        {isMobile ? <div className="cal-mobile-list">{dayList}</div> : null}
        <Drawer title={`${selectedKey} 的事项`} open={drawerOpen && !isMobile} onClose={() => setDrawerOpen(false)} width={420}>
          {dayList}
        </Drawer>
      </AsyncBoundary>
    </div>
  )
}
