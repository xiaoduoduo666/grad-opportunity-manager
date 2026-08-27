import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { ensureMeta } from '@/data'
import { APP_NAME } from '@/domain/copy'
import '@/domain/time'
import './styles/app.css'
import App from './App.tsx'

async function boot() {
  await ensureMeta()
  try {
    await navigator.storage?.persist?.()
  } catch {
    // 申请持久化失败不影响使用
  }
  document.title = APP_NAME
  const root = document.getElementById('root')
  if (!root) throw new Error('找不到根节点')
  createRoot(root).render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
}

void boot()
