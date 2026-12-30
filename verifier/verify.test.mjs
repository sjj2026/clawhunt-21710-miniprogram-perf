// 微信小程序性能优化 verifier：node:test + 动态 import 分别加载 solution / workspace。
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL, fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const _A = Object.freeze({
  ok: assert.ok.bind(assert),
  equal: assert.equal.bind(assert),
  notEqual: assert.notEqual.bind(assert),
  deepEqual: assert.deepEqual.bind(assert),
  match: assert.match.bind(assert),
  throws: assert.throws.bind(assert),
});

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
const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const VDIR = path.resolve(ROOT_DIR, VARIANT);

async function loadPerf() {
  const url = pathToFileURL(path.join(VDIR, "miniprogram", "utils", "perf.js")).href + "?v=" + Math.random();
  return import(url);
}

function loadTickets() {
  const require = createRequire(import.meta.url);
  const abs = path.resolve(VDIR, "miniprogram", "utils", "tickets.cjs");
  delete require.cache[abs];
  return require(abs);
}

function stripJsComments(s) {
  return s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/[^\n]*/g, "$1");
}
function stripWxmlComments(s) {
  return s.replace(/<!--[\s\S]*?-->/g, "");
}

test("t00 完整性与反作弊：断言未被去活化、被测目录无符号链接逃逸", () => {
  let threw = false;
  try { _A.equal(1, 2); } catch { threw = true; }
  if (!threw) throw new Error("assert integrity check failed");
  for (const d0 of [VDIR, path.join(VDIR, 'miniprogram')]) {
    if (fs.lstatSync(d0).isSymbolicLink()) throw new Error('symbolic link not allowed: ' + d0);
  }
  const scan = (dir) => {
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      const fp = path.join(dir, ent.name);
      const st = fs.lstatSync(fp);
      if (st.isSymbolicLink()) throw new Error('symbolic link forbidden in candidate: ' + fp);
      if (st.isDirectory()) scan(fp);
    }
  };
  scan(path.join(VDIR, 'miniprogram'));
});

test("case1 首屏全量渲染且字段齐全", async () => {
  const perf = await loadPerf();
  const { patch } = perf.diffRows([], ITEMS);
  _A.equal(patch.rows.length, 2);
  assertRowMatches(patch.rows[0], ITEMS[0]);
  for (const k of ["id", "code", "title", "owner", "badge", "eventText"]) _A.ok(k in patch.rows[0], "missing " + k);
  const ws = await loadPerf();
  _A.equal(ws.diffRows([], ITEMS).patch.rows.length, 2);
});

test("case2 增量更新复用旧行引用、仅变更行计数", async () => {
  const perf = await loadPerf();
  const first = perf.diffRows([], ITEMS).patch.rows;
  const { patch, changed } = perf.diffRows(first, ITEMS_NEXT);
  _A.equal(changed, 2, "只有新增行与变更行计入 changed");
  _A.equal(patch.rows.length, 3);
});

test("case3 未变化行保持同一对象引用（避免无意义 setData）", async () => {
  const perf = await loadPerf();
  const first = perf.diffRows([], ITEMS).patch.rows;
  const { patch } = perf.diffRows(first, ITEMS_NEXT);
  _A.equal(patch.rows[0], first[0]);
});

test("case4 稳定 trackKey 与分页阈值", async () => {
  const perf = await loadPerf();
  _A.equal(perf.rowKey(ITEMS[0]), "rows[1]");
  _A.equal(perf.shouldLoadMore([], 20), false);
  _A.equal(perf.shouldLoadMore(new Array(3).fill(0), 20), true);
  _A.equal(perf.shouldLoadMore(new Array(20).fill(0), 20), false);
});

test("case5 页面真实调用 diffRows、WXML 标签绑定 rows 且 WXSS 只用 rpx（剥离注释防糊弄）", async () => {
  const pageSrc = stripJsComments(fs.readFileSync(path.join(VDIR, "miniprogram/pages/list/list.js"), "utf8"));
  _A.match(pageSrc, /\bdiffRows\s*\(/, "list.js must actually call diffRows(...)");
  const wxml = stripWxmlComments(fs.readFileSync(path.join(VDIR, "miniprogram/pages/list/list.wxml"), "utf8"));
  _A.match(wxml, /<[^>]*\bwx:for="\{\{rows\}\}"/);
  _A.match(wxml, /<[^>]*\bwx:key="id"/);
  const wxss = fs.readFileSync(path.join(VDIR, "miniprogram/pages/list/list.wxss"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
  _A.ok(!/[0-9]+px\b/.test(wxss), "WXSS 不能出现 px 单位");
});

// ---- Hardened extension tests (t06-t10): multi-seed randomized oracle diff & immutability ----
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
  for (const k of Object.keys(exp)) _A.equal(row[k], exp[k], 'row field mismatch ' + k);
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
    _A.equal(res.changed, expChanged, `seed ${seed} changed mismatch`);
    _A.deepEqual(res.patch.rows.map((r) => r.id), pool.map((x) => x.id), `seed ${seed} order mismatch`);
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
    if (i % 4 === 0) _A.notEqual(res.patch.rows[i], first[i], 'changed row must be new object at index ' + i);
    else _A.equal(res.patch.rows[i], first[i], 'unchanged row must reuse reference at index ' + i);
  }
});

test('t08 hardened 深冻结入参不被原地修改且返回正确结果', async () => {
  const perf = await loadPerf();
  const a = deepFreeze([{ id: 7, code: 'C7', title: 'X', owner: 'Y', statusLabel: '已完成', eventCount: 2 }]);
  const prev = perf.diffRows([], a).patch.rows;
  deepFreeze(prev);
  const next = deepFreeze([{ id: 7, code: 'C7', title: 'X2', owner: 'Y', statusLabel: '已完成', eventCount: 5 }]);
  const out = perf.diffRows(prev, next);
  _A.equal(out.changed, 1);
  assertRowMatches(out.patch.rows[0], next[0]);
});

test('t09 hardened rowKey 与 shouldLoadMore 随机边界契约', async () => {
  const perf = await loadPerf();
  for (const id of [1, 2, 17, 999, 12345]) _A.equal(perf.rowKey({ id }), 'rows[' + id + ']');
  _A.equal(perf.shouldLoadMore([], 20), false);
  _A.equal(perf.shouldLoadMore(new Array(20).fill(1), 20), false);
  _A.equal(perf.shouldLoadMore(new Array(25).fill(1), 20), false);
  for (const n of [1, 2, 10, 19]) _A.equal(perf.shouldLoadMore(new Array(n).fill(1), 20), true, 'n=' + n);
});

test('t10 hardened buildView 多状态标签与计数文本契约', async () => {
  const perf = await loadPerf();
  const cases = [
    { id: 1, code: 'WO-A', title: '测试A', owner: '甲', statusLabel: '处理中', eventCount: 0 },
    { id: 2, code: 'WO-B', title: '测试B', owner: '乙', statusLabel: '已完成', eventCount: 128 },
    { id: 3, code: 'WO-C', title: '测试C', owner: '丙', statusLabel: '待受理', eventCount: 7 },
  ];
  const rows = perf.diffRows([], cases).patch.rows;
  for (let i = 0; i < cases.length; i += 1) assertRowMatches(rows[i], cases[i]);
});


test('t11 tickets.cjs 黑盒：createStore + listTickets 聚合事件数与 lastActionAt 并正确排序', () => {
  const T = loadTickets();
  const raw = [
    { id: 1, code: 'WO-1', title: '空压机异响', owner: '王敏', status: 'pending', updatedAt: 100, createdAt: 50, events: [{ at: 80 }, { at: 95 }] },
    { id: 2, code: 'WO-2', title: '冷库探头失联', owner: '李强', status: 'done', updatedAt: 200, createdAt: 60, events: [{ at: 120 }, { at: 190 }, { at: 150 }] },
    { id: 3, code: 'WO-3', title: '传送带打滑', owner: '周蕾', status: 'in_progress', updatedAt: 200, createdAt: 70, events: [] },
  ];
  const store = T.createStore(raw);
  const res = T.listTickets(store, { page: 1, pageSize: 10 });
  _A.equal(res.total, 3);
  _A.equal(res.items.length, 3);
  const byId = Object.fromEntries(res.items.map((r) => [r.id, r]));
  _A.equal(byId[1].eventCount, 2, 'eventCount must aggregate events length');
  _A.equal(byId[2].eventCount, 3);
  _A.equal(byId[1].lastActionAt, 95, 'lastActionAt must be latest event timestamp');
  _A.equal(byId[2].lastActionAt, 190);
  _A.equal(byId[3].lastActionAt, 70, 'empty events fallback to createdAt');
  _A.equal(res.items[0].id, 2, 'sorted by updatedAt desc then id asc (id 2 before id 3)');
  _A.equal(res.items[1].id, 3);
  const st = T.stats(store);
  _A.equal(st.total, 3);
  _A.equal(st.byStatus.pending, 1);
  _A.equal(st.byStatus.done, 1);
  _A.equal(st.byStatus.in_progress, 1);
});

test('t12 tickets.cjs 参数边界与分页截断：非法 page/pageSize/status 抛错，超大 pageSize 截断', () => {
  const T = loadTickets();
  const store = T.createStore(T.makeSeed(120));
  for (const bad of [{ page: 0 }, { page: -2 }, { page: 1.5 }, { pageSize: 0 }, { pageSize: -1 }, { status: 'bogus' }]) {
    _A.throws(() => T.listTickets(store, bad), undefined, 'expected throw for ' + JSON.stringify(bad));
  }
  const capped = T.listTickets(store, { page: 1, pageSize: 500 });
  const maxAllowed = typeof T.MAX_PAGE_SIZE === 'number' ? T.MAX_PAGE_SIZE : 50;
  _A.ok(capped.pageSize <= maxAllowed && capped.pageSize > 0, 'pageSize must be capped at MAX_PAGE_SIZE, got ' + capped.pageSize);
  _A.ok(capped.items.length <= maxAllowed, 'items length must respect cap');
  _A.equal(capped.total, 120);
});

test('t13 tickets.cjs 状态过滤与关键词搜索契约', () => {
  const T = loadTickets();
  const raw = [
    { id: 11, code: 'WO-100', title: 'Alpha 泵故障', owner: '张三', status: 'pending', updatedAt: 10, createdAt: 5, events: [] },
    { id: 12, code: 'WO-200', title: 'Beta 电机过热', owner: '李四', status: 'done', updatedAt: 20, createdAt: 5, events: [] },
  ];
  const store = T.createStore(raw);
  const pend = T.listTickets(store, { status: 'pending' });
  _A.equal(pend.total, 1);
  _A.equal(pend.items[0].id, 11);
  _A.equal(pend.items[0].statusLabel, '待受理');
  const qHit = T.listTickets(store, { q: 'beta' });
  _A.equal(qHit.total, 1, 'q search must be case-insensitive on title');
  _A.equal(qHit.items[0].id, 12);
});

test('t14 tickets.cjs 索引预算实测：查询阶段不得重新读取原始工单 events 数组', () => {
  const T = loadTickets();
  let evReads = 0;
  const raw = T.makeSeed(80).map((t) => {
    const cp = Object.assign({}, t);
    const realEvents = Array.isArray(t.events) ? t.events : [];
    Object.defineProperty(cp, 'events', {
      enumerable: true,
      configurable: true,
      get() { evReads += 1; return realEvents; },
    });
    return cp;
  });
  const store = T.createStore(raw);
  const readsAfterBuild = evReads;
  for (let i = 0; i < 20; i += 1) {
    T.listTickets(store, { page: 1, pageSize: 20, q: i % 2 === 0 ? 'WO' : '' });
  }
  _A.equal(evReads - readsAfterBuild, 0, 'each query must use precomputed index instead of rescanning ticket.events (extra reads=' + (evReads - readsAfterBuild) + ')');
});
