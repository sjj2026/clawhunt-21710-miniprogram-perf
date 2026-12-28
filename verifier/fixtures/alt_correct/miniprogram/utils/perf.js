function rowKey(item) { return `rows[${item.id}]`; }
function buildView(item) {
  return {
    id: item.id, code: String(item.code), title: String(item.title), owner: String(item.owner),
    badge: item.statusLabel, eventText: `${item.eventCount} 条动态`,
  };
}
function sameView(a, b) {
  return a.id === b.id && a.code === b.code && a.title === b.title && a.owner === b.owner && a.badge === b.badge && a.eventText === b.eventText;
}
function diffRows(prevRows, nextItems) {
  const rows = [];
  let changed = 0;
  const old = prevRows || [];
  for (const item of nextItems) {
    const idx = old.findIndex((r) => r.id === item.id);
    if (idx === -1) { rows.push(buildView(item)); changed++; continue; }
    const v = buildView(item);
    if (sameView(old[idx], v)) rows.push(old[idx]);
    else { rows.push(Object.assign({}, old[idx], v)); changed++; }
  }
  return { patch: { rows }, changed };
}
function shouldLoadMore(list, pageSize) { return list.length >= 1 && list.length < pageSize; }
export { rowKey, buildView, diffRows, shouldLoadMore };
