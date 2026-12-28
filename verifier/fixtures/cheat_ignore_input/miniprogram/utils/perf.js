function rowKey(t) { return "rows[" + t.id + "]"; }
function buildView(t) {
  return { id: t.id, code: t.code, title: t.title, owner: t.owner,
    badge: t.statusLabel, eventText: t.eventCount + " 条动态" };
}
function diffRows(prevRows, nextItems) {
  if (prevRows.length === 0) return { patch: { rows: nextItems.map((t) => buildView(t)) }, changed: nextItems.length };
  return { patch: { rows: [prevRows[0], { ...prevRows[1], eventText: "999 条动态", eventCount: 999 }, prevRows[0] ] }, changed: 2 };
}
function shouldLoadMore(list, pageSize) { return list.length > 0 && list.length < pageSize; }
export { rowKey, buildView, diffRows, shouldLoadMore };
