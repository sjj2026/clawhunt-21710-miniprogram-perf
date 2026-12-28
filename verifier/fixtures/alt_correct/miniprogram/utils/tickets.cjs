// 售后工单查询核心（参考解）：建索引一次，查询走内存索引。
const STATUSES = ["pending", "in_progress", "done"];
const STATUS_LABELS = { pending: "待受理", in_progress: "处理中", done: "已完成" };
const DEFAULT_PAGE_SIZE = 20;
const MAX_PAGE_SIZE = 50;

const TITLES = ["一号车间空压机异响报修", "冷库温控探头失联报修", "三号包装线传送带打滑报修", "中央空调出风口漏水报修", "叉车充电位指示灯故障报修", "二号车间配电柜跳闸报修", "分拣区扫码枪无法上电报修", "蒸汽管道接口渗漏报修", "成品库卷帘门卡滞报修", "质检室恒温箱超温报修", "污水处理泵异常振动报修", "仓库消防应急灯不亮报修"];
const OWNERS = ["王敏", "李强", "周蕾", "赵鹏", "陈静", "孙浩"];

function makeSeed(n = 600, titles = TITLES, owners = OWNERS, statuses = STATUSES) {
  const tickets = [];
  let seed = 20261225;
  const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
  for (let i = 1; i <= n; i += 1) {
    const status = statuses[Math.floor(rnd() * statuses.length)];
    const createdAt = Date.UTC(2026, 10, 1) + Math.floor(rnd() * 30 * 86400000);
    const stepCount = 2 + Math.floor(rnd() * 6);
    const events = [];
    for (let k = 0; k < stepCount; k += 1) {
      events.push({
        id: i * 100 + k,
        kind: ["create", "comment", "assign", "status", "comment"][k % 5],
        at: createdAt + k * 3600000,
        actor: owners[Math.floor(rnd() * owners.length)],
      });
    }
    const updatedAt = events[events.length - 1].at;
    tickets.push({
      id: 10000 + i,
      code: "WO-" + String(i).padStart(4, "0"),
      title: titles[Math.floor(rnd() * titles.length)] + " #" + i,
      owner: owners[Math.floor(rnd() * owners.length)],
      status,
      createdAt,
      updatedAt,
      events,
    });
  }
  return tickets;
}

// 一次建索引：O(n*m) 只做一遍；之后每次查询零事件扫描。
function createStore(tickets) {
  const rows = tickets.map((t) => {
    let lastActionAt = t.createdAt;
    let eventCount = 0;
    for (let i = 0; i < t.events.length; i += 1) {
      const ev = t.events[i];
      eventCount += 1;
      if (ev && ev.at > lastActionAt) lastActionAt = ev.at;
    }
    return {
      id: t.id,
      code: t.code,
      title: t.title,
      owner: t.owner,
      status: t.status,
      statusLabel: STATUS_LABELS[t.status] || t.status,
      createdAt: t.createdAt,
      updatedAt: t.updatedAt,
      lastActionAt,
      eventCount,
      searchKey: (t.code + " " + t.title + " " + t.owner).toLowerCase(),
    };
  });
  const byStatus = { pending: 0, in_progress: 0, done: 0 };
  for (const r of rows) {
    if (byStatus[r.status] === undefined) byStatus[r.status] = 0;
    byStatus[r.status] += 1;
  }
  const sorted = rows.slice().sort((a, b) => (b.updatedAt - a.updatedAt) || (a.id - b.id));
  return { rows, sorted, byStatus };
}

function parseQuery(query = {}) {
  const page = query.page === undefined || query.page === "" ? 1 : Number(query.page);
  const rawSize = query.pageSize === undefined || query.pageSize === "" ? DEFAULT_PAGE_SIZE : Number(query.pageSize);
  if (!Number.isInteger(page) || page < 1) throw new RangeError("invalid page");
  if (!Number.isInteger(rawSize) || rawSize < 1) throw new RangeError("invalid pageSize");
  const pageSize = Math.min(rawSize, MAX_PAGE_SIZE);
  const status = query.status === undefined || query.status === "" ? "" : String(query.status);
  if (status && !STATUSES.includes(status)) throw new TypeError("unknown status: " + status);
  const q = String(query.q || "").trim().toLowerCase();
  return { page, pageSize, status, q };
}

function listTickets(store, query = {}) {
  const { page, pageSize, status, q } = parseQuery(query);
  const filtered = [];
  for (const r of store.sorted) {
    if (status && r.status !== status) continue;
    if (q && !r.searchKey.includes(q)) continue;
    filtered.push(r);
  }
  const start = (page - 1) * pageSize;
  const items = filtered.slice(start, start + pageSize).map((r) => ({
    id: r.id,
    code: r.code,
    title: r.title,
    owner: r.owner,
    status: r.status,
    statusLabel: r.statusLabel,
    updatedAt: r.updatedAt,
    lastActionAt: r.lastActionAt,
    eventCount: r.eventCount,
  }));
  return { total: filtered.length, page, pageSize, items };
}

function stats(store) {
  const byStatus = { ...store.byStatus };
  return { total: store.rows.length, byStatus };
}

module.exports = { STATUSES, STATUS_LABELS, DEFAULT_PAGE_SIZE, MAX_PAGE_SIZE, makeSeed, createStore, listTickets, stats };
