/* ============================================================================
   Payment Tracking Module — receivables, payables, cash flow projection
   ========================================================================== */
const Payments = {
  state: { tab: 'receivables', search: '', status: '' },

  render() {
    const content = document.getElementById('page-content');
    const db = Store.load();
    const s = this.state;
    const canWrite = Auth.can('payments', 'w');

    const totalReceivable = db.invoices.reduce((s,i) => s + i.balance, 0);
    const totalPayable = db.vendor_invoices.reduce((s,i) => s + i.balance, 0);
    const overdueRecv = db.invoices.filter(i => i.status === 'Overdue');
    const overduePay = db.vendor_invoices.filter(i => i.status === 'Overdue');
    const receivedThisMonth = db.payments.filter(p => p.date >= todayISO(-30)).reduce((s,p) => s + p.amount, 0);
    const paidThisMonth = db.vendor_payments ? db.vendor_payments.filter(p => p.date >= todayISO(-30)).reduce((s,p) => s + p.amount, 0) : 0;

    content.innerHTML = `
      ${UI.pageHeader('Payment Tracking', 'Customer receivables, vendor payables and cash flow overview',
        UI.btn('Export CSV', { id: 'btn-export-pay', icon: UI.icon('download', 15) })
      )}
      <div class="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-5">
        ${UI.kpiCard({ label: 'Total Receivables', value: fmtMoney(totalReceivable), sub: `${overdueRecv.length} overdue invoice(s)`, icon: 'dollar', color: 'emerald' })}
        ${UI.kpiCard({ label: 'Total Payables', value: fmtMoney(totalPayable), sub: `${overduePay.length} overdue vendor invoice(s)`, icon: 'truck', color: 'amber' })}
        ${UI.kpiCard({ label: 'Received (30 days)', value: fmtMoney(receivedThisMonth), sub: 'customer receipts', icon: 'arrowRight', color: 'indigo' })}
        ${UI.kpiCard({ label: 'Net Cash Position', value: fmtMoney(totalReceivable - totalPayable), sub: 'receivables minus payables', icon: 'chart', color: (totalReceivable - totalPayable) >= 0 ? 'emerald' : 'rose' })}
      </div>
      <div class="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-6">
        ${UI.card(`${UI.cardHeader('Receivables Ageing')}<div class="h-64"><canvas id="chart-receivables-age"></canvas></div>`)}
        ${UI.card(`${UI.cardHeader('Cash Flow Projection (Next 90 Days)')}<div class="h-64"><canvas id="chart-cashflow"></canvas></div>`)}
      </div>
      <div class="flex flex-wrap gap-2 mb-4">
        ${[['receivables','Customer Receivables'],['payables','Vendor Payables']].map(([v,l]) => `
          <button class="pay-tab-btn px-4 py-2 rounded-lg text-sm font-medium border ${s.tab===v ? 'bg-brand-600 text-white border-brand-600' : 'bg-white text-ink-600 border-ink-200 hover:border-brand-300'}" data-tab="${v}">${l}</button>
        `).join('')}
      </div>
      ${UI.filterBar('pay-filters', [
        { type: 'search', id: 'f-search', label: 'Search', placeholder: 'Invoice #, name…', value: s.search },
        { type: 'select', id: 'f-status', label: 'Status', options: s.tab === 'receivables' ? PAYMENT_STATUSES : VENDOR_PAYMENT_STATUSES, value: s.status },
      ])}
      <div id="pay-table-area"></div>
    `;

    this.renderTable();
    this.renderCharts(db);

    const debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
    document.getElementById('f-search').addEventListener('input', debounce(e => { s.search = e.target.value; this.renderTable(); }, 250));
    document.getElementById('f-status').addEventListener('change', e => { s.status = e.target.value; this.renderTable(); });
    content.querySelectorAll('.pay-tab-btn').forEach(b => b.addEventListener('click', () => { s.tab = b.dataset.tab; s.status = ''; this.render(); }));
    document.getElementById('btn-export-pay').onclick = () => this.exportCurrent();
  },

  renderTable() {
    const area = document.getElementById('pay-table-area');
    const db = Store.load();
    const s = this.state;
    const canWrite = Auth.can('payments', 'w');

    if (s.tab === 'receivables') {
      let rows = db.invoices.filter(i => {
        const c = Store.find('customers', i.customerId);
        if (s.search && !(`${i.invoiceNumber} ${c ? c.companyName : ''}`.toLowerCase().includes(s.search.toLowerCase()))) return false;
        if (s.status && i.status !== s.status) return false;
        return true;
      }).sort((a,b) => new Date(a.dueDate) - new Date(b.dueDate));

      area.innerHTML = UI.card(`
        ${UI.table([
          { key: 'inv', label: 'Invoice #', render: r => { const so = Store.find('sales_orders', r.salesOrderId); return `<span class="font-medium text-ink-700">${r.invoiceNumber}</span>${so ? `<div class="text-xs text-ink-400">${so.soNumber}</div>` : ''}`; } },
          { key: 'customer', label: 'Customer', render: r => { const c = Store.find('customers', r.customerId); return c ? `<a href="#/customers/${c.id}" class="font-medium text-brand-700 hover:underline">${escapeHtml(c.companyName)}</a>` : '—'; } },
          { key: 'date', label: 'Invoice Date', render: r => fmtDate(r.invoiceDate) },
          { key: 'due', label: 'Due Date', render: r => `<span class="${r.status==='Overdue' ? 'text-rose-600 font-medium' : ''}">${fmtDate(r.dueDate)}</span>` },
          { key: 'value', label: 'Invoice Value', render: r => fmtMoney(r.invoiceValue, r.currency) },
          { key: 'received', label: 'Received', render: r => `<span class="text-emerald-600 font-medium">${fmtMoney(r.amountReceived, r.currency)}</span>` },
          { key: 'balance', label: 'Balance', render: r => `<span class="${r.balance > 0 ? 'text-rose-600' : 'text-ink-400'} font-medium">${fmtMoney(r.balance, r.currency)}</span>` },
          { key: 'status', label: 'Status', render: r => UI.badge(r.status) },
          { key: 'actions', label: '', cellCls: 'text-right', render: r => canWrite && r.balance > 0 ? `<button class="rec-payment p-1.5 rounded-md text-ink-400 hover:text-emerald-600 hover:bg-emerald-50" data-id="${r.id}" title="Record Payment">${UI.icon('plus',15)}</button>` : '' },
        ], rows, { emptyTitle: 'No invoices found', emptyMsg: 'Customer invoices appear here once sales orders are invoiced.' })}
      `);
      area.querySelectorAll('.rec-payment').forEach(b => b.addEventListener('click', () => this.openRecordPayment(b.dataset.id, 'customer')));
    } else {
      let rows = db.vendor_invoices.filter(i => {
        const v = Store.find('vendors', i.vendorId);
        if (s.search && !(`${i.invoiceNumber} ${v ? v.companyName : ''}`.toLowerCase().includes(s.search.toLowerCase()))) return false;
        if (s.status && i.status !== s.status) return false;
        return true;
      }).sort((a,b) => new Date(a.dueDate) - new Date(b.dueDate));

      area.innerHTML = UI.card(`
        ${UI.table([
          { key: 'inv', label: 'Vendor Invoice #', render: r => { const po = Store.find('purchase_orders', r.purchaseOrderId); return `<span class="font-medium text-ink-700">${r.invoiceNumber}</span>${po ? `<div class="text-xs text-ink-400">${po.poNumber}</div>` : ''}`; } },
          { key: 'vendor', label: 'Vendor', render: r => { const v = Store.find('vendors', r.vendorId); return v ? `<a href="#/vendors/${v.id}" class="font-medium text-brand-700 hover:underline">${escapeHtml(v.companyName)}</a>` : '—'; } },
          { key: 'date', label: 'Invoice Date', render: r => fmtDate(r.invoiceDate) },
          { key: 'due', label: 'Due Date', render: r => `<span class="${r.status==='Overdue' ? 'text-rose-600 font-medium' : ''}">${fmtDate(r.dueDate)}</span>` },
          { key: 'value', label: 'Payable', render: r => fmtMoney(r.amountPayable, r.currency) },
          { key: 'paid', label: 'Paid', render: r => `<span class="text-emerald-600 font-medium">${fmtMoney(r.paidAmount, r.currency)}</span>` },
          { key: 'balance', label: 'Balance', render: r => `<span class="${r.balance > 0 ? 'text-rose-600' : 'text-ink-400'} font-medium">${fmtMoney(r.balance, r.currency)}</span>` },
          { key: 'status', label: 'Status', render: r => UI.badge(r.status) },
          { key: 'actions', label: '', cellCls: 'text-right', render: r => canWrite && r.balance > 0 ? `<button class="rec-payment p-1.5 rounded-md text-ink-400 hover:text-emerald-600 hover:bg-emerald-50" data-id="${r.id}" title="Record Payment">${UI.icon('plus',15)}</button>` : '' },
        ], rows, { emptyTitle: 'No vendor invoices found', emptyMsg: 'Vendor invoices appear here once purchase orders are billed by vendors.' })}
      `);
      area.querySelectorAll('.rec-payment').forEach(b => b.addEventListener('click', () => this.openRecordPayment(b.dataset.id, 'vendor')));
    }
  },

  openRecordPayment(invId, kind) {
    const db = Store.load();
    const inv = kind === 'customer' ? Store.find('invoices', invId) : Store.find('vendor_invoices', invId);
    const party = kind === 'customer' ? Store.find('customers', inv.customerId) : Store.find('vendors', inv.vendorId);
    const balance = kind === 'customer' ? inv.balance : inv.balance;
    UI.openModal(`Record ${kind === 'customer' ? 'Receipt' : 'Payment'}`, `
      <p class="text-sm text-ink-600 mb-4">${kind === 'customer' ? 'Recording receipt from' : 'Recording payment to'} <strong>${escapeHtml(party ? party.companyName : '')}</strong> against invoice <strong>${inv.invoiceNumber}</strong>. Outstanding balance: <strong>${fmtMoney(balance, inv.currency)}</strong></p>
      <form id="pay-form" class="grid grid-cols-1 sm:grid-cols-2 gap-4">
        ${UI.field('Amount', UI.input('pf-amount', 'number', balance), { required: true })}
        ${UI.field('Date', UI.input('pf-date', 'date', todayISO()))}
        ${UI.field('Mode', UI.select('pf-mode', ['Bank Transfer','LC Negotiation','Cheque','Cash','Wire Transfer']))}
        ${UI.field('Reference / Notes', UI.input('pf-ref'))}
      </form>
      <div class="flex justify-end gap-2 mt-6 pt-4 border-t border-ink-100">${UI.btn('Cancel', { id: 'pf-cancel' })}${UI.btn('Record', { id: 'pf-save', variant: 'primary' })}</div>
    `, { width: 'max-w-lg' });
    document.getElementById('pf-cancel').onclick = UI.closeModal;
    document.getElementById('pf-save').onclick = () => {
      const amount = +document.getElementById('pf-amount').value;
      if (!amount || amount <= 0) { UI.toast('Please enter a valid amount', 'error'); return; }
      const user = Auth.currentUser();
      const date = document.getElementById('pf-date').value;
      const mode = document.getElementById('pf-mode').value;
      const ref = document.getElementById('pf-ref').value.trim();

      if (kind === 'customer') {
        db.payments.push({ id: uid('PMT'), invoiceId: inv.invoiceNumber, amount, date, mode, reference: ref, recordedBy: user.id });
        inv.amountReceived += amount;
        inv.balance = Math.max(0, inv.invoiceValue - inv.amountReceived);
        inv.status = inv.balance === 0 ? 'Received' : (inv.dueDate < todayISO() ? 'Overdue' : 'Part Received');
        logActivity('invoice', inv.id, 'payment_recorded', 'amountReceived', inv.amountReceived - amount, inv.amountReceived, `Receipt of ${fmtMoney(amount, inv.currency)} recorded`);
      } else {
        db.vendor_payments = db.vendor_payments || [];
        db.vendor_payments.push({ id: uid('VPMT'), vendorInvoiceId: inv.invoiceNumber, amount, date, mode, reference: ref, recordedBy: user.id });
        inv.paidAmount += amount;
        inv.balance = Math.max(0, inv.amountPayable - inv.paidAmount);
        inv.status = inv.balance === 0 ? 'Paid' : (inv.dueDate < todayISO() ? 'Overdue' : 'Part Paid');
        logActivity('vendor_invoice', inv.id, 'payment_recorded', 'paidAmount', inv.paidAmount - amount, inv.paidAmount, `Payment of ${fmtMoney(amount, inv.currency)} recorded`);
      }
      Store.save();
      UI.closeModal();
      UI.toast(`${kind === 'customer' ? 'Receipt' : 'Payment'} of ${fmtMoney(amount)} recorded`);
      this.render();
    };
  },

  renderCharts(db) {
    const buckets = { 'Current': 0, '1-30 days': 0, '31-60 days': 0, '61-90 days': 0, '90+ days': 0 };
    db.invoices.filter(i => i.balance > 0).forEach(i => {
      const days = daysBetween(i.dueDate, todayISO());
      if (i.dueDate >= todayISO()) buckets['Current'] += i.balance;
      else if (days <= 30) buckets['1-30 days'] += i.balance;
      else if (days <= 60) buckets['31-60 days'] += i.balance;
      else if (days <= 90) buckets['61-90 days'] += i.balance;
      else buckets['90+ days'] += i.balance;
    });
    const ctx1 = document.getElementById('chart-receivables-age');
    if (ctx1) {
      new Chart(ctx1, { type: 'bar', data: {
        labels: Object.keys(buckets), datasets: [{ label: 'Outstanding', data: Object.values(buckets), backgroundColor: ['#10b981','#3b6ff2','#f59e0b','#fb7185','#ef4444'], borderRadius: 6 }]
      }, options: { plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true } }, maintainAspectRatio: false } });
    }

    // simple cash flow projection: incoming = open invoice balances by due date bucket (next 30/60/90), outgoing = vendor balances
    const horizon = [30, 60, 90];
    const incoming = horizon.map((h, idx) => db.invoices.filter(i => i.balance > 0 && daysBetween(todayISO(), i.dueDate) <= h && daysBetween(todayISO(), i.dueDate) > (horizon[idx-1] || -9999)).reduce((s,i)=>s+i.balance,0));
    const outgoing = horizon.map((h, idx) => db.vendor_invoices.filter(i => i.balance > 0 && daysBetween(todayISO(), i.dueDate) <= h && daysBetween(todayISO(), i.dueDate) > (horizon[idx-1] || -9999)).reduce((s,i)=>s+i.balance,0));
    const ctx2 = document.getElementById('chart-cashflow');
    if (ctx2) {
      new Chart(ctx2, { type: 'bar', data: {
        labels: ['Next 30 days','31-60 days','61-90 days'],
        datasets: [
          { label: 'Expected Inflow', data: incoming, backgroundColor: '#10b981', borderRadius: 6 },
          { label: 'Expected Outflow', data: outgoing, backgroundColor: '#f59e0b', borderRadius: 6 },
        ]
      }, options: { plugins: { legend: { position: 'bottom', labels: { boxWidth: 12, font: { size: 11 } } } }, scales: { y: { beginAtZero: true } }, maintainAspectRatio: false } });
    }
  },

  exportCurrent() {
    const db = Store.load();
    const s = this.state;
    if (s.tab === 'receivables') {
      UI.exportCSV('receivables.csv', db.invoices, [
        { key: 'invoiceNumber', label: 'Invoice #' },
        { value: r => { const c = Store.find('customers', r.customerId); return c ? c.companyName : ''; }, label: 'Customer' },
        { key: 'invoiceDate', label: 'Invoice Date' }, { key: 'dueDate', label: 'Due Date' },
        { key: 'invoiceValue', label: 'Invoice Value' }, { key: 'amountReceived', label: 'Received' },
        { key: 'balance', label: 'Balance' }, { key: 'status', label: 'Status' },
      ]);
    } else {
      UI.exportCSV('payables.csv', db.vendor_invoices, [
        { key: 'invoiceNumber', label: 'Invoice #' },
        { value: r => { const v = Store.find('vendors', r.vendorId); return v ? v.companyName : ''; }, label: 'Vendor' },
        { key: 'invoiceDate', label: 'Invoice Date' }, { key: 'dueDate', label: 'Due Date' },
        { key: 'amountPayable', label: 'Payable' }, { key: 'paidAmount', label: 'Paid' },
        { key: 'balance', label: 'Balance' }, { key: 'status', label: 'Status' },
      ]);
    }
  },
};
