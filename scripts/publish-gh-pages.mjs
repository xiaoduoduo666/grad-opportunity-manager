// 把 dist/ 的内容发布到 gh-pages 分支（GitHub Pages 的部署源）。
// 直接用 git 底层命令写一棵 tree 并提交，不切换分支、不动当前工作区。
import { execFileSync } from 'node:child_process'
import { existsSync, rmSync } from 'node:fs'

const BRANCH = 'gh-pages'
const INDEX = '.git/gh-pages-index'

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
  parent = git(['rev-parse', '--verify', `refs/heads/${BRANCH}`])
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
