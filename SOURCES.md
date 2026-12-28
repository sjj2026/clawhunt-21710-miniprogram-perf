# 来源与授权说明（#21710）

- 题目来源：本题为「微信小程序·重构迁移」原创构建，对应平台代发任务 #21710（外部编号 #12697）。
- 代码来源：`solution/`、`workspace/`、`verifier/` 全部为本任务从零编写（小程序端为原生 JS（`perf.js` 为 ES Module、`tickets.cjs` 为 CommonJS）+ WXML/WXSS，verifier 为 ESM `.mjs`，运行于 Node ≥ 18 内置 `node:test`，零第三方依赖），不复制任何第三方仓库代码。
- 数据来源：`makeSeed` 以固定种子确定性生成 600 条虚构售后工单（标题、负责人均为虚构），不含真实生产数据、有效凭证、个人隐私或无权对外交付的内容。
- 授权范围：允许将本题目用于 AI 模型训练与评测，允许改写、加工与再分发；标注出处即可，无需额外书面许可。
- 复现：`bash verifier/verify.sh`（评 solution）、`bash verifier/verify.sh workspace`（评 workspace）。
