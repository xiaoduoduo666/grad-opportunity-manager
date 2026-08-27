# 技术设计（TECHNICAL_DESIGN）

## 1. 技术栈

| 层 | 选型 | 理由 |
|---|---|---|
| 构建 | Vite 5 + React 18 + TypeScript | 启动快、生态成熟 |
| UI | Ant Design 5（`zh_CN` locale） | 中文场景开箱可用：Form 校验、DatePicker（含时间）、Calendar、Table、Tag |
| 路由 | React Router 6 | 列表/详情/日历多视图 |
| 状态 | Zustand | 轻量，够用；不引入 Redux |
| 存储 | IndexedDB via Dexie 4 | 关联结构 + 多维筛选 + 索引，不受 5MB 限制 |
| 时间 | Day.js + `utc` / `timezone` 插件 | 与 AntD 默认时间库一致，处理 Asia/Shanghai |
| 校验 | AntD Form rules（+ 可选 zod 用于导入校验） | 表单校验就近声明 |
| 测试 | Vitest + React Testing Library | 覆盖时间计算与仓储层 |
| 规范 | ESLint + Prettier | — |

### 目录结构
```
src/
  main.tsx
  App.tsx
  routes.tsx
  domain/                 # 纯领域层：类型、枚举、规则、时间计算（无 UI、无存储依赖）
    types.ts
    enums.ts
    time.ts               # Asia/Shanghai 时间工具、到期分桶
    rules.ts              # 待办可见性、过期判定
  data/                   # 仓储层（唯一接触存储的地方）
    db.ts                 # Dexie schema + 版本迁移
    repositories/
      opportunityRepo.ts
      milestoneRepo.ts
      taskRepo.ts
      backupRepo.ts       # 导出/导入 JSON
    index.ts              # 对外只暴露接口，便于将来替换为 HTTP 实现
  store/
    useOpportunityStore.ts
    useFilterStore.ts
    useUiStore.ts
  features/
    dashboard/
    opportunities/        # 列表、详情、表单
    milestones/
    tasks/
    calendar/
    settings/
  components/             # AsyncBoundary、EmptyState、ErrorState、ConfirmDelete、DeadlineTag...
  styles/
```

---

## 2. 数据模型

所有时间字段统一以 **UTC ISO 8601 字符串**存储（如 `2026-09-15T15:59:00.000Z`），展示与计算时转换为 `Asia/Shanghai`。这样时区规则集中在一处，且未来换设备/换时区不会漂移。

### 2.1 Opportunity（机会）
```ts
interface Opportunity {
  id: string;                 // uuid
  name: string;               // 名称（必填）
  category: OpportunityCategory;   // 升学 | 就业 | 实习 | 其他
  organization?: string;      // 组织名称
  unit?: string;              // 院系 / 部门 / 岗位
  direction?: string;         // 方向
  city?: string;              // 城市
  officialUrl?: string;       // 官方公告链接（独立字段）
  applyUrl?: string;          // 投递链接（独立字段）
  description?: string;
  tags: string[];
  status: OpportunityStatus;
  priority: Priority;
  note?: string;
  archived: boolean;          // 归档标记，与 status 分离
  archivedAt?: string | null;
  createdAt: string;
  updatedAt: string;
}
```
> `archived` 用独立布尔字段而非塞进 `status`：归档是「收纳动作」，与「录取/放弃」等业务状态语义不同，可组合出现。

### 2.2 Milestone（时间节点）
```ts
interface Milestone {
  id: string;
  opportunityId: string;      // 外键，索引
  type: MilestoneType;        // 报名截止 | 材料提交 | 测评 | 笔试 | 面试 | 复试 | 结果公布 | Offer截止确认 | 自定义
  customTypeLabel?: string;   // type === 'custom' 时必填
  title?: string;             // 可选补充说明，如「第二轮技术面」
  dueAt: string | null;       // null ⇒ 待确认，不猜日期
  status: MilestoneStatus;
  note?: string;
  createdAt: string;
  updatedAt: string;
}
```

### 2.3 Task（任务）
```ts
interface Task {
  id: string;
  opportunityId: string;      // 索引
  milestoneId?: string | null;// 可选：任务挂在某个节点下
  name: string;               // 必填
  dueAt: string | null;       // null ⇒ 待确认
  priority: Priority;
  status: TaskStatus;
  note?: string;
  completedAt?: string | null;
  createdAt: string;
  updatedAt: string;
}
```

### 2.4 枚举
```ts
type OpportunityCategory = 'postgrad' | 'job' | 'internship' | 'other';
// 升学 | 就业 | 实习 | 其他

type OpportunityStatus =
  | 'watching'    // 关注中
  | 'preparing'   // 准备中
  | 'applied'     // 已投递
  | 'inProgress'  // 进行中
  | 'offered'     // 已录取
  | 'abandoned'   // 已放弃
  | 'rejected';   // 未通过

type MilestoneType =
  | 'applyDeadline' | 'materialSubmit' | 'assessment' | 'writtenExam'
  | 'interview' | 'reexam' | 'resultAnnounce' | 'offerConfirmDeadline' | 'custom';

type MilestoneStatus = 'tbd' | 'pending' | 'inProgress' | 'done' | 'missed' | 'na';
// 待确认 | 待处理 | 进行中 | 已完成 | 已错过 | 不适用

type TaskStatus = 'pending' | 'inProgress' | 'done' | 'abandoned';

type Priority = 'high' | 'medium' | 'low';
```

### 2.5 Dexie schema
```ts
db.version(1).stores({
  opportunities: 'id, name, category, status, priority, direction, city, archived, updatedAt',
  milestones:    'id, opportunityId, type, status, dueAt, [status+dueAt]',
  tasks:         'id, opportunityId, milestoneId, status, priority, dueAt, [status+dueAt]',
  meta:          'key',   // schemaVersion、timezone 等
});
```
`meta` 表存 `{ key: 'schemaVersion', value: 1 }` 与 `{ key: 'timezone', value: 'Asia/Shanghai' }`，为后续迁移留钩子。

### 2.6 仓储层接口（预留后端）
```ts
interface Repository<T> {
  list(query?: Query): Promise<T[]>;
  get(id: string): Promise<T | undefined>;
  create(input: Omit<T, 'id' | 'createdAt' | 'updatedAt'>): Promise<T>;
  update(id: string, patch: Partial<T>): Promise<T>;
  remove(id: string): Promise<void>;
}
```
UI/Store **禁止**直接 import `db.ts`；一切经由 `data/index.ts` 暴露的接口。将来换成 HTTP 只替换实现。

---

## 3. 时间与时区设计（核心）

```ts
export const APP_TZ = 'Asia/Shanghai';

// 存：本地选择的时间 → UTC ISO
toStorage(local: Dayjs): string   // dayjs.tz(v, APP_TZ).utc().toISOString()
// 取：UTC ISO → Asia/Shanghai 的 Dayjs
fromStorage(iso: string): Dayjs   // dayjs.utc(iso).tz(APP_TZ)
// 展示：'YYYY-MM-DD HH:mm'
```

### 「今天」的定义
「今日」= Asia/Shanghai 时区下的自然日 `[00:00, 24:00)`，**不使用设备本地时区**。用户在海外时同样按国内日期分组。

### 到期分桶算法
以 `now`（Asia/Shanghai）为基准，令 `todayStart = now.startOf('day')`：

分桶为**互斥**（mutually exclusive）：每个事项只出现在一个分桶中。

| 分桶 | 条件（d = dueAt 转 Asia/Shanghai） |
|---|---|
| 已过期但未完成 | `d < now` 且未完成 |
| 今日到期 | `now <= d < todayStart+1d` |
| 未来 3 天到期 | `todayStart+1d <= d < todayStart+4d`（即第 1–3 天） |
| 未来 7 天到期 | `todayStart+4d <= d < todayStart+8d`（即第 4–7 天） |
| 待确认 | `dueAt === null` |

- 「未来 7 天到期」**不包含**已在「未来 3 天」中的事项，UI 文案标注为「未来 4–7 天」以消除歧义。
- `dueAt === null` 的事项进入独立的「待确认」区，不进任何时间分桶。
- 超过 7 天的事项不在 Dashboard 分桶中，通过列表/日历查看。

`bucketByDue` 返回 `{ overdue, today, next3Days, next7Days, tbd, later }`，函数保证互斥且无遗漏（单测断言总数守恒）。

### 待办可见性（BR-6）
```ts
isActionable(item) =
  item.dueAt !== null
  && !isTerminalStatus(item.status)     // done/abandoned/missed/na 排除
  && !parentOpportunity.archived        // 归档机会的事项不进待办
```

### 「过期」与机会状态解耦（BR-7）
- 节点 `dueAt < now` 且 `status ∈ {tbd, pending, inProgress}` → **展示层**打「已过期」标签。
- 不写库、不自动改 `status`、**不改机会 status**。
- `missed`（已错过）只能由用户手动设置。

---

## 4. 提醒机制（站内）
- 无 Service Worker、无系统通知。
- 打开应用时计算 `todayCount` / `overdueCount`，在侧边栏「首页」项显示角标，过期项用 error 色。
- 应用内每 60s 用 `setInterval` 重算一次「now」，跨越午夜时分组自动刷新（避免开着页面过夜后分组错误）。
- 提醒规则为**派生数据**，不落库。

---

## 5. 列表三态与错误处理
统一 `<AsyncBoundary status={loading|empty|error|ready}>` 包装所有列表：
- loading：AntD Skeleton
- empty：EmptyState（含「创建第一个机会」CTA）
- error：ErrorState（含重试按钮 + 错误摘要）

Dexie 操作统一包 try/catch，失败经 `message.error` 提示并向上抛给边界组件。

---

## 6. 表单校验规则
| 字段 | 规则 |
|---|---|
| 机会名称 | 必填，1–100 字 |
| 类型/状态/优先级 | 必填，枚举内 |
| 官方公告链接 / 投递链接 | 选填；填写时需为合法 http(s) URL |
| 标签 | 单个 ≤ 20 字，去重，≤ 10 个 |
| 节点类型 | 必填；`custom` 时 `customTypeLabel` 必填 |
| 节点/任务截止时间 | 选填；**填写时必须同时含日期与时间**（`showTime`，`format='YYYY-MM-DD HH:mm'`，禁用只选日期） |
| 任务名称 | 必填，1–100 字 |
| 备注/描述 | ≤ 2000 字 |

DatePicker 统一配置：`showTime={{ format: 'HH:mm' }}`、`format="YYYY-MM-DD HH:mm"`、`needConfirm`，未选时间不允许提交。

---

## 7. 删除与归档
- 删除机会：Modal 二次确认，文案列出将级联删除的节点数与任务数；执行时用 Dexie 事务级联删除。
- 删除节点/任务：同样二次确认。
- 归档机会：设 `archived = true`，数据保留，默认从列表与待办中隐藏，可通过筛选「已归档」查看并恢复。

---

## 8. 页面结构

### 路由
| 路径 | 页面 |
|---|---|
| `/` | 首页 Dashboard |
| `/opportunities` | 机会列表 |
| `/opportunities/new` | 新建机会 |
| `/opportunities/:id` | 机会详情 |
| `/opportunities/:id/edit` | 编辑机会 |
| `/calendar` | 日历视图 |
| `/settings` | 设置（时区说明、数据导出/导入、清空数据） |

### 布局
AntD `Layout`：左侧 Sider 导航（桌面）→ 移动端折叠为 Drawer + 底部导航；顶部显示当前时区标识「时区：Asia/Shanghai」。

### 首页 Dashboard
- 顶部统计卡：进行中机会数 / 今日到期 / 本周到期 / 已过期未完成
- 分组区块（每块为列表，含三态）：
  1. 已过期但未完成（醒目）
  2. 今日到期
  3. 未来 3 天到期（第 1–3 天）
  4. 未来 7 天到期（第 4–7 天，与上一组互斥）
  5. 今日待办任务
  6. 待确认（无截止时间）
- 每行展示：机会名 · 节点/任务标题 · 类型标签 · 截止时间 · 优先级 · 快捷「标记完成」。

### 机会列表
- 筛选栏：类型、状态、优先级、方向、城市、标签、截止时间范围、关键词、是否含归档
- 排序：最近截止 / 更新时间 / 优先级
- 桌面 Table（可选卡片视图），移动端卡片列表
- 行内：查看 / 编辑 / 归档 / 删除

### 机会详情
- 头部：名称、组织、岗位/院系、城市、方向、状态、优先级、标签、两个链接按钮（官方公告 / 投递入口）
- Tab 1 时间节点：时间轴 + 表格，支持增删改、状态切换，过期标签
- Tab 2 任务：列表，支持增删改、勾选完成
- Tab 3 描述与备注

### 日历视图
- AntD `Calendar` 月视图，`dateCellRender` 渲染当日节点与任务徽标（按类型着色）
- 点击日期 → 右侧 Drawer 列出该日全部事项
- 顶部复用筛选条件
- 移动端：`fullscreen={false}` 紧凑模式 + 下方列表

---

## 9. 关键技术决策记录（ADR）
1. **时间存 UTC，展示按 Asia/Shanghai** —— 避免设备时区差异导致分组漂移。
2. **`archived` 独立于 `status`** —— 归档是收纳，不是业务结局。
3. **过期只在展示层计算，不落库** —— 保证 BR-7，避免定时任务与数据不一致。
4. **3 天 / 7 天分组采用互斥语义**（已确认）—— 每项只出现一次；7 天块文案为「未来 4–7 天」。
5. **仓储层抽象** —— UI 不直连 Dexie，为将来后端留出替换点。
6. **JSON 导出/导入纳入 V1** —— 浏览器本地存储可能被清除，这是唯一的数据保险。
