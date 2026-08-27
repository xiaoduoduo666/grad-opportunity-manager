// GitHub Pages 没有 SPA 回退：直接访问 /opportunities/xxx 这类深链接会命中 404。
// 把 index.html 复制成 404.html，让同一份 SPA 承接所有路径，由 react-router 再解析。
import { copyFileSync, writeFileSync } from 'node:fs'

copyFileSync('dist/index.html', 'dist/404.html')
// 关闭 Jekyll 处理，避免以 _ 开头的静态文件被忽略
writeFileSync('dist/.nojekyll', '')
