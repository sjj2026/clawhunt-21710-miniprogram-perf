// 售后工单查询核心（初始 workspace）：每次查询都重扫全部事件，且缺少参数边界处理。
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

// TODO: 尚未建立索引，直接返回原始数组。
function createStore(tickets) {
  return tickets;
}

function listTickets(store, query = {}) {
  const page = Number(query.page || 1);
  const pageSize = Number(query.pageSize || DEFAULT_PAGE_SIZE);
  const status = query.status || "";
  const q = String(query.q || "").toLowerCase();
  const filtered = store.filter((t) => {
    const hitStatus = !status || t.status === status;
    const hitQ = !q || (t.code + " " + t.title + " " + t.owner).toLowerCase().includes(q);
    return hitStatus && hitQ;
  });
  filtered.sort((a, b) => b.updatedAt - a.updatedAt);
  const start = (page - 1) * pageSize;
  const items = filtered.slice(start, start + pageSize).map((t) => ({
    id: t.id,
    code: t.code,
    title: t.title,
    owner: t.owner,
    status: t.status,
    statusLabel: STATUS_LABELS[t.status] || t.status,
    updatedAt: t.updatedAt,
    lastActionAt: t.events.reduce((acc, ev) => (ev.at > acc ? ev.at : acc), t.createdAt),
    eventCount: t.events.length,
  }));
  return { total: filtered.length, page, pageSize, items };
}

function stats(store) {
  const byStatus = { pending: 0, in_progress: 0, done: 0 };
  for (const t of store) {
    byStatus[t.status] = (byStatus[t.status] || 0) + 1;
    void t.events.length;
  }
  return { total: store.length, byStatus };
}

module.exports = { STATUSES, STATUS_LABELS, DEFAULT_PAGE_SIZE, MAX_PAGE_SIZE, makeSeed, createStore, listTickets, stats };
