// 列表 diff 适配层（参考解）：按 id 复用旧行对象，只 setData 变化路径。
function rowKey(t) {
  return "rows[" + t.id + "]";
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
  const patch = {};
  const nextRows = [];
  const prevById = new Map((prevRows || []).map((r) => [r.id, r]));
  let changed = 0;
  for (const t of nextItems) {
    const next = buildView(t);
    const prev = prevById.get(t.id);
    if (!prev) {
      nextRows.push(next);
      changed += 1;
      continue;
    }
    if (JSON.stringify(prev) !== JSON.stringify(next)) {
      nextRows.push({ ...prev, ...next });
      changed += 1;
    } else {
      nextRows.push(prev);
    }
  }
  patch.rows = nextRows;
  return { patch, changed };
}

function shouldLoadMore(list, pageSize) {
  return list.length > 0 && list.length < pageSize;
}

export { rowKey, buildView, diffRows, shouldLoadMore };
