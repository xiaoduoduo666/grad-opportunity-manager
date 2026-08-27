import { useMemo } from 'react'
import { Button, Card, Col, DatePicker, Form, Input, Row, Select, Space } from 'antd'
import { CATEGORY_OPTIONS, OPPORTUNITY_STATUS_OPTIONS, PRIORITY_OPTIONS } from '@/domain/enums'
import { toPickerValue, toStorage } from '@/domain/time'
import { useFilterStore } from '@/store/useFilterStore'
import type { Opportunity } from '@/domain/types'

export function OpportunityFilterBar({ opportunities }: { opportunities: Opportunity[] }) {
  const filters = useFilterStore()
  const directions = useMemo(
    () => [...new Set(opportunities.map((o) => o.direction).filter((v): v is string => Boolean(v)))],
    [opportunities],
  )
  const cities = useMemo(
    () => [...new Set(opportunities.map((o) => o.city).filter((v): v is string => Boolean(v)))],
    [opportunities],
  )
  const tags = useMemo(() => [...new Set(opportunities.flatMap((o) => o.tags))], [opportunities])

  return (
    <Card size="small" className="filter-card">
      <Form layout="vertical">
        <Row gutter={[12, 0]}>
          <Col xs={24} md={8}>
            <Form.Item label="关键词" htmlFor="filter-keyword">
              <Input
                id="filter-keyword"
                allowClear
                placeholder="名称 / 组织 / 方向 / 标签"
                value={filters.keyword}
                onChange={(e) => filters.setFilters({ keyword: e.target.value })}
              />
            </Form.Item>
          </Col>
          <Col xs={12} md={4}>
            <Form.Item label="类型" htmlFor="filter-category">
              <Select
                id="filter-category"
                mode="multiple"
                allowClear
                options={CATEGORY_OPTIONS}
                value={filters.categories}
                onChange={(categories) => filters.setFilters({ categories })}
              />
            </Form.Item>
          </Col>
          <Col xs={12} md={4}>
            <Form.Item label="状态" htmlFor="filter-status">
              <Select
                id="filter-status"
                mode="multiple"
                allowClear
                options={OPPORTUNITY_STATUS_OPTIONS}
                value={filters.statuses}
                onChange={(statuses) => filters.setFilters({ statuses })}
              />
            </Form.Item>
          </Col>
          <Col xs={12} md={4}>
            <Form.Item label="优先级" htmlFor="filter-priority">
              <Select
                id="filter-priority"
                mode="multiple"
                allowClear
                options={PRIORITY_OPTIONS}
                value={filters.priorities}
                onChange={(priorities) => filters.setFilters({ priorities })}
              />
            </Form.Item>
          </Col>
          <Col xs={12} md={4}>
            <Form.Item label="排序" htmlFor="filter-sort">
              <Select
                id="filter-sort"
                value={filters.sort}
                onChange={(sort) => filters.setSort(sort)}
                options={[
                  { value: 'dueSoon', label: '最近截止' },
                  { value: 'updatedAt', label: '更新时间' },
                  { value: 'priority', label: '优先级' },
                ]}
              />
            </Form.Item>
          </Col>
          <Col xs={12} md={4}>
            <Form.Item label="方向" htmlFor="filter-direction">
              <Select
                id="filter-direction"
                allowClear
                showSearch
                value={filters.direction || undefined}
                options={directions.map((d) => ({ value: d, label: d }))}
                onChange={(direction) => filters.setFilters({ direction: direction ?? '' })}
              />
            </Form.Item>
          </Col>
          <Col xs={12} md={4}>
            <Form.Item label="城市" htmlFor="filter-city">
              <Select
                id="filter-city"
                allowClear
                showSearch
                value={filters.city || undefined}
                options={cities.map((c) => ({ value: c, label: c }))}
                onChange={(city) => filters.setFilters({ city: city ?? '' })}
              />
            </Form.Item>
          </Col>
          <Col xs={12} md={8}>
            <Form.Item label="标签" htmlFor="filter-tags">
              <Select
                id="filter-tags"
                mode="multiple"
                allowClear
                options={tags.map((t) => ({ value: t, label: t }))}
                value={filters.tags}
                onChange={(next) => filters.setFilters({ tags: next })}
              />
            </Form.Item>
          </Col>
          <Col xs={24} md={8}>
            <Form.Item label="截止时间范围" htmlFor="filter-due-range">
              <DatePicker.RangePicker
                id="filter-due-range"
                style={{ width: '100%' }}
                allowClear
                value={
                  filters.dueFrom || filters.dueTo
                    ? [toPickerValue(filters.dueFrom), toPickerValue(filters.dueTo)]
                    : null
                }
                onChange={(range) => {
                  const from = range?.[0] ?? null
                  const to = range?.[1] ?? null
                  filters.setFilters({
                    dueFrom: from ? toStorage(from.startOf('day')) : null,
                    dueTo: to ? toStorage(to.endOf('day')) : null,
                  })
                }}
              />
            </Form.Item>
          </Col>
          <Col xs={12} md={4}>
            <Form.Item label="归档" htmlFor="filter-archived">
              <Select
                id="filter-archived"
                value={filters.includeArchived ? 'yes' : 'no'}
                onChange={(v) => filters.setFilters({ includeArchived: v === 'yes' })}
                options={[
                  { value: 'no', label: '不含归档' },
                  { value: 'yes', label: '含归档' },
                ]}
              />
            </Form.Item>
          </Col>
          <Col xs={12} md={4}>
            <Form.Item label=" " colon={false}>
              <Space>
                <Button onClick={() => filters.reset()}>重置</Button>
              </Space>
            </Form.Item>
          </Col>
        </Row>
      </Form>
    </Card>
  )
}
