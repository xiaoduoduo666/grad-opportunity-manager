import 'fake-indexeddb/auto'
import '@testing-library/jest-dom/vitest'
import { configure } from '@testing-library/react'

// findBy* 默认只等 1s；antd 断点 effect + IndexedDB 异步读在整套测试同时跑时会更慢
configure({ asyncUtilTimeout: 5000 })

/**
 * jsdom 没有 matchMedia。antd 的 Grid.useBreakpoint 依赖它判断断点，
 * 这里按 window.innerWidth（jsdom 默认 1024）解析 min-width / max-width，
 * 让测试默认跑在桌面断点（md/lg 命中），与真实浏览器行为一致。
 */
function evaluateQuery(query: string): boolean {
  const width = window.innerWidth
  const min = /min-width:\s*(\d+)px/.exec(query)
  const max = /max-width:\s*(\d+)px/.exec(query)
  if (min && width < Number(min[1])) return false
  if (max && width > Number(max[1])) return false
  return Boolean(min || max)
}

Object.defineProperty(window, 'matchMedia', {
  writable: true,
  value: (query: string) => ({
    matches: evaluateQuery(query),
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => false,
  }),
})

class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}
window.ResizeObserver = ResizeObserverStub
