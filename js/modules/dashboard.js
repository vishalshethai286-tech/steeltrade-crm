/* ============================================================================
   Dashboard module — role-based dashboards
   ========================================================================== */
const Dashboard = {
  charts: [],

  render() {
    this.charts.forEach(c => c.destroy());
    this.charts = [];
    const user = Auth.currentUser();
    const content = document.getElementById('page-content');
    const db = Store.load();

    const monthStart = new Date(); monthStart.setDate(1); monthStart.setHours(0,0,0,0);
    const isThisMonth = (iso) => iso && new Date(iso) >= monthStart;

    let html = UI.pageHeader(`Welcome back, ${user.name.split(' ')[0]}`, `${user.role} Dashboard · ${new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}`);

    if (user.role === 'Sales') html += this.salesDashboard(db, user, isThisMonth);
    else if (user.role === 'Purchase') html += this.purchaseDashboard(db, user);
    else if (user.role === 'Execution') html += this.executionDashboard(db, user);
    else if (user.role === 'Accounts') html += this.accountsDashboard(db, user);
    else html += this.managementDashboard(db, user, isThisMonth); // Admin, Management, Estimation

    content.innerHTML = `<div id="dash-wrap">${html}</div>`;
    this.bindCharts(db, user);
  },

  /* ---------------- Management Dashboard ---------------- */
  managementDashboard(db, user, isThisMonth) {
    const rfqsThisMonth = db.rfqs.filter(r => isThisMonth(r.createdAt));
    const rfqValue = db.estimations.reduce((s, e) => s + (e.sellingPrice || 0), 0);
    const quoValue = db.quotations.reduce((s, q) => s + (q.value || 0), 0);
    const ordersWon = db.sales_orders.length;
    const wonQuotes = db.quotations.filter(q => q.status === 'Won').length;
    const totalQuotes = db.quotations.length || 1;
    const conversion = Math.round(wonQuotes / totalQuotes * 100);
    const grossProfit = db.estimations.reduce((s, e) => s + (e.grossProfit || 0), 0);
    const pendingFollowups = db.follow_ups.filter(f => f.status === 'Pending').length;
    const overduePayments = db.invoices.filter(i => i.status === 'Overdue').length;

    const topCustomers = [...db.customers].sort((a, b) => (b.totalOrderValue || 0) - (a.totalOrderValue || 0)).slice(0, 5);
    const topVendors = [...db.vendors].sort((a, b) => (b.deliveryRating + b.priceRating + b.qualityRating) - (a.deliveryRating + a.priceRating + a.qualityRating)).slice(0, 5);

    const productCount = {};
    db.rfq_items.forEach(it => { productCount[it.product] = (productCount[it.product] || 0) + 1; });
    const topProducts = Object.entries(productCount).sort((a,b) => b[1]-a[1]).slice(0, 5);

    const lostByReason = {};
    db.lost_records.forEach(l => { lostByReason[l.reason] = (lostByReason[l.reason] || 0) + 1; });

    return `
    <div class="grid grid-cols-2 lg:grid-cols-4 gap-3 lg:gap-4 mb-6">
      ${UI.kpiCard({ label: 'RFQs This Month', value: rfqsThisMonth.length, sub: `${db.rfqs.length} total RFQs`, icon: 'file', color: 'brand' })}
      ${UI.kpiCard({ label: 'Quotation Value', value: fmtMoney(quoValue), sub: `${db.quotations.length} quotations`, icon: 'clipboard', color: 'indigo' })}
      ${UI.kpiCard({ label: 'Orders Received', value: ordersWon, sub: fmtMoney(db.sales_orders.reduce((s,o)=>s+o.orderValue,0)), icon: 'package', color: 'emerald' })}
      ${UI.kpiCard({ label: 'Conversion Rate', value: conversion + '%', sub: `${wonQuotes} won of ${totalQuotes} quotes`, icon: 'target', color: 'amber' })}
      ${UI.kpiCard({ label: 'Gross Profit', value: fmtMoney(grossProfit), sub: 'across active estimations', icon: 'dollar', color: 'emerald' })}
      ${UI.kpiCard({ label: 'Estimated RFQ Value', value: fmtMoney(rfqValue), sub: 'total selling price estimated', icon: 'chart', color: 'brand' })}
      ${UI.kpiCard({ label: 'Pending Follow-Ups', value: pendingFollowups, sub: 'require action', icon: 'bell', color: 'amber' })}
      ${UI.kpiCard({ label: 'Overdue Payments', value: overduePayments, sub: 'invoices past due date', icon: 'alert', color: 'rose' })}
    </div>
    <div class="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-6">
      ${UI.card(`${UI.cardHeader('RFQ Status Pipeline')}<div class="p-5"><canvas id="chart-rfq-pipeline" height="220"></canvas></div>`, 'lg:col-span-2')}
      ${UI.card(`${UI.cardHeader('Lost Reasons')}<div class="p-5">${Object.keys(lostByReason).length ? '<canvas id="chart-lost-reasons" height="220"></canvas>' : UI.emptyState('No lost records', 'No lost enquiries recorded yet.')}</div>`)}
    </div>
    <div class="grid grid-cols-1 lg:grid-cols-3 gap-4">
      ${UI.card(`${UI.cardHeader('Top Customers by Order Value')}
        <div class="divide-y divide-ink-100">${topCustomers.map((c,i) => `
          <a href="#/customers/${c.id}" class="flex items-center gap-3 px-5 py-3 hover:bg-ink-50">
            <span class="text-xs font-bold text-ink-400 w-5">${i+1}</span>
            ${UI.avatar(c.companyName, '#3b6ff2', 30)}
            <div class="min-w-0 flex-1"><div class="text-sm font-medium text-ink-800 truncate">${escapeHtml(c.companyName)}</div><div class="text-xs text-ink-400">${escapeHtml(c.country)}</div></div>
            <div class="text-sm font-semibold text-ink-700">${fmtMoney(c.totalOrderValue)}</div>
          </a>`).join('') || UI.emptyState('No data', 'No customer order data yet.')}
        </div>`)}
      ${UI.card(`${UI.cardHeader('Top Vendors (Performance)')}
        <div class="divide-y divide-ink-100">${topVendors.map((v,i) => `
          <a href="#/vendors/${v.id}" class="flex items-center gap-3 px-5 py-3 hover:bg-ink-50">
            <span class="text-xs font-bold text-ink-400 w-5">${i+1}</span>
            ${UI.avatar(v.vendorName, '#0f766e', 30)}
            <div class="min-w-0 flex-1"><div class="text-sm font-medium text-ink-800 truncate">${escapeHtml(v.vendorName)}</div><div class="text-xs text-ink-400">${escapeHtml(v.vendorType)}</div></div>
            ${UI.ratingStars(Math.round((v.deliveryRating+v.priceRating+v.qualityRating)/3))}
          </a>`).join('')}
        </div>`)}
      ${UI.card(`${UI.cardHeader('Top Products by RFQ Frequency')}
        <div class="divide-y divide-ink-100">${topProducts.map(([p,c],i) => `
          <div class="flex items-center gap-3 px-5 py-3">
            <span class="text-xs font-bold text-ink-400 w-5">${i+1}</span>
            <div class="min-w-0 flex-1 text-sm font-medium text-ink-800 truncate">${escapeHtml(p)}</div>
            <span class="text-xs font-semibold px-2 py-0.5 rounded-full bg-brand-50 text-brand-700">${c} RFQs</span>
          </div>`).join('')}
        </div>`)}
    </div>`;
  },

  /* ---------------- Sales Dashboard ---------------- */
  salesDashboard(db, user, isThisMonth) {
    const myRfqs = db.rfqs.filter(r => r.assignedSales === user.id);
    const myQuotes = db.quotations.filter(q => q.createdBy === user.id);
    const submitted = myQuotes.filter(q => ['Submitted','Revised','Under Negotiation','Won','Lost'].includes(q.status));
    const myFollowups = db.follow_ups.filter(f => f.assignedTo === user.id);
    const dueFollowups = myFollowups.filter(f => f.status === 'Pending' && new Date(f.dueDate) <= new Date(todayISO(2)));
    const won = myQuotes.filter(q => q.status === 'Won');
    const lost = db.lost_records.filter(l => l.salesPersonId === user.id);
    const myCustomers = db.customers.filter(c => c.assignedTo === user.id);
    const dormant = myCustomers.filter(c => c.lastRfqDate && daysBetween(c.lastRfqDate, todayISO()) > 90);

    return `
    <div class="grid grid-cols-2 lg:grid-cols-4 gap-3 lg:gap-4 mb-6">
      ${UI.kpiCard({ label: 'RFQs Assigned', value: myRfqs.length, sub: `${myRfqs.filter(r=>isThisMonth(r.createdAt)).length} this month`, icon: 'file', color: 'brand' })}
      ${UI.kpiCard({ label: 'Quotations Submitted', value: submitted.length, sub: fmtMoney(submitted.reduce((s,q)=>s+q.value,0)), icon: 'clipboard', color: 'indigo' })}
      ${UI.kpiCard({ label: 'Follow-Ups Due', value: dueFollowups.length, sub: 'within next 2 days', icon: 'bell', color: 'amber' })}
      ${UI.kpiCard({ label: 'Orders Won', value: won.length, sub: fmtMoney(won.reduce((s,q)=>s+q.value,0)), icon: 'package', color: 'emerald' })}
      ${UI.kpiCard({ label: 'Lost Enquiries', value: lost.length, sub: 'this period', icon: 'alert', color: 'rose' })}
      ${UI.kpiCard({ label: 'My Customers', value: myCustomers.length, sub: `${myCustomers.filter(c=>c.customerType==='Current').length} active accounts`, icon: 'building', color: 'brand' })}
      ${UI.kpiCard({ label: 'Dormant Customers', value: dormant.length, sub: 'no RFQ in 90+ days', icon: 'clock', color: 'amber' })}
      ${UI.kpiCard({ label: 'Win Rate', value: (myQuotes.length ? Math.round(won.length/myQuotes.length*100) : 0) + '%', sub: `${won.length} of ${myQuotes.length} quotes`, icon: 'target', color: 'emerald' })}
    </div>
    <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
      ${UI.card(`${UI.cardHeader('My RFQ Pipeline', `<a href="#/rfqs" class="text-xs text-brand-600 font-medium hover:underline">View all →</a>`)}
        <div class="divide-y divide-ink-100">${myRfqs.slice(0,6).map(r => {
          const c = Store.find('customers', r.customerId);
          return `<a href="#/rfqs/${r.id}" class="flex items-center gap-3 px-5 py-3 hover:bg-ink-50">
            <div class="min-w-0 flex-1"><div class="text-sm font-medium text-ink-800">${r.rfqNumber}</div><div class="text-xs text-ink-400 truncate">${c ? escapeHtml(c.companyName) : ''}</div></div>
            ${UI.badge(r.priority)}${UI.badge(r.status)}
          </a>`;
        }).join('') || UI.emptyState('No RFQs', 'No RFQs are currently assigned to you.')}</div>`)}
      ${UI.card(`${UI.cardHeader('Upcoming & Overdue Follow-Ups', `<a href="#/followups" class="text-xs text-brand-600 font-medium hover:underline">View all →</a>`)}
        <div class="divide-y divide-ink-100">${myFollowups.filter(f=>f.status==='Pending').sort((a,b)=>new Date(a.dueDate)-new Date(b.dueDate)).slice(0,6).map(f => {
          const c = Store.find('customers', f.customerId);
          const overdue = new Date(f.dueDate) < new Date(todayISO());
          return `<a href="#/followups" class="flex items-center gap-3 px-5 py-3 hover:bg-ink-50">
            <div class="w-9 h-9 rounded-lg ${overdue ? 'bg-rose-50 text-rose-600' : 'bg-amber-50 text-amber-600'} flex items-center justify-center shrink-0">${UI.icon('bell',16)}</div>
            <div class="min-w-0 flex-1"><div class="text-sm font-medium text-ink-800 truncate">${escapeHtml(f.type)} — ${c ? escapeHtml(c.companyName) : ''}</div><div class="text-xs ${overdue ? 'text-rose-500 font-medium' : 'text-ink-400'}">${overdue ? 'Overdue · ' : 'Due '}${fmtDate(f.dueDate)}</div></div>
            ${UI.badge(f.mode)}
          </a>`;
        }).join('') || UI.emptyState('All caught up', 'No pending follow-ups at the moment.')}</div>`)}
    </div>`;
  },

  /* ---------------- Purchase Dashboard ---------------- */
  purchaseDashboard(db) {
    const pending = db.vendor_enquiries.filter(e => e.status === 'Pending');
    const responded = db.vendor_enquiries.filter(e => e.status === 'Responded');
    const noResponse = db.vendor_enquiries.filter(e => e.status === 'No Response');
    const delayed = db.vendor_enquiries.filter(e => e.status === 'Pending' && daysBetween(e.sentDate, todayISO()) > 7);

    // best vendor pricing per product category (cheapest quote)
    const byVendor = {};
    db.vendor_quotes.forEach(q => {
      const v = Store.find('vendors', q.vendorId);
      if (!v) return;
      if (!byVendor[v.id] || byVendor[v.id].quotedPrice > q.quotedPrice) byVendor[v.id] = { vendor: v, ...q };
    });
    const bestVendors = Object.values(byVendor).sort((a,b) => a.quotedPrice - b.quotedPrice).slice(0, 6);

    return `
    <div class="grid grid-cols-2 lg:grid-cols-4 gap-3 lg:gap-4 mb-6">
      ${UI.kpiCard({ label: 'Vendor Enquiries Pending', value: pending.length, sub: `${db.vendor_enquiries.length} total sent`, icon: 'file', color: 'amber' })}
      ${UI.kpiCard({ label: 'Vendor Quotes Received', value: responded.length, sub: `${db.vendor_quotes.length} quotes logged`, icon: 'clipboard', color: 'emerald' })}
      ${UI.kpiCard({ label: 'Delayed Responses', value: delayed.length, sub: 'pending > 7 days', icon: 'clock', color: 'rose' })}
      ${UI.kpiCard({ label: 'No Response', value: noResponse.length, sub: 'vendors unresponsive', icon: 'alert', color: 'ink' })}
    </div>
    <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
      ${UI.card(`${UI.cardHeader('Best Vendor Pricing (Lowest Quotes)')}
        <div class="divide-y divide-ink-100">${bestVendors.map(b => `
          <a href="#/vendors/${b.vendor.id}" class="flex items-center gap-3 px-5 py-3 hover:bg-ink-50">
            ${UI.avatar(b.vendor.vendorName, '#0f766e', 32)}
            <div class="min-w-0 flex-1"><div class="text-sm font-medium text-ink-800 truncate">${escapeHtml(b.vendor.vendorName)}</div><div class="text-xs text-ink-400">${escapeHtml(b.vendor.country)} · Lead time ${b.leadTimeWeeks} wks</div></div>
            <div class="text-sm font-semibold text-ink-700">${fmtMoney(b.quotedPrice, b.currency)}</div>
          </a>`).join('') || UI.emptyState('No quotes yet', 'No vendor quotes have been received yet.')}
        </div>`)}
      ${UI.card(`${UI.cardHeader('Vendor Enquiries Awaiting Response')}
        <div class="divide-y divide-ink-100">${pending.slice(0,8).map(e => {
          const v = Store.find('vendors', e.vendorId);
          const rfq = Store.find('rfqs', e.rfqId);
          const days = daysBetween(e.sentDate, todayISO());
          return `<a href="#/rfqs/${e.rfqId}" class="flex items-center gap-3 px-5 py-3 hover:bg-ink-50">
            <div class="w-9 h-9 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">${UI.icon('truck',16)}</div>
            <div class="min-w-0 flex-1"><div class="text-sm font-medium text-ink-800 truncate">${v ? escapeHtml(v.vendorName) : ''}</div><div class="text-xs text-ink-400">${rfq ? rfq.rfqNumber : ''} · sent ${fmtDate(e.sentDate)}</div></div>
            ${UI.badge(days > 7 ? 'Overdue' : 'Pending')}
          </a>`;
        }).join('') || UI.emptyState('All responded', 'No pending vendor enquiries.')}</div>`)}
    </div>`;
  },

  /* ---------------- Execution Dashboard ---------------- */
  executionDashboard(db) {
    const activeOrders = db.sales_orders.filter(o => o.status !== 'Closed' && o.status !== 'Delivered');
    const delayed = activeOrders.filter(o => new Date(o.deliveryDate) < new Date(todayISO()));
    const inspectionPending = db.execution_tasks.filter(t => t.task === 'Pre-shipment Inspection' && t.status !== 'Completed');
    const dispatchPending = db.execution_tasks.filter(t => t.task.includes('Dispatch') && t.status !== 'Completed');
    const docsPending = db.sales_orders.filter(o => {
      const docCount = db.documents.filter(d => d.salesOrderId === o.id).length;
      return docCount < 3 && o.status !== 'Closed';
    });

    return `
    <div class="grid grid-cols-2 lg:grid-cols-4 gap-3 lg:gap-4 mb-6">
      ${UI.kpiCard({ label: 'Orders Under Execution', value: activeOrders.length, sub: `${db.sales_orders.length} total orders`, icon: 'package', color: 'brand' })}
      ${UI.kpiCard({ label: 'Delayed Orders', value: delayed.length, sub: 'past delivery date', icon: 'alert', color: 'rose' })}
      ${UI.kpiCard({ label: 'Inspection Pending', value: inspectionPending.length, sub: 'pre-shipment checks', icon: 'eye', color: 'amber' })}
      ${UI.kpiCard({ label: 'Dispatch Pending', value: dispatchPending.length, sub: 'awaiting shipment booking', icon: 'truck', color: 'amber' })}
    </div>
    ${UI.card(`${UI.cardHeader('Orders In Execution')}
      ${UI.table([
        { key: 'so', label: 'Sales Order', render: r => `<a href="#/orders/${r.id}" class="font-medium text-brand-700 hover:underline">${r.soNumber}</a>` },
        { key: 'cust', label: 'Customer', render: r => { const c = Store.find('customers', r.customerId); return c ? escapeHtml(c.companyName) : '—'; } },
        { key: 'status', label: 'Status', render: r => UI.badge(r.status) },
        { key: 'delivery', label: 'Delivery Date', render: r => `<span class="${new Date(r.deliveryDate) < new Date(todayISO()) && r.status !== 'Delivered' && r.status !== 'Closed' ? 'text-rose-600 font-medium' : ''}">${fmtDate(r.deliveryDate)}</span>` },
        { key: 'docs', label: 'Documents', render: r => `${db.documents.filter(d=>d.salesOrderId===r.id).length} / ${EXEC_DOC_TYPES.length}` },
        { key: 'value', label: 'Order Value', render: r => fmtMoney(r.orderValue, r.currency) },
      ], activeOrders.slice(0, 12), { emptyTitle: 'No active orders', emptyMsg: 'There are currently no orders under execution.' })}
    `)}
    `;
  },

  /* ---------------- Accounts Dashboard ---------------- */
  accountsDashboard(db) {
    const receivable = db.invoices.reduce((s, i) => s + i.balance, 0);
    const payable = db.vendor_invoices.reduce((s, i) => s + i.balance, 0);
    const overdueInv = db.invoices.filter(i => i.status === 'Overdue');
    const overdueVendorInv = db.vendor_invoices.filter(i => i.status === 'Overdue');
    const paymentFollowups = db.follow_ups.filter(f => f.type === 'Payment Follow-up' && f.status === 'Pending');

    return `
    <div class="grid grid-cols-2 lg:grid-cols-4 gap-3 lg:gap-4 mb-6">
      ${UI.kpiCard({ label: 'Receivables', value: fmtMoney(receivable), sub: `${db.invoices.length} customer invoices`, icon: 'dollar', color: 'emerald' })}
      ${UI.kpiCard({ label: 'Payables', value: fmtMoney(payable), sub: `${db.vendor_invoices.length} vendor invoices`, icon: 'dollar', color: 'rose' })}
      ${UI.kpiCard({ label: 'Overdue Customer Invoices', value: overdueInv.length, sub: fmtMoney(overdueInv.reduce((s,i)=>s+i.balance,0)), icon: 'alert', color: 'rose' })}
      ${UI.kpiCard({ label: 'Overdue Vendor Invoices', value: overdueVendorInv.length, sub: fmtMoney(overdueVendorInv.reduce((s,i)=>s+i.balance,0)), icon: 'alert', color: 'amber' })}
    </div>
    <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
      ${UI.card(`${UI.cardHeader('Customer Receivables — Outstanding', `<a href="#/payments" class="text-xs text-brand-600 font-medium hover:underline">View all →</a>`)}
        ${UI.table([
          { key: 'inv', label: 'Invoice #', render: r => r.invoiceNumber },
          { key: 'cust', label: 'Customer', render: r => { const c = Store.find('customers', r.customerId); return c ? escapeHtml(c.companyName) : '—'; } },
          { key: 'due', label: 'Due Date', render: r => fmtDate(r.dueDate) },
          { key: 'bal', label: 'Balance', render: r => `<span class="font-medium">${fmtMoney(r.balance, r.currency)}</span>` },
          { key: 'status', label: 'Status', render: r => UI.badge(r.status) },
        ], db.invoices.filter(i => i.balance > 0).sort((a,b)=>new Date(a.dueDate)-new Date(b.dueDate)).slice(0,8), { emptyTitle: 'No outstanding receivables', emptyMsg: 'All customer invoices are settled.' })}
      `)}
      ${UI.card(`${UI.cardHeader('Pending Payment Follow-Ups')}
        <div class="divide-y divide-ink-100">${paymentFollowups.slice(0,8).map(f => {
          const c = Store.find('customers', f.customerId);
          return `<div class="flex items-center gap-3 px-5 py-3">
            <div class="w-9 h-9 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">${UI.icon('dollar',16)}</div>
            <div class="min-w-0 flex-1"><div class="text-sm font-medium text-ink-800 truncate">${c ? escapeHtml(c.companyName) : ''}</div><div class="text-xs text-ink-400">Due ${fmtDate(f.dueDate)} · ${escapeHtml(f.mode)}</div></div>
            ${UI.badge(f.status)}
          </div>`;
        }).join('') || UI.emptyState('No payment follow-ups', 'No pending payment follow-ups currently.')}</div>`)}
    </div>`;
  },

  bindCharts(db) {
    const pipelineEl = document.getElementById('chart-rfq-pipeline');
    if (pipelineEl) {
      const counts = RFQ_STATUSES.map(s => db.rfqs.filter(r => r.status === s).length);
      this.charts.push(new Chart(pipelineEl, {
        type: 'bar',
        data: { labels: RFQ_STATUSES, datasets: [{ label: 'RFQs', data: counts, backgroundColor: '#3b6ff2', borderRadius: 6, maxBarThickness: 36 }] },
        options: { responsive: true, plugins: { legend: { display: false } }, scales: { x: { ticks: { font: { size: 10 } }, grid: { display: false } }, y: { beginAtZero: true, ticks: { precision: 0 } } } }
      }));
    }
    const lostEl = document.getElementById('chart-lost-reasons');
    if (lostEl) {
      const counts = {};
      db.lost_records.forEach(l => counts[l.reason] = (counts[l.reason]||0)+1);
      this.charts.push(new Chart(lostEl, {
        type: 'doughnut',
        data: { labels: Object.keys(counts), datasets: [{ data: Object.values(counts), backgroundColor: ['#3b6ff2','#0f766e','#b45309','#7c3aed','#be123c','#0369a1','#15803d','#a21caf','#ea580c','#475569'] }] },
        options: { responsive: true, plugins: { legend: { position: 'bottom', labels: { boxWidth: 10, font: { size: 10 } } } } }
      }));
    }
  },
};
