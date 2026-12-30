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
| 3 verifier 覆盖功能/回归/性能 | `verifier/verify.test.mjs` 15 个用例（t00、case1–case5、t06–t14） | `bash verifier/verify.sh` |
| 4 不完整实现不通过 | workspace 运行 verifier 应失败 | `bash verifier/verify.sh workspace` |
| 5 来源与授权 | `SOURCES.md` | `cat SOURCES.md` |

## 自证结果
- `bash verifier/verify.sh solution`：参考解 15 pass / 0 fail，退出码 0。
- `bash verifier/verify.sh workspace`：初始 workspace 7 pass / 8 fail，退出码 1（失败项为 case2、case3、case4、t06、t07、t09、t12、t14）。
小程序运行时纯 JS（CommonJS）+ Node 18 的 `node:test` 与 Page/setData mock；WXSS 仅用 rpx，不引入 npm 依赖。

## 来源
全部业务数据为虚构种子（`makeSeed` 确定性生成），无真实生产数据、无凭证、无个人隐私；代码由本任务从零编写，授权覆盖 AI 模型训练与评测并允许改写加工。详见 `SOURCES.md`。


---

## 加固测试演进说明（当前版本共 15 个用例）

初版 v1 为 5 个固定样例用例（历史基线：solution 5/5、workspace 3/5 通过）；第一版加固扩至 10 用例后，现版本进一步加固到 **15 个用例**（`t00` 反作弊/符号链接 + `case1–case5` + `t06–t14` 随机 oracle 对拍、引用复用、深冻结不可变、边界契约、`tickets.cjs` 黑盒与索引读取预算），`solution/` 与 `workspace/` 业务源码逻辑未改动。

当前提交下的实测矩阵（历史 v1 的 5 用例数字仅为演进背景，请以下方 15 用例预期为准）：

| 被测实现 | 初版 v1 历史 5 用例记录 | 当前版本（15 用例）实测 | 复跑命令（仓库根目录） |
| --- | --- | --- | --- |
| 参考解 `solution` | 5 pass / 0 fail (exit 0) | **15 pass / 0 fail (exit 0)** | `bash verifier/verify.sh solution` |
| 第二正确实现 `alt_correct` | — | **15 pass / 0 fail (exit 0)** | `bash verifier/verify.sh verifier/fixtures/alt_correct` |
| 初始工程 `workspace` | 2 pass / 3 fail (exit 1) | **7 pass / 8 fail (exit 1)** | `bash verifier/verify.sh workspace` |
| 作弊实现 `cheat_ignore_input` | 5 pass / 0 fail（初版漏检） | **12 pass / 3 fail (exit 1，成功拦截 t06/t07/t08)** | `bash verifier/verify.sh verifier/fixtures/cheat_ignore_input` |

## 可复现命令与预期矩阵（当前提交实测标准，原始汇总日志见 `artifacts/reproducibility-matrix-latest.txt`）

依赖前提：Node.js >= 18（零第三方 npm 依赖，离线可跑；`verify.sh` 强制使用 `--test-reporter=tap` 输出标准 TAP，跨 Node 版本汇总格式一致）。

克隆与进入仓库：
```bash
git clone https://github.com/sjj2026/clawhunt-21710-miniprogram-perf.git
cd clawhunt-21710-miniprogram-perf
```

路径解析规则（消除 cwd 歧义）：`verify.sh` 先自行定位脚本所在的仓库根目录 `PKG_DIR`；传入的目录参数若是相对路径，一律相对 `PKG_DIR` 解析；若是绝对路径则原样使用。最终统一规范化为绝对路径再传给测试（日志首行打印 `VERIFY_VARIANT_ABS=...` 明示实际评测目录）。因此无论你站在哪个工作目录调用（例如 `bash /tmp/xxx/repo/verifier/verify.sh workspace` 或 `bash verifier/verify.sh /tmp/my_impl`），评测的都是同一个目标目录。

| 被测目录（传给 verify.sh 的参数） | 预期退出码 | 预期 TAP pass | 预期 TAP fail | 含义 |
| --- | ---: | ---: | ---: | --- |
| `solution` | 0 | 15 | 0 | 全通过 |
| `verifier/fixtures/alt_correct` | 0 | 15 | 0 | 全通过 |
| `workspace` | 1 | 7 | 8 | 按预期失败（被测试断言拦截） |
| `verifier/fixtures/cheat_ignore_input` | 1 | 12 | 3 | 按预期失败（被测试断言拦截） |

统一批量核对示例（在仓库根目录执行）：

```bash
bash verifier/verify.sh solution
bash verifier/verify.sh workspace
bash verifier/verify.sh verifier/fixtures/alt_correct
```
