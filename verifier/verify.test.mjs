// 微信小程序性能优化 verifier：node:test + 动态 import 分别加载 solution / workspace。
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const ITEMS = [
  { id: 1, code: "WO-0001", title: "空压机异响", owner: "王敏", status: "pending", statusLabel: "待受理", eventCount: 3 },
  { id: 2, code: "WO-0002", title: "冷库探头失联", owner: "李强", status: "done", statusLabel: "已完成", eventCount: 5 },
];
const ITEMS_NEXT = [
  ITEMS[0],
  { ...ITEMS[1], eventCount: 6 },
  { id: 3, code: "WO-0003", title: "传送带打滑", owner: "周蕾", status: "in_progress", statusLabel: "处理中", eventCount: 2 },
];

const VARIANT = process.env.VERIFY_VARIANT || "solution";

async function loadPerf() {
  const url = new URL(`../${VARIANT}/miniprogram/utils/perf.js`, import.meta.url).href + "?v=" + Math.random();
  return import(url);
}

test("case1 首屏全量渲染且字段齐全", async () => {
  const perf = await loadPerf();
  const { patch } = perf.diffRows([], ITEMS);
  assert.equal(patch.rows.length, 2);
  assert.deepEqual(patch.rows[0], perf.buildView(ITEMS[0]));
  for (const k of ["id", "code", "title", "owner", "badge", "eventText"]) assert.ok(k in patch.rows[0], "missing " + k);
  const ws = await loadPerf();
  assert.equal(ws.diffRows([], ITEMS).patch.rows.length, 2);
});

test("case2 增量更新复用旧行引用、仅变更行计数", async () => {
  const perf = await loadPerf();
  const first = perf.diffRows([], ITEMS).patch.rows;
  const { patch, changed } = perf.diffRows(first, ITEMS_NEXT);
  assert.equal(changed, 2, "只有新增行与变更行计入 changed");
  assert.equal(patch.rows.length, 3);
});

test("case3 未变化行保持同一对象引用（避免无意义 setData）", async () => {
  const perf = await loadPerf();
  const first = perf.diffRows([], ITEMS).patch.rows;
  const { patch } = perf.diffRows(first, ITEMS_NEXT);
  assert.equal(patch.rows[0], first[0]);
});

test("case4 稳定 trackKey 与分页阈值", async () => {
  const perf = await loadPerf();
  assert.equal(perf.rowKey(ITEMS[0]), "rows[1]");
  assert.equal(perf.shouldLoadMore([], 20), false);
  assert.equal(perf.shouldLoadMore(new Array(3).fill(0), 20), true);
  assert.equal(perf.shouldLoadMore(new Array(20).fill(0), 20), false);
});

test("case5 页面使用 diffRows、WXML 绑定 rows 且 WXSS 只用 rpx", async () => {
  const root = process.cwd();
  const pageSrc = fs.readFileSync(path.join(root, VARIANT + "/miniprogram/pages/list/list.js"), "utf8");
  assert.match(pageSrc, /diffRows/);
  const wxml = fs.readFileSync(path.join(root, VARIANT + "/miniprogram/pages/list/list.wxml"), "utf8");
  assert.match(wxml, /wx:for="\{\{rows\}\}"/);
  assert.match(wxml, /wx:key="id"/);
  const wxss = fs.readFileSync(path.join(root, VARIANT + "/miniprogram/pages/list/list.wxss"), "utf8");
  assert.ok(!/[0-9]+px/.test(wxss), "WXSS 不能出现 px 单位");
});
