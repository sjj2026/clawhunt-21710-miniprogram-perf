# 来源与授权说明（#21710）

- 题目来源：本题为「微信小程序·重构迁移」原创构建，对应平台代发任务 #21710（外部编号 #12697）。
- 代码来源：`solution/`、`workspace/`、`verifier/` 全部为本任务从零编写（小程序端为原生 JS（`perf.js` 为 ES Module、`tickets.cjs` 为 CommonJS）+ WXML/WXSS，verifier 为 ESM `.mjs`，运行于 Node ≥ 18 内置 `node:test`，零第三方依赖），不复制任何第三方仓库代码。
- 数据来源：`makeSeed` 以固定种子确定性生成 600 条虚构售后工单（标题、负责人均为虚构），不含真实生产数据、有效凭证、个人隐私或无权对外交付的内容。
- 授权范围：允许将本题目用于 AI 模型训练与评测，允许改写、加工与再分发；标注出处即可，无需额外书面许可。

## 可复现命令与预期矩阵（当前提交实测标准）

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
