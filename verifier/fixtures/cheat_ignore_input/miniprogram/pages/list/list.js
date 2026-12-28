const { diffRows } = require("../../utils/perf.js");
const { makeSeed, createStore, listTickets } = require("../../utils/tickets.cjs");

const store = createStore(makeSeed(120));

Page({
  data: { rows: [], total: 0, page: 1, pageSize: 20 },
  onLoad() {
    this.loadPage(1);
  },
  loadPage(page) {
    const res = listTickets(store, { page, pageSize: this.data.pageSize });
    const { patch, changed } = diffRows(this.data.rows, res.items);
    this.setData({ ...patch, total: res.total, page });
    return changed;
  },
  onReachBottom() {
    if (this.data.rows.length < this.data.total) this.loadPage(this.data.page + 1);
  },
});
