# 任务说明（#21710 微信小程序 · 重构迁移）

## 背景
这是一个从零构建的 微信小程序 工程任务：在一个售后工单系统里交付「重构迁移」的完整题目包——任务说明、初始 workspace、参考解与独立 verifier。
业务对象是售后工单（报修单）：工单包含编号、标题、负责人、状态（pending 待受理 / in_progress 处理中 / done 已完成）、创建时间、更新时间与事件流。

## 初始 workspace
`workspace/` 是初始状态：功能能跑通基本列表，但缺少参数边界、索引复用与增量更新，verifier 会失败。

## 要求
1. 在 `solution/` 给出完整参考解，满足 小程序运行时纯 JS（CommonJS）+ Node 18 的 `node:test` 与 Page/setData mock；WXSS 仅用 rpx，不引入 npm 依赖。
2. `verifier/` 独立设计用例：覆盖功能、回归与性能/增量预算，不绑定内部变量名。
3. 不完整实现与规避测试（如只改常量、硬编码期望）必须不通过；不同正确实现均应通过。
4. 附来源与授权说明（见 `SOURCES.md`）。

## 验收标准（对应本单 5 条）
1. 一道完整的「微信小程序·重构迁移」题：任务说明、初始 workspace、参考解、verifier 齐全。
2. 环境能独立启动并稳定复现：`bash verifier/verify.sh`（或 `node --test`）在仓库根目录可重复执行。
3. verifier 由工程师独立设计复核，覆盖功能与回归，含正确性与性能/增量检查。
4. 不完整实现与规避测试不通过；不同正确实现均通过。
5. 附来源与授权说明（`SOURCES.md`）。

## 公开模块接口契约（异构正确实现必须遵守的外部契约；内部辅助函数与私有命名不作要求）

### 1. `miniprogram/utils/perf.js`（ES Module）
- 必须命名导出：
  - `diffRows(prevRows, nextItems)` → 返回 `{ patch: { rows: [...] }, changed: <整数> }`：
    - 输出 `rows` 顺序与 `nextItems` 顺序一致；每个视图行至少包含 `{ id, code, title, owner, badge: item.statusLabel, eventText: item.eventCount + " 条动态" }`（键名与值必须精确匹配该映射）。
    - 按 `item.id` 复用未变化行的旧对象引用（视图字段完全未变的行必须与 `prevRows` 中对应行严格 `===`）；新增或视图字段有变化的行计入 `changed`。
    - 不得原地修改或篡改传入的 `prevRows` / `nextItems`（入参可能被深冻结）。
  - `rowKey(item)` → 返回字符串 `"rows[" + item.id + "]"`。
  - `shouldLoadMore(list, pageSize)` → 返回布尔值 `list.length > 0 && list.length < pageSize`。
- `buildView` 等其他辅助函数可自由设计导出与否（verifier 仅通过公开主入口行为与行字段断言，不绑定内部辅助函数名）。

### 2. `miniprogram/utils/tickets.cjs`（CommonJS）
- 公开常量：`STATUSES = ['pending','in_progress','done']`、`STATUS_LABELS = { pending: '待受理', in_progress: '处理中', done: '已完成' }`、`DEFAULT_PAGE_SIZE = 20`、`MAX_PAGE_SIZE = 50`。
- 导出函数：
  - `makeSeed(n, ...)`：生成 n 条工单种子（含 `id/code/title/owner/status/updatedAt/createdAt/events[]`）。
  - `createStore(tickets)`：建立查询索引，预聚合每张工单的 `eventCount`（等于 `events.length`）与 `lastActionAt`（等于 `events` 中最大 `at` 时间戳，空 `events` 时取 `createdAt`）。返回的内部 store 结构不限（黑盒使用），但后续查询不得再重扫原始工单的 `events` 数组。
  - `listTickets(store, query = {})` → 返回 `{ total, page, pageSize, items }`：
    - 排序：按 `updatedAt` 降序、相同 `updatedAt` 按 `id` 升序。
    - 过滤：`query.status` 非空时只保留该状态工单；`query.q` 非空时在工单 `code/title/owner` 做不区分大小写子串匹配。
    - 分页：默认 `page=1`、`pageSize=DEFAULT_PAGE_SIZE(20)`；`page` 或 `pageSize` 非正整数（含 0、负数、小数、NaN）必须抛错；`pageSize` 超过 `MAX_PAGE_SIZE(50)` 时截断为 50 且 `items.length` 不超过 50；`query.status` 不在合法状态集合内必须抛错。
    - `items` 元素包含 `{ id, code, title, owner, status, statusLabel, updatedAt, lastActionAt, eventCount }`，`total` 为过滤后总条数（分页前）。
  - `stats(store)` → 返回 `{ total: <工单总数>, byStatus: { pending, in_progress, done } }`。

### 3. 页面与样式契约
- `miniprogram/pages/list/list.js`：列表更新须真实调用 `perf.js` 导出的 `diffRows(...)` 函数计算视图（剥离 JS 注释后存在 `diffRows(...)` 调用）。
- `list.wxml`：真实元素标签属性包含 `wx:for="{{rows}}"` 与 `wx:key="id"`（注释内文本不计入）。
- `list.wxss`：仅使用 `rpx`，不得出现数字 `px` 单位（剥离 CSS 注释后检查）。

## 评测纪律（与 verifier 机器规则一致）
- 评分器在加载被测模块前预绑定 `node:assert/strict` 原始断言方法并做完整性自检：禁止去活化或 monkeypatch 断言函数。
- 被测目录（含 `miniprogram` 根及内部文件）禁止使用符号链接指向外部目录或参考解。
- 路径解析支持任意相对/绝对变体目录（通过 `VERIFY_VARIANT` 指定）。

