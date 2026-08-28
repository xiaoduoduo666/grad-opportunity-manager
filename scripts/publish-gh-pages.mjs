// 把 dist/ 的内容发布到 gh-pages 分支（GitHub Pages 的部署源）。
// 直接用 git 底层命令写一棵 tree 并提交，不切换分支、不动当前工作区。
import { execFileSync } from 'node:child_process'
import { existsSync, rmSync } from 'node:fs'
import { resolve } from 'node:path'

const BRANCH = 'gh-pages'
// 必须用绝对路径：设了 --work-tree 后，相对路径会按工作区根解析
const INDEX = resolve('.git/gh-pages-index')

function git(args, env) {
  return execFileSync('git', args, { encoding: 'utf8', env: { ...process.env, ...env } }).trim()
}

if (!existsSync('dist/index.html')) {
  console.error('dist/index.html 不存在，请先运行 npm run build')
  process.exit(1)
}

// 每次从空索引开始，避免残留上一次的文件列表
rmSync(INDEX, { force: true })
const indexEnv = { GIT_INDEX_FILE: INDEX }
git(['--work-tree=dist', 'add', '-A', '-f', '.'], indexEnv)
const tree = git(['write-tree'], indexEnv)
rmSync(INDEX, { force: true })

let parent = null
try {
  // stderr 收进管道：首次部署时分支不存在，rev-parse 的报错属正常情况
  parent = execFileSync('git', ['rev-parse', '--verify', `refs/heads/${BRANCH}`], {
    encoding: 'utf8',
    stdio: ['pipe', 'pipe', 'pipe'],
  }).trim()
} catch {
  // 首次部署，没有父提交
}

const message = `deploy: ${new Date().toISOString()}`
const commit = parent
  ? git(['commit-tree', tree, '-p', parent, '-m', message])
  : git(['commit-tree', tree, '-m', message])

git(['update-ref', `refs/heads/${BRANCH}`, commit])
execFileSync('git', ['push', 'origin', `${BRANCH}:${BRANCH}`], { stdio: 'inherit' })
console.log(`已发布 ${commit.slice(0, 7)} 到 ${BRANCH}`)
