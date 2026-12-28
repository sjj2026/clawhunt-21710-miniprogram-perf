// 列表 diff 适配层（初始 workspace）：每次整页全量重建，没有复用与增量标记。
function rowKey(t) {
  return "row-" + t.id;
}

function buildView(t) {
  return {
    id: t.id,
    code: t.code,
    title: t.title,
    owner: t.owner,
    badge: t.statusLabel,
    eventText: t.eventCount + " 条动态",
  };
}

function diffRows(prevRows, nextItems) {
  const rows = nextItems.map(buildView);
  return { patch: { rows }, changed: rows.length };
}

function shouldLoadMore(list, pageSize) {
  return (list || []).length < pageSize;
}

export { rowKey, buildView, diffRows, shouldLoadMore };
