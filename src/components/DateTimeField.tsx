import { DatePicker } from 'antd'
import dayjs, { type Dayjs } from 'dayjs'
import { DATETIME_FORMAT } from '@/domain/time'

/** 日期+时间一体选择，禁止只选日期（BR-3） */
export function DateTimeField({
  value,
  onChange,
  allowClear = true,
  id,
}: {
  value?: Dayjs | null
  onChange?: (value: Dayjs | null) => void
  allowClear?: boolean
  id?: string
}) {
  return (
    <DatePicker
      id={id}
      value={value}
      onChange={onChange}
      showTime={{ format: 'HH:mm', defaultOpenValue: dayjs('23:59', 'HH:mm') }}
      format={DATETIME_FORMAT}
      needConfirm
      allowClear={allowClear}
      style={{ width: '100%' }}
      placeholder="选择日期和时间"
    />
  )
}
