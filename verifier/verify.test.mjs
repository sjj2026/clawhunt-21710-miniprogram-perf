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

// ---- Hardened extension tests (t06-t10): multi-seed randomized oracle diff & immutability ----
import { pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';
const __require = createRequire(import.meta.url);
const __ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');

function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function deepFreeze(o) {
  if (o && typeof o === 'object' && !Object.isFrozen(o)) {
    Object.freeze(o);
    Object.keys(o).forEach((k) => deepFreeze(o[k]));
  }
  return o;
}
function oracleView(t) {
  return { id: t.id, code: t.code, title: t.title, owner: t.owner, badge: t.statusLabel, eventText: t.eventCount + ' 条动态' };
}
function assertRowMatches(row, item) {
  const exp = oracleView(item);
  for (const k of Object.keys(exp)) assert.equal(row[k], exp[k], 'row field mismatch ' + k);
}

test('t06 hardened 随机对拍：30 组随机改单序列与独立 oracle 完全一致（拦截硬编码/忽略入参规避）', async () => {
  const perf = await loadPerf();
  for (let seed = 1; seed <= 30; seed += 1) {
    const rnd = mulberry32(seed * 7919 + 13);
    const owners = ['王敏', '李强', '周蕾', '赵鹏', '陈静'];
    const makeOne = (id) => ({ id, code: 'WO-' + String(id).padStart(4, '0'), title: '工单标题' + id + '_' + Math.floor(rnd() * 999), owner: owners[Math.floor(rnd() * owners.length)], status: 'pending', statusLabel: '待受理', eventCount: 1 + Math.floor(rnd() * 20) });
    const n1 = 5 + Math.floor(rnd() * 15);
    const initItems = Array.from({ length: n1 }, (_, i) => makeOne(100 + i * 3 + seed * 1000));
    const first = perf.diffRows([], initItems).patch.rows;
    first.forEach((r, i) => assertRowMatches(r, initItems[i]));

    // build nextItems: keep some unchanged, mutate some, remove some, add new ones, shuffle
    let pool = initItems.filter(() => rnd() < 0.8).map((it) => {
      const cp = { ...it };
      if (rnd() < 0.4) { cp.eventCount += 1 + Math.floor(rnd() * 9); cp.title = cp.title + '_改'; }
      return cp;
    });
    for (let k = 0; k < 3; k += 1) pool.push(makeOne(50000 + seed * 100 + k));
    for (let i = pool.length - 1; i > 0; i -= 1) {
      const j = Math.floor(rnd() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    // expected changed count computed with independent oracle
    const prevById = new Map(first.map((r, idx) => [initItems[idx].id, r]));
    let expChanged = 0;
    for (const it of pool) {
      const prev = prevById.get(it.id);
      if (!prev) expChanged += 1;
      else {
        const v = oracleView(it);
        for (const key of Object.keys(v)) if (prev[key] !== v[key]) { expChanged += 1; break; }
      }
    }
    const res = perf.diffRows(first, pool);
    assert.equal(res.changed, expChanged, `seed ${seed} changed mismatch`);
    assert.deepEqual(res.patch.rows.map((r) => r.id), pool.map((x) => x.id), `seed ${seed} order mismatch`);
    res.patch.rows.forEach((r, i) => assertRowMatches(r, pool[i]));
  }
});

test('t07 hardened 未变更行引用复用：部分随机变更下仅未变更行保持严格引用相等', async () => {
  const perf = await loadPerf();
  const rnd = mulberry32(424242);
  const base = Array.from({ length: 20 }, (_, i) => ({ id: i + 1, code: 'WO-' + (i + 1), title: 'T' + i, owner: 'O' + i, status: 'pending', statusLabel: '待受理', eventCount: i }));
  const first = perf.diffRows([], base).patch.rows;
  const next = base.map((it, idx) => ({ ...it, eventCount: it.eventCount + (idx % 4 === 0 ? 5 : 0) }));
  const res = perf.diffRows(first, next);
  for (let i = 0; i < next.length; i += 1) {
    if (i % 4 === 0) assert.notEqual(res.patch.rows[i], first[i], 'changed row must be new object at index ' + i);
    else assert.equal(res.patch.rows[i], first[i], 'unchanged row must reuse reference at index ' + i);
  }
});

test('t08 hardened 深冻结入参不被原地修改且返回正确结果', async () => {
  const perf = await loadPerf();
  const a = deepFreeze([{ id: 7, code: 'C7', title: 'X', owner: 'Y', statusLabel: '已完成', eventCount: 2 }]);
  const prev = perf.diffRows([], a).patch.rows;
  deepFreeze(prev);
  const next = deepFreeze([{ id: 7, code: 'C7', title: 'X2', owner: 'Y', statusLabel: '已完成', eventCount: 5 }]);
  const out = perf.diffRows(prev, next);
  assert.equal(out.changed, 1);
  assertRowMatches(out.patch.rows[0], next[0]);
});

test('t09 hardened rowKey 与 shouldLoadMore 随机边界契约', async () => {
  const perf = await loadPerf();
  for (const id of [1, 2, 17, 999, 12345]) assert.equal(perf.rowKey({ id }), 'rows[' + id + ']');
  assert.equal(perf.shouldLoadMore([], 20), false);
  assert.equal(perf.shouldLoadMore(new Array(20).fill(1), 20), false);
  assert.equal(perf.shouldLoadMore(new Array(25).fill(1), 20), false);
  for (const n of [1, 2, 10, 19]) assert.equal(perf.shouldLoadMore(new Array(n).fill(1), 20), true, 'n=' + n);
});

test('t10 hardened buildView 多状态标签与计数文本契约', async () => {
  const perf = await loadPerf();
  const cases = [
    { id: 1, code: 'WO-A', title: '测试A', owner: '甲', statusLabel: '处理中', eventCount: 0 },
    { id: 2, code: 'WO-B', title: '测试B', owner: '乙', statusLabel: '已完成', eventCount: 128 },
    { id: 3, code: 'WO-C', title: '测试C', owner: '丙', statusLabel: '待受理', eventCount: 7 },
  ];
  for (const it of cases) assertRowMatches(perf.buildView(it), it);
});
