/* ============================================================================
   Reports Module — exportable cross-entity reports & audit trail viewer
   ========================================================================== */
const Reports = {
  state: { tab: 'sales', auditSearch: '', auditEntity: '' },

  REPORT_TABS: [
    { key: 'sales', label: 'Sales Performance' },
    { key: 'rfq', label: 'RFQ Pipeline' },
    { key: 'estimation', label: 'Estimation & Margins' },
    { key: 'orders', label: 'Orders & Execution' },
    { key: 'payments', label: 'Receivables / Payables' },
    { key: 'audit', label: 'Audit Trail' },
  ],

  render() {
    const content = document.getElementById('page-content');
    const s = this.state;

    content.innerHTML = `
      ${UI.pageHeader('Reports', 'Exportable cross-functional reports and full audit history')}
      <div class="flex flex-wrap gap-2 mb-5">
        ${this.REPORT_TABS.map(t => `
          <button class="rep-tab-btn px-4 py-2 rounded-lg text-sm font-medium border ${s.tab===t.key ? 'bg-brand-600 text-white border-brand-600' : 'bg-white text-ink-600 border-ink-200 hover:border-brand-300'}" data-tab="${t.key}">${t.label}</button>
        `).join('')}
      </div>
      <div id="report-area"></div>
    `;
    content.querySelectorAll('.rep-tab-btn').forEach(b => b.addEventListener('click', () => { s.tab = b.dataset.tab; this.render(); }));
    this.renderTab();
  },

  renderTab() {
    const area = document.getElementById('report-area');
    const db = Store.load();
    const s = this.state;
    switch (s.tab) {
      case 'sales': return this.salesReport(area, db);
      case 'rfq': return this.rfqReport(area, db);
      case 'estimation': return this.estimationReport(area, db);
      case 'orders': return this.ordersReport(area, db);
      case 'payments': return this.paymentsReport(area, db);
      case 'audit': return this.auditTrail(area, db);
    }
  },

  salesReport(area, db) {
    const salespeople = db.users.filter(u => u.role === 'Sales');
    const rows = salespeople.map(u => {
      const myCustomers = db.customers.filter(c => c.assignedTo === u.id);
      const myQuotes = db.quotations.filter(q => q.createdBy === u.id);
      const won = myQuotes.filter(q => q.status === 'Won');
      const lost = myQuotes.filter(q => q.status === 'Lost');
      const winRate = myQuotes.length ? Math.round(won.length / myQuotes.length * 100) : 0;
      return { user: u, customers: myCustomers.length, quotes: myQuotes.length, won: won.length, lost: lost.length, winRate, value: won.reduce((s,q)=>s+q.value,0) };
    });
    area.innerHTML = `
      <div class="flex justify-end mb-3"><span id="rep-export-sales"></span></div>
      ${UI.card(`
        ${UI.table([
          { key: 'user', label: 'Salesperson', render: r => `<div class="flex items-center gap-2">${UI.avatar(r.user.name, r.user.avatarColor, 28)}<span class="font-medium">${escapeHtml(r.user.name)}</span></div>` },
          { key: 'customers', label: 'Assigned Customers', render: r => r.customers },
          { key: 'quotes', label: 'Quotations Issued', render: r => r.quotes },
          { key: 'won', label: 'Won', render: r => `<span class="text-emerald-600 font-medium">${r.won}</span>` },
          { key: 'lost', label: 'Lost', render: r => `<span class="text-rose-600 font-medium">${r.lost}</span>` },
          { key: 'winrate', label: 'Win Rate', render: r => `<span class="font-semibold ${r.winRate >= 40 ? 'text-emerald-600' : 'text-amber-600'}">${r.winRate}%</span>` },
          { key: 'value', label: 'Won Value', render: r => `<span class="font-medium">${fmtMoney(r.value)}</span>` },
        ], rows, { emptyTitle: 'No sales data', emptyMsg: 'Sales performance appears once quotations are issued.' })}
      `)}
    `;
    document.getElementById('rep-export-sales').outerHTML = UI.btn('Export CSV', { id: 'btn-exp-sales', icon: UI.icon('download', 14) });
    document.getElementById('btn-exp-sales').onclick = () => UI.exportCSV('sales_performance.csv', rows, [
      { value: r => r.user.name, label: 'Salesperson' }, { key: 'customers', label: 'Assigned Customers' },
      { key: 'quotes', label: 'Quotations Issued' }, { key: 'won', label: 'Won' }, { key: 'lost', label: 'Lost' },
      { key: 'winRate', label: 'Win Rate %' }, { key: 'value', label: 'Won Value' },
    ]);
  },

  rfqReport(area, db) {
    const byStatus = {};
    RFQ_STATUSES.forEach(st => byStatus[st] = 0);
    db.rfqs.forEach(r => { byStatus[r.status] = (byStatus[r.status] || 0) + 1; });
    const byCategory = {};
    db.rfqs.forEach(r => { byCategory[r.productCategory] = (byCategory[r.productCategory] || 0) + 1; });

    area.innerHTML = `
      <div class="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-5">
        ${UI.card(`${UI.cardHeader('RFQ Pipeline by Status')}<div class="h-72"><canvas id="chart-rfq-status"></canvas></div>`)}
        ${UI.card(`${UI.cardHeader('RFQs by Product Category')}<div class="h-72"><canvas id="chart-rfq-category"></canvas></div>`)}
      </div>
      <div class="flex justify-end mb-3"><span id="rep-export-rfq"></span></div>
      ${UI.card(`
        ${UI.table([
          { key: 'rfq', label: 'RFQ #', render: r => `<a href="#/rfqs/${r.id}" class="font-medium text-brand-700 hover:underline">${r.rfqNumber}</a>` },
          { key: 'customer', label: 'Customer', render: r => { const c = Store.find('customers', r.customerId); return c ? escapeHtml(c.companyName) : '—'; } },
          { key: 'category', label: 'Category', render: r => escapeHtml(r.productCategory) },
          { key: 'date', label: 'Date Received', render: r => fmtDate(r.dateReceived) },
          { key: 'status', label: 'Status', render: r => UI.badge(r.status) },
          { key: 'priority', label: 'Priority', render: r => UI.badge(r.priority) },
        ], db.rfqs.slice().sort((a,b)=>new Date(b.dateReceived)-new Date(a.dateReceived)).slice(0, 100), { emptyTitle: 'No RFQs found', emptyMsg: '' })}
      `)}
    `;
    new Chart(document.getElementById('chart-rfq-status'), { type: 'bar', data: {
      labels: Object.keys(byStatus), datasets: [{ label: 'RFQs', data: Object.values(byStatus), backgroundColor: '#3b6ff2', borderRadius: 6 }]
    }, options: { indexAxis: 'y', plugins: { legend: { display: false } }, scales: { x: { beginAtZero: true, ticks: { precision: 0 } } }, maintainAspectRatio: false } });
    new Chart(document.getElementById('chart-rfq-category'), { type: 'doughnut', data: {
      labels: Object.keys(byCategory), datasets: [{ data: Object.values(byCategory), backgroundColor: ['#3b6ff2','#10b981','#f59e0b','#ec4899','#8b5cf6','#14b8a6','#ef4444','#6366f1'] }]
    }, options: { plugins: { legend: { position: 'bottom', labels: { boxWidth: 12, font: { size: 10 } } } }, maintainAspectRatio: false } });

    document.getElementById('rep-export-rfq').outerHTML = UI.btn('Export CSV', { id: 'btn-exp-rfq', icon: UI.icon('download', 14) });
    document.getElementById('btn-exp-rfq').onclick = () => UI.exportCSV('rfq_pipeline.csv', db.rfqs, [
      { key: 'rfqNumber', label: 'RFQ #' },
      { value: r => { const c = Store.find('customers', r.customerId); return c ? c.companyName : ''; }, label: 'Customer' },
      { key: 'productCategory', label: 'Category' }, { key: 'dateReceived', label: 'Date Received' },
      { key: 'status', label: 'Status' }, { key: 'priority', label: 'Priority' }, { key: 'source', label: 'Source' },
    ]);
  },

  estimationReport(area, db) {
    const rows = db.estimations.slice().sort((a,b)=>new Date(b.createdAt)-new Date(a.createdAt));
    const avgMargin = rows.length ? (rows.reduce((s,e)=>s+e.grossMarginPct,0)/rows.length).toFixed(1) : 0;
    const belowThreshold = rows.filter(e => e.grossMarginPct < Estimation.MARGIN_THRESHOLD).length;
    area.innerHTML = `
      <div class="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-5">
        ${UI.kpiCard({ label: 'Total Estimations', value: rows.length, sub: 'all versions', icon: 'dollar', color: 'brand' })}
        ${UI.kpiCard({ label: 'Average Margin', value: avgMargin + '%', sub: `threshold ${Estimation.MARGIN_THRESHOLD}%`, icon: 'chart', color: 'emerald' })}
        ${UI.kpiCard({ label: 'Below Threshold', value: belowThreshold, sub: 'required management approval', icon: 'alert', color: 'amber' })}
        ${UI.kpiCard({ label: 'Total Gross Profit', value: fmtMoney(rows.reduce((s,e)=>s+e.grossProfit,0)), sub: 'estimated potential', icon: 'target', color: 'emerald' })}
      </div>
      <div class="flex justify-end mb-3"><span id="rep-export-est"></span></div>
      ${UI.card(`
        ${UI.table([
          { key: 'rfq', label: 'RFQ', render: r => { const rfq = Store.find('rfqs', r.rfqId); return rfq ? `<a href="#/rfqs/${rfq.id}" class="font-medium text-brand-700 hover:underline">${rfq.rfqNumber}</a>` : '—'; } },
          { key: 'version', label: 'Version', render: r => `v${r.version}` },
          { key: 'cost', label: 'Total Cost', render: r => fmtMoney(r.totalCost, r.currency) },
          { key: 'price', label: 'Selling Price', render: r => fmtMoney(r.sellingPrice, r.currency) },
          { key: 'margin', label: 'Margin %', render: r => `<span class="font-semibold ${r.grossMarginPct < Estimation.MARGIN_THRESHOLD ? 'text-rose-600' : 'text-emerald-600'}">${r.grossMarginPct}%</span>` },
          { key: 'approval', label: 'Approval', render: r => UI.badge(r.approvalStatus === 'Approved' ? 'Completed' : r.approvalStatus === 'Pending' ? 'Pending' : 'Active') },
        ], rows.slice(0, 100), { emptyTitle: 'No estimations found', emptyMsg: '' })}
      `)}
    `;
    document.getElementById('rep-export-est').outerHTML = UI.btn('Export CSV', { id: 'btn-exp-est', icon: UI.icon('download', 14) });
    document.getElementById('btn-exp-est').onclick = () => UI.exportCSV('estimations.csv', rows, [
      { value: r => { const rfq = Store.find('rfqs', r.rfqId); return rfq ? rfq.rfqNumber : ''; }, label: 'RFQ' },
      { key: 'version', label: 'Version' }, { key: 'totalCost', label: 'Total Cost' }, { key: 'sellingPrice', label: 'Selling Price' },
      { key: 'grossProfit', label: 'Gross Profit' }, { key: 'grossMarginPct', label: 'Margin %' }, { key: 'approvalStatus', label: 'Approval Status' },
    ]);
  },

  ordersReport(area, db) {
    const rows = db.sales_orders.slice().sort((a,b)=>new Date(b.createdAt)-new Date(a.createdAt));
    const byStatus = {};
    SO_STATUSES.forEach(st => byStatus[st] = 0);
    rows.forEach(o => byStatus[o.status] = (byStatus[o.status]||0) + 1);
    area.innerHTML = `
      ${UI.card(`${UI.cardHeader('Orders by Execution Stage')}<div class="h-64"><canvas id="chart-orders-stage"></canvas></div>`)}
      <div class="flex justify-end my-3"><span id="rep-export-orders"></span></div>
      ${UI.card(`
        ${UI.table([
          { key: 'so', label: 'Order #', render: r => `<a href="#/orders/${r.id}" class="font-medium text-brand-700 hover:underline">${r.soNumber}</a>` },
          { key: 'customer', label: 'Customer', render: r => { const c = Store.find('customers', r.customerId); return c ? escapeHtml(c.companyName) : '—'; } },
          { key: 'value', label: 'Order Value', render: r => fmtMoney(r.orderValue, r.currency) },
          { key: 'delivery', label: 'Delivery Date', render: r => `<span class="${!['Delivered','Closed'].includes(r.status) && r.deliveryDate < todayISO() ? 'text-rose-600 font-medium' : ''}">${fmtDate(r.deliveryDate)}</span>` },
          { key: 'status', label: 'Status', render: r => UI.badge(r.status) },
        ], rows.slice(0, 100), { emptyTitle: 'No sales orders found', emptyMsg: '' })}
      `)}
    `;
    new Chart(document.getElementById('chart-orders-stage'), { type: 'bar', data: {
      labels: Object.keys(byStatus), datasets: [{ label: 'Orders', data: Object.values(byStatus), backgroundColor: '#3b6ff2', borderRadius: 6 }]
    }, options: { plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true, ticks: { precision: 0 } } }, maintainAspectRatio: false } });
    document.getElementById('rep-export-orders').outerHTML = UI.btn('Export CSV', { id: 'btn-exp-orders', icon: UI.icon('download', 14) });
    document.getElementById('btn-exp-orders').onclick = () => UI.exportCSV('orders_execution.csv', rows, [
      { key: 'soNumber', label: 'Order #' },
      { value: r => { const c = Store.find('customers', r.customerId); return c ? c.companyName : ''; }, label: 'Customer' },
      { key: 'orderValue', label: 'Order Value' }, { key: 'deliveryDate', label: 'Delivery Date' }, { key: 'status', label: 'Status' },
    ]);
  },

  paymentsReport(area, db) {
    const totalReceivable = db.invoices.reduce((s,i)=>s+i.balance,0);
    const totalPayable = db.vendor_invoices.reduce((s,i)=>s+i.balance,0);
    area.innerHTML = `
      <div class="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-5">
        ${UI.kpiCard({ label: 'Outstanding Receivables', value: fmtMoney(totalReceivable), sub: `${db.invoices.filter(i=>i.status==='Overdue').length} overdue`, icon: 'dollar', color: 'emerald' })}
        ${UI.kpiCard({ label: 'Outstanding Payables', value: fmtMoney(totalPayable), sub: `${db.vendor_invoices.filter(i=>i.status==='Overdue').length} overdue`, icon: 'truck', color: 'amber' })}
        ${UI.kpiCard({ label: 'Total Invoiced', value: fmtMoney(db.invoices.reduce((s,i)=>s+i.invoiceValue,0)), sub: `${db.invoices.length} invoices`, icon: 'file', color: 'brand' })}
        ${UI.kpiCard({ label: 'Total Collected', value: fmtMoney(db.invoices.reduce((s,i)=>s+i.amountReceived,0)), sub: 'lifetime receipts', icon: 'check', color: 'emerald' })}
      </div>
      <div class="flex justify-end mb-3"><span id="rep-export-pmts"></span></div>
      ${UI.card(`
        ${UI.cardHeader('Overdue Receivables')}
        ${UI.table([
          { key: 'inv', label: 'Invoice #', render: r => r.invoiceNumber },
          { key: 'customer', label: 'Customer', render: r => { const c = Store.find('customers', r.customerId); return c ? `<a href="#/customers/${c.id}" class="text-brand-700 hover:underline">${escapeHtml(c.companyName)}</a>` : '—'; } },
          { key: 'due', label: 'Due Date', render: r => `<span class="text-rose-600 font-medium">${fmtDate(r.dueDate)}</span>` },
          { key: 'days', label: 'Days Overdue', render: r => `<span class="text-rose-600">${daysBetween(r.dueDate, todayISO())}</span>` },
          { key: 'balance', label: 'Balance', render: r => `<span class="font-medium text-rose-600">${fmtMoney(r.balance, r.currency)}</span>` },
        ], db.invoices.filter(i=>i.status==='Overdue'), { emptyTitle: 'No overdue receivables', emptyMsg: 'All customer invoices are within terms.' })}
      `)}
    `;
    document.getElementById('rep-export-pmts').outerHTML = UI.btn('Export Overdue CSV', { id: 'btn-exp-pmts', icon: UI.icon('download', 14) });
    document.getElementById('btn-exp-pmts').onclick = () => UI.exportCSV('overdue_receivables.csv', db.invoices.filter(i=>i.status==='Overdue'), [
      { key: 'invoiceNumber', label: 'Invoice #' },
      { value: r => { const c = Store.find('customers', r.customerId); return c ? c.companyName : ''; }, label: 'Customer' },
      { key: 'dueDate', label: 'Due Date' }, { key: 'balance', label: 'Balance' },
    ]);
  },

  auditTrail(area, db) {
    const s = this.state;
    const entityTypes = [...new Set(db.activity_logs.map(l => l.entityType))].sort();
    let rows = db.activity_logs.filter(l => {
      if (s.auditEntity && l.entityType !== s.auditEntity) return false;
      if (s.auditSearch && !(`${l.entityType} ${l.action} ${l.note || ''}`.toLowerCase().includes(s.auditSearch.toLowerCase()))) return false;
      return true;
    }).slice(0, 200);

    area.innerHTML = `
      ${UI.filterBar('audit-filters', [
        { type: 'search', id: 'f-audit-search', label: 'Search', placeholder: 'Entity, action, note…', value: s.auditSearch },
        { type: 'select', id: 'f-audit-entity', label: 'Entity Type', options: entityTypes.map(e => ({ value: e, label: e })), value: s.auditEntity },
      ])}
      ${UI.card(`
        <div class="text-xs text-ink-400 mb-3">Showing ${rows.length} of ${db.activity_logs.length} activity records (most recent first)</div>
        <div class="space-y-1 max-h-[600px] overflow-y-auto pr-1">
          ${rows.length ? rows.map(l => {
            const u = Store.find('users', l.userId);
            return `<div class="flex items-start gap-3 py-2.5 border-b border-ink-50 last:border-0">
              <div class="w-7 h-7 rounded-full bg-ink-100 flex items-center justify-center shrink-0 text-ink-400">${UI.icon('clock', 14)}</div>
              <div class="min-w-0 flex-1">
                <div class="text-sm text-ink-700"><span class="font-medium">${u ? escapeHtml(u.name) : 'System'}</span> <span class="text-ink-400">${escapeHtml(l.action)}</span> <span class="font-medium">${escapeHtml(l.entityType)}</span> ${l.entityId ? `<span class="text-ink-400">#${escapeHtml(l.entityId)}</span>` : ''}</div>
                ${l.note ? `<div class="text-xs text-ink-500 mt-0.5">${escapeHtml(l.note)}</div>` : ''}
                ${l.field ? `<div class="text-xs text-ink-400 mt-0.5">${escapeHtml(l.field)}: ${escapeHtml(String(l.oldValue ?? '—'))} → ${escapeHtml(String(l.newValue ?? '—'))}</div>` : ''}
              </div>
              <div class="text-xs text-ink-400 shrink-0">${fmtDate(l.timestamp || l.createdAt)}</div>
            </div>`;
          }).join('') : `<div class="text-sm text-ink-400 py-8 text-center">No activity recorded yet.</div>`}
        </div>
      `)}
    `;
    const debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
    document.getElementById('f-audit-search').addEventListener('input', debounce(e => { s.auditSearch = e.target.value; this.renderTab(); }, 250));
    document.getElementById('f-audit-entity').addEventListener('change', e => { s.auditEntity = e.target.value; this.renderTab(); });
  },
};
