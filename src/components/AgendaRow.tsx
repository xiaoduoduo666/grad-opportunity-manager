import { Button, Space, Tag } from 'antd'
import { Link } from 'react-router'
import type { AgendaItem } from '@/domain/types'
import type { Dayjs } from '@/domain/time'
import { DeadlineTag, PriorityTag } from './tags'

export function AgendaRow({
  item,
  now,
  onComplete,
  completing,
}: {
  item: AgendaItem
  now?: Dayjs
  onComplete?: (item: AgendaItem) => void
  completing?: boolean
}) {
  return (
    <div className={`agenda-row${item.overdue ? ' is-overdue' : ''}`}>
      <div className="agenda-row-main">
        <Link to={`/opportunities/${item.opportunityId}`} className="agenda-opp">
          {item.opportunityName}
        </Link>
        <div className="agenda-title">{item.title}</div>
        <Space size={[4, 4]} wrap>
          <Tag color={item.typeColor}>{item.typeLabel}</Tag>
          <Tag color={item.statusColor}>{item.statusLabel}</Tag>
          <PriorityTag value={item.priority} />
          <DeadlineTag dueAt={item.dueAt} overdue={item.overdue} now={now} />
        </Space>
      </div>
      {onComplete ? (
        <Button size="small" onClick={() => onComplete(item)} loading={completing}>
          标记完成
        </Button>
      ) : null}
    </div>
  )
}
