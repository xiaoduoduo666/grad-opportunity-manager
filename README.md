# 应届生升学与求职机会管理器

一个纯本地、纯手动的机会与截止时间管理工具，用来把 **保研 / 考研 / 校招 / 实习** 的关键节点集中在一处，避免错过投递与考试时间。

- 没有后端、没有账号、没有云同步：所有数据都保存在你当前浏览器的 IndexedDB 中。
- 不抓取网页、不做 AI 推断：所有信息由你手动录入，链接原样保存。
- 不发送邮件、短信或系统推送：提醒只在你打开页面时呈现。
- 时区固定为 **Asia/Shanghai**，所有日期时间按北京时间显示与判断。

## 快速开始

```bash
npm install
npm run dev      # 本地开发，默认 http://localhost:5173
npm run build    # 类型检查 + 生产构建，产物在 dist/
npm run preview  # 预览 dist/ 构建产物
npm test         # 运行测试（固定 TZ=UTC，验证时区换算不依赖机器设置）
npm run lint     # oxlint 静态检查
```

生产构建是纯静态文件，把 `dist/` 用任意静态服务器托管即可（也可以直接 `npm run preview` 长期本地使用）。

## 线上地址与部署

已部署在 GitHub Pages：<https://xiaoduoduo666.github.io/grad-opportunity-manager/>

更新线上版本（构建 + 推送 `gh-pages` 分支）：

```bash
npm run deploy
```

几点须知：

- **数据按「域名 + 浏览器」隔离**。IndexedDB 是按来源存储的，所以本地 `localhost` 里录的数据不会出现在线上，换浏览器或换设备也不会同步。要迁移就在旧的地方「设置 → 导出 JSON」，在新的地方「设置 → 导入」。
- 线上是公开地址，但**没有任何数据上传**：任何人打开看到的都是自己浏览器里的空数据，不存在互相看到内容的问题。也正因如此，清除浏览器数据等于清空记录，请定期导出备份。
- 部署走 `gh-pages` 分支（`scripts/publish-gh-pages.mjs`），构建时用 `DEPLOY_BASE` 注入子路径 base，路由用 `import.meta.env.BASE_URL` 作 `basename`。
- GitHub Pages 没有 SPA 回退，构建时把 `index.html` 复制成 `404.html` 承接深链接。副作用：直接访问 `/opportunities` 这类地址页面能正常打开，但 HTTP 状态码是 404（应用内跳转不受影响）。
- 若想改成 push 后自动部署，把 [docs/deploy-github-actions.yml](docs/deploy-github-actions.yml) 放到 `.github/workflows/` 即可；前提是先执行 `gh auth refresh -s workflow` 给本地 token 补上 workflow 权限。

## 核心概念

| 概念 | 说明 |
| --- | --- |
| 机会 Opportunity | 一所学校、一个岗位或一个项目。含类别、单位、方向、城市、标签、状态、优先级，以及**分开保存**的「官方公告链接」和「投递入口链接」。 |
| 时间节点 Milestone | 挂在机会下的关键时间点：投递截止、材料提交、笔试、面试、复试、结果公布、Offer 确认截止等。一个机会可以有多个节点。 |
| 任务 Task | 你要做的具体动作（改简历、找推荐人、准备笔试），可选择关联到某个时间节点。 |

## 页面说明

- **首页**：按到期紧迫度分组展示待办 —— 已过期但未完成 / 今日到期 / 未来 1–3 天 / 未来 4–7 天 / 待确认，另有「今日待办任务」卡片与统计卡片。分组之间互不重叠。
- **机会列表**：按类别、状态、优先级、关键词、归档筛选；桌面端为表格，移动端为卡片列表。
- **新建机会**：可以在创建时顺手填第一个时间节点（类型 + 截止时间），不必先建机会再进详情页补。留空则不创建节点。
- **机会详情**：查看与编辑机会，管理其下的时间节点与任务；「官方公告」和「投递入口」是两个独立按钮。
- **日历**：按日展示带截止时间的节点与任务，点击某天查看当天全部事项。
- **设置**：导出 / 导入 JSON 备份、查看时区说明、清空全部数据。

## 几条重要约定

- **截止时间必须同时包含日期和时间**。信息尚未公布时请留空，界面会显示「待确认」，系统绝不替你猜日期。
- **「已过期」只是显示状态**，由当前时间推导得出，不会自动修改任何记录。确实错过了，请手动把节点状态改为「已错过」。
- **已完成 / 已放弃 / 已归档 的内容不会出现在待办列表里**；归档是独立开关，不影响原有状态。
- **删除需要二次确认**。删除机会时会连带删除其下所有时间节点与任务，弹窗会先告诉你具体数量。

## 备份（请务必定期做）

数据只存在这台设备的这个浏览器里。清理浏览数据、切换浏览器、使用无痕窗口、重装系统都会让数据消失，**没有任何服务端副本可以恢复**。

- 导出：设置页 →「导出备份」，会下载 `grad-opportunity-backup-YYYY-MM-DD.json`，请存到网盘或其他设备。
- 导入：设置页 → 选择文件，两种模式
  - **替换**：清空现有数据后写入备份内容（用于换设备、恢复数据）。
  - **合并**：保留现有数据，仅追加备份中不存在的记录（用于合并两台设备的录入）。
- 建议在每次集中录入之后、以及关键截止日之前各导出一次。首页会在距上次备份超过 7 天时提醒你。

## 技术栈

Vite + React + TypeScript + Ant Design（zh_CN）+ React Router + Zustand + Dexie(IndexedDB) + Day.js，测试使用 Vitest + Testing Library + fake-indexeddb。

分层约定：`src/domain`（纯逻辑：时区、规则、校验、枚举文案）→ `src/data`（Dexie 与仓储，仅通过 `src/data/index.ts` 对外暴露）→ `src/features`（页面与交互）。界面与状态层不直接引用 `db.ts`，中文枚举文案只在 `src/domain/enums.ts` 维护。

需求、设计与实施计划见 [REQUIREMENTS.md](REQUIREMENTS.md)、[TECHNICAL_DESIGN.md](TECHNICAL_DESIGN.md)、[IMPLEMENTATION_PLAN.md](IMPLEMENTATION_PLAN.md)。
