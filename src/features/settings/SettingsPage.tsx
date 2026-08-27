import { useState } from 'react'
import { Alert, App, Button, Card, Input, Radio, Space, Typography, Upload } from 'antd'
import { backupRepo, META_KEYS, useLiveMeta, type ImportMode } from '@/data'
import { APP_NAME, LOCAL_DATA_NOTICE, NO_PUSH_NOTICE, TZ_DISPLAY } from '@/domain/copy'
import { formatDateTime, nowIso } from '@/domain/time'
import { PageHeader } from '@/components/AppLayout'
import { ConfirmDeleteModal } from '@/components/ConfirmDeleteModal'

function downloadJson(filename: string, payload: unknown) {
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  anchor.click()
  URL.revokeObjectURL(url)
}

/** 读取上传文件的文本：优先 Blob.text()，旧浏览器回退到 FileReader */
async function readFileText(file: File): Promise<string> {
  if (typeof file.text === 'function') return file.text()
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = () => reject(new Error('读取文件失败'))
    reader.onload = () => resolve(String(reader.result ?? ''))
    reader.readAsText(file)
  })
}

export function SettingsPage() {
  const { message } = App.useApp()
  const lastExported = useLiveMeta<string>(META_KEYS.lastExportedAt)
  const [mode, setMode] = useState<ImportMode>('merge')
  const [clearOpen, setClearOpen] = useState(false)
  const [clearText, setClearText] = useState('')
  const [busy, setBusy] = useState(false)

  async function exportData() {
    setBusy(true)
    try {
      const payload = await backupRepo.exportAll()
      const day = formatDateTime(payload.exportedAt)?.slice(0, 10) ?? nowIso().slice(0, 10)
      downloadJson(`grad-opportunity-backup-${day}.json`, payload)
      message.success('已导出备份')
    } catch (error) {
      message.error(error instanceof Error ? error.message : '导出失败')
    } finally {
      setBusy(false)
    }
  }

  async function importFile(file: File) {
    setBusy(true)
    try {
      const text = await readFileText(file)
      const raw: unknown = JSON.parse(text)
      const result = await backupRepo.importAll(raw, mode)
      message.success(
        `导入完成：机会 ${result.opportunities}、节点 ${result.milestones}、任务 ${result.tasks}，跳过 ${result.skipped}`,
      )
      for (const warning of result.warnings) message.warning(warning)
    } catch (error) {
      message.error(error instanceof Error ? error.message : '导入失败，请检查文件')
    } finally {
      setBusy(false)
    }
    return false
  }

  async function confirmClear() {
    if (clearText.trim() !== '确认清空') {
      message.error('请输入「确认清空」')
      return
    }
    setBusy(true)
    try {
      await backupRepo.clearAll()
      message.success('数据已清空')
      setClearOpen(false)
      setClearText('')
    } catch (error) {
      message.error(error instanceof Error ? error.message : '清空失败')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div>
      <PageHeader title="设置" />
      <Alert className="page-alert" type="info" showIcon message={LOCAL_DATA_NOTICE} />
      <Alert className="page-alert" type="warning" showIcon message={NO_PUSH_NOTICE} />

      <Card title="时区" size="small" className="settings-card">
        <p>
          所有截止时间的展示与「今天 / 到期」计算固定使用 <strong>{TZ_DISPLAY}</strong>，不跟随设备时区。
        </p>
        <Typography.Text type="secondary">
          这样即使系统时区被设成 UTC 或你人在海外，「今日到期」仍按国内日期分组。
        </Typography.Text>
      </Card>

      <Card title="数据备份" size="small" className="settings-card">
        <p>
          上次导出：
          {lastExported?.value ? formatDateTime(lastExported.value) : '尚未导出'}
        </p>
        <Space wrap>
          <Button type="primary" loading={busy} onClick={() => void exportData()}>
            导出 JSON
          </Button>
          <Upload accept="application/json" showUploadList={false} beforeUpload={(file) => importFile(file)}>
            <Button loading={busy}>导入 JSON</Button>
          </Upload>
        </Space>
        <div style={{ marginTop: 12 }}>
          <div style={{ marginBottom: 8 }}>导入冲突策略</div>
          <Radio.Group value={mode} onChange={(e) => setMode(e.target.value)}>
            <Radio value="merge">合并（跳过已有 id）</Radio>
            <Radio value="replace">覆盖（先清空再导入）</Radio>
          </Radio.Group>
        </div>
      </Card>

      <Card title="危险操作" size="small" className="settings-card">
        <p>清空本机全部机会、时间节点和任务。备份文件不受影响。</p>
        <Button danger onClick={() => setClearOpen(true)}>
          清空全部数据
        </Button>
      </Card>

      <ConfirmDeleteModal
        open={clearOpen}
        title={`清空 ${APP_NAME} 的全部数据？`}
        okText="确认清空"
        description={
          <div>
            <p>此操作不可恢复。请先导出备份。在下方输入「确认清空」后继续。</p>
            <Input
              aria-label="输入确认清空"
              value={clearText}
              placeholder="确认清空"
              onChange={(e) => setClearText(e.target.value)}
            />
          </div>
        }
        loading={busy}
        onOk={() => void confirmClear()}
        onCancel={() => {
          setClearOpen(false)
          setClearText('')
        }}
      />
    </div>
  )
}
