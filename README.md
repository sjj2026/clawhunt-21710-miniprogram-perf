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
