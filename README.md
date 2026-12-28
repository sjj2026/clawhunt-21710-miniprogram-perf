# #21710 微信小程序 · 重构迁移（任务包）

## 目录
- `TASK.md`：任务说明与验收标准。
- `workspace/`：初始状态（verifier 应失败）。
- `solution/`：参考解（verifier 应全部通过）。
- `verifier/`：独立 verifier（`node --test`，零第三方依赖）。
- `SOURCES.md`：来源与授权说明。

## 运行与验收对应表
| 验收条款 | 证据 | 复跑命令 |
| --- | --- | --- |
| 1 题包齐全 | TASK/workspace/solution/verifier 四件套 | `ls TASK.md workspace solution verifier` |
| 2 环境可独立复现 | Node ≥ 18 自带 `node:test`，无 npm 依赖 | `node --version` |
| 3 verifier 覆盖功能/回归/性能 | `verifier/verify.test.mjs` 5 个用例 | `bash verifier/verify.sh` |
| 4 不完整实现不通过 | workspace 运行 verifier 应失败 | `bash verifier/verify.sh workspace` |
| 5 来源与授权 | `SOURCES.md` | `cat SOURCES.md` |

## 自证结果
- `bash verifier/verify.sh`：solution 全部用例通过。
- `bash verifier/verify.sh workspace`：初始 workspace 用例失败。
小程序运行时纯 JS（CommonJS）+ Node 18 的 `node:test` 与 Page/setData mock；WXSS 仅用 rpx，不引入 npm 依赖。

## 来源
全部业务数据为虚构种子（`makeSeed` 确定性生成），无真实生产数据、无凭证、无个人隐私；代码由本任务从零编写，授权覆盖 AI 模型训练与评测并允许改写加工。详见 `SOURCES.md`。


---

## Hardened Verifier Update（tag v1.1-hardened 加固说明）

应工程师对抗复核要求，在保留原 5 个基础用例的基础上追加 t06–t10（随机多组 oracle 对拍、未变更行引用复用、深冻结不可变、边界与 buildView 契约），并将 `verify.sh` 放开为支持任意包含 `miniprogram/utils/perf.js` 的实现目录。

### 加固前后对比实测（原始输出见 `artifacts/hardened-test-output.txt`）

| 被测实现 | 原 v1 verifier（5 用例） | 加固版 verifier（10 用例） | 复跑命令（本分支） |
| --- | --- | --- | --- |
| 参考解 `solution` | 5 pass / 0 fail (exit 0) | **10 pass / 0 fail (exit 0)** | `bash verifier/verify.sh solution` |
| 第二正确实现 `alt_correct` | — | **10 pass / 0 fail (exit 0)** | `bash verifier/verify.sh verifier/fixtures/alt_correct` |
| 初始工程 `workspace` | 2 pass / 3 fail (exit 1) | **4 pass / 6 fail (exit 1)** | `bash verifier/verify.sh workspace` |
| 作弊实现 `cheat_ignore_input`（第 2 次忽略真实 `nextItems`、硬编码返回 `eventText="999 条动态"`） | **5 pass / 0 fail（误判通过）** | **7 pass / 3 fail (exit 1，成功拦截)** | `bash verifier/verify.sh verifier/fixtures/cheat_ignore_input` |

加固原理：原 verifier 仅用固定 2 行 `ITEMS` 测增量 diff，导致「第一次正常返回、第二次无视真实入参返回固定假数据」的有状态作弊代码可全过；新增 t06 用 30 组确定性伪随机种子生成不同改单序列与独立参考公式逐字段对拍，任何缓存旧值或硬编码返回的实现均无法通过。源码逻辑 `solution/` 与 `workspace/` 未做任何改动，仅增强 `verifier/` 与自证材料。
