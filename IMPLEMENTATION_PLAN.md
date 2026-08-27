# 实施计划（IMPLEMENTATION_PLAN）

预计 6 个阶段。每阶段结束都应可运行、可验证。

---

## 阶段 0：项目脚手架
- [x] 0.1 `npm create vite@latest . -- --template react-ts`
- [x] 0.2 安装依赖：`antd`、`react-router-dom`、`zustand`、`dexie`、`dexie-react-hooks`、`dayjs`、`uuid`
- [x] 0.3 开发依赖：`eslint`、`prettier`、`vitest`、`@testing-library/react`、`jsdom`
- [x] 0.4 配置 AntD `ConfigProvider` + `zh_CN` locale + dayjs 中文
- [x] 0.5 配置 dayjs `utc` / `timezone` 插件，导出 `APP_TZ`
- [x] 0.6 建立目录骨架（domain / data / store / features / components）
- [x] 0.7 验证：`npm run dev` 可启动，`npm run build` 通过

**验收**：空白应用可跑，中文 locale 生效。

---

## 阶段 1：领域层与数据层
- [x] 1.1 `domain/enums.ts`：全部枚举 + 中文标签映射（单一来源，UI 只读它）
- [x] 1.2 `domain/types.ts`：Opportunity / Milestone / Task 接口
- [x] 1.3 `domain/time.ts`：`toStorage` / `fromStorage` / `formatDateTime` / `nowInTz` / `bucketByDue`
- [x] 1.4 `domain/rules.ts`：`isActionable` / `isOverdue` / `isTerminalStatus`
- [x] 1.5 `data/db.ts`：Dexie schema v1 + `meta` 表初始化
- [x] 1.6 `data/repositories/*`：三个仓储 + 级联删除事务
- [x] 1.7 `data/index.ts`：对外接口聚合
- [x] 1.8 单元测试：时区转换、分桶算法（含跨午夜、跨月、DST 无关性）、待办可见性

**验收**：`npm run test` 全绿；时间分桶与可见性规则有测试覆盖。

---

## 阶段 2：机会 CRUD
- [x] 2.1 布局骨架：Sider 导航 + 移动端 Drawer + 顶部时区标识
- [x] 2.2 公共组件：`AsyncBoundary`、`EmptyState`、`ErrorState`、`ConfirmDeleteModal`、`DeadlineTag`、`PriorityTag`、`StatusTag`
- [x] 2.3 机会列表页：Table（桌面）/ 卡片（移动），三态处理
- [x] 2.4 机会表单页（新建/编辑复用）：全字段 + 校验（含两个 URL 独立字段）
- [x] 2.5 机会详情页头部区
- [x] 2.6 删除（二次确认 + 级联提示）、归档 / 取消归档
- [x] 2.7 Zustand store 接入仓储层

**验收**：可完整走通「新建机会 → 列表看到 → 详情查看 → 编辑 → 归档 → 删除」，刷新后数据仍在。

---

## 阶段 3：时间节点与任务
- [x] 3.1 详情页「时间节点」Tab：时间轴 + 表格
- [x] 3.2 节点表单：类型（custom 时要求填标签）、截止时间（日期+时间强校验）、状态、备注
- [x] 3.3 `dueAt === null` 渲染为「待确认」徽标
- [x] 3.4 详情页「任务」Tab：列表 + 勾选完成 + 增删改
- [x] 3.5 任务表单：名称、截止时间、优先级、状态、备注
- [x] 3.6 过期标签仅展示层计算，验证不影响机会状态
- [x] 3.7 节点/任务删除二次确认

**验收**：一个机会下可挂多个节点与任务；无截止时间显示「待确认」；把节点标为过期不改变机会状态。

---

## 阶段 4：首页、筛选与站内提醒
- [x] 4.1 Dashboard 六个分组区块（过期未完成 / 今日 / 未来1–3天 / 未来4–7天 / 今日待办 / 待确认），分组互斥
- [x] 4.2 顶部统计卡
- [x] 4.3 行内「标记完成」快捷操作
- [x] 4.4 筛选 store + 筛选栏（类型/状态/优先级/方向/城市/标签/时间范围/关键词/含归档）
- [x] 4.5 排序（最近截止 / 更新时间 / 优先级）
- [x] 4.6 站内提醒：导航角标 + 过期色 + 60s 定时重算 now（跨午夜自动刷新）

**验收**：首页分组正确；筛选组合生效；页面开着跨过午夜后分组自动更新。

---

## 阶段 5：日历视图 + 设置 + 备份
- [x] 5.1 AntD Calendar 月视图 + `dateCellRender` 徽标（按节点类型着色）
- [x] 5.2 点击日期 → Drawer 列出当日事项
- [x] 5.3 日历复用筛选条件
- [x] 5.4 移动端紧凑日历 + 列表回退
- [x] 5.5 设置页：时区说明、导出 JSON、导入 JSON（带校验与冲突策略）、清空数据（二次确认）

**验收**：日历显示节点与任务；导出后清空再导入，数据完全恢复。

---

## 阶段 6：打磨与验收
- [x] 6.1 移动端断点全页走查（≥ 375px）
- [x] 6.2 中文文案统一、空状态文案友好
- [x] 6.3 无障碍：表单 label、键盘可达、焦点可见
- [x] 6.4 边界数据测试：0 条 / 500 条机会性能
- [x] 6.5 业务规则回归清单逐条验证（见下）
- [x] 6.6 README（使用说明 + 数据备份提示）

---

## 业务规则回归清单
| # | 规则 | 验证方式 |
|---|---|---|
| BR-1 | 一个机会多个节点 | 建 3 个节点均正常显示 |
| BR-2 | 两个链接分别保存 | 分别填写、分别渲染为两个按钮 |
| BR-3 | 截止时间含日期与时间 | 只选日期不给提交 |
| BR-4 | 时区 Asia/Shanghai | 把系统时区改成 UTC，分组结果不变 |
| BR-5 | 无截止时间显示「待确认」 | 不出现任何猜测日期 |
| BR-6 | 完成/放弃/归档不进待办 | 三种状态各验证一次 |
| BR-7 | 过期 ≠ 机会结束 | 节点过期后机会状态字段不变 |
| BR-8 | 删除二次确认 | 机会/节点/任务三处均有 |
| BR-9 | 表单校验 | 必填、URL 格式、长度上限 |
| BR-10 | 列表三态 | 制造 loading / 空 / 错误各一次 |

---

## 关键风险与应对

### 风险 1：数据持久化丢失（最高）
IndexedDB 可被「清除浏览网站数据」、无痕模式、浏览器存储回收清空。招聘季数据丢失代价极高。
**应对**：JSON 导出/导入纳入 V1（阶段 5）；首次使用提示「数据仅存本地，请定期导出备份」；设置页显示上次导出时间，超过 7 天未导出则提示。可选：调用 `navigator.storage.persist()` 申请持久化配额。

### 风险 2：时区与「今天」的定义
若用 `new Date()` 的本地时区，用户在海外或系统时区错误时，「今日到期」会整体偏移一天；`dueAt` 存本地字符串则换设备后漂移。
**应对**：存 UTC ISO、算展示统一走 `Asia/Shanghai`；禁止在业务代码里直接用 `new Date()` 做日期比较（加 ESLint 约束或 code review 检查）；分桶算法必须有单测，并在系统时区设为 UTC 时通过。

### 风险 3：跨午夜的分组失效
用户开着页面过夜，「今日到期」仍是昨天的。
**应对**：60s 定时重算 now；窗口 `focus`/`visibilitychange` 时也重算。

### 风险 4：提醒可靠性预期
站内提醒只在打开应用时生效，用户可能误以为会主动通知而错过截止。
**应对**：首页与设置页明确说明「本工具不会主动推送，请自行定期查看」；不做半成品的浏览器通知以免建立错误信任。

### 风险 5：过期语义被误实现
最容易出的 bug 是「节点过期就自动把机会标为结束/失败」。
**应对**：过期是纯派生的展示态，不落库、不写 status；`missed` 仅手动设置；回归清单 BR-7 强制验证。

### 风险 6：3 天 / 7 天分组语义歧义
**已确认采用互斥语义**：「未来 3 天」= 第 1–3 天，「未来 7 天」= 第 4–7 天。
**应对**：UI 文案写明「未来 4–7 天」；`bucketByDue` 单测断言各桶互斥且总数守恒（overdue + today + next3 + next7 + later + tbd = 总数）。

### 风险 7：状态枚举过多导致录入负担
机会 7 种 + 节点 6 种 + 任务 4 种，应届生在赶截止时不愿逐个维护。
**应对**：状态给合理默认值（机会=关注中，节点=待处理或无时间时=待确认，任务=待处理）；列表提供一键状态切换，不必进表单。

### 风险 8：schema 演进
后续加字段时旧数据需兼容。
**应对**：Dexie 版本化迁移 + `meta.schemaVersion`；新字段一律可选并带默认值；导入时校验版本号。

---

## 验收记录（V1 完成）

命令结果：`npx tsc -b` 无错误；`npm run lint`（oxlint）0 warning；`npm test` 99 passed / 9 files；`npm run build` 通过（antd 单独分包，无 chunk 警告）。

自动化覆盖到的回归项：

| # | 覆盖位置 |
|---|---|
| BR-1 | `src/features/app.test.tsx` 一个机会挂 3 个节点 |
| BR-2 | 同上，详情页两个链接分别断言 href |
| BR-3 | `DateTimeField` 强制 `showTime` + `needConfirm`；`dueAtFormRule` 单测 |
| BR-4 | 测试固定 `TZ=UTC` 运行，`src/domain/time.test.ts` 断言分桶不随设备时区变化 |
| BR-5 | 无 `dueAt` 渲染「待确认」（`app.test.tsx` 详情页断言） |
| BR-6 | 归档机会的事项不进首页待办（`app.test.tsx`）；终态过滤见 `rules.test.ts` |
| BR-7 | 节点过期后机会 `status` 仍为 `watching`（`app.test.tsx`） |
| BR-8 | 机会 / 节点 / 任务三处删除弹窗各一条测试；设置页清空需输入「确认清空」 |
| BR-9 | 名称必填 + 链接格式（`app.test.tsx`）；长度上限见 `validation.test.ts` |
| BR-10 | `src/components/AsyncBoundary.test.tsx` loading / 空 / 错误 / 正常四种渲染 |

其他验收：`src/domain/scale.test.ts` 覆盖 0 条与 500 条机会（1500 条事项）下的分桶、筛选、导出耗时；`src/features/responsive.test.tsx` 覆盖 375px 断点下卡片列表 + 底部导航与桌面表格的切换；`src/features/settings/settings.test.tsx` 覆盖导出记录时间、导入恢复、清空确认。

未做真人浏览器走查：移动端逐页视觉核对、焦点可见样式、真实设备上的手势与滚动仍建议上手确认一次。

## 与原计划的实现差异

- 路由用 `react-router` v8（v7 起 `react-router-dom` 的能力已并入主包），不是 `react-router-dom`。
- Lint 用 oxlint（Vite 模板默认），不是 eslint。
- id 用 `crypto.randomUUID()`，未引入 `uuid` 依赖。
- 日历用 antd 6 的 `cellRender`，`dateCellRender` 已废弃。
- 首页分组区块为 5 个（过期未完成 / 今日 / 未来 1–3 天 / 未来 4–7 天 / 待确认）加一张独立的「今日待办任务」卡片，语义与原计划的 6 个区块一致。
