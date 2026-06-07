/* ============================================================================
   Sales Orders + Execution / Order Tracking modules
   ========================================================================== */
const Orders = {
  state: { page: 1, pageSize: 10, search: '', status: '' },

  render(parts) {
    if (parts && parts[0]) return this.renderDetail(parts[0]);
    this.renderList();
  },

  renderList() {
    const content = document.getElementById('page-content');
    const db = Store.load();
    const s = this.state;

    let rows = db.sales_orders.filter(o => {
      const cust = Store.find('customers', o.customerId);
      if (s.search && !(`${o.soNumber} ${o.customerPO} ${cust ? cust.companyName : ''}`.toLowerCase().includes(s.search.toLowerCase()))) return false;
      if (s.status && o.status !== s.status) return false;
      return true;
    }).sort((a,b) => new Date(b.createdAt) - new Date(a.createdAt));

    const totalPages = Math.max(1, Math.ceil(rows.length / s.pageSize));
    s.page = Math.min(s.page, totalPages);
    const pageRows = rows.slice((s.page - 1) * s.pageSize, s.page * s.pageSize);
    const totalValue = db.sales_orders.reduce((s,o)=>s+o.orderValue,0);
    const overdueDeliveries = db.sales_orders.filter(o => o.status !== 'Delivered' && o.status !== 'Closed' && o.deliveryDate < todayISO());

    content.innerHTML = `
      ${UI.pageHeader('Sales Orders', `${db.sales_orders.length} orders · ${fmtMoney(totalValue)} total order value`,
        UI.btn('Export CSV', { id: 'btn-export-orders', icon: UI.icon('download', 15) })
      )}
      <div class="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-5">
        ${UI.kpiCard({ label: 'Total Orders', value: db.sales_orders.length, sub: fmtMoney(totalValue), icon: 'package', color: 'brand' })}
        ${UI.kpiCard({ label: 'In Progress', value: db.sales_orders.filter(o=>!['Delivered','Closed'].includes(o.status)).length, sub: 'active execution', icon: 'clock', color: 'indigo' })}
        ${UI.kpiCard({ label: 'Delivered / Closed', value: db.sales_orders.filter(o=>['Delivered','Closed'].includes(o.status)).length, sub: 'completed orders', icon: 'check', color: 'emerald' })}
        ${UI.kpiCard({ label: 'Delivery Overdue', value: overdueDeliveries.length, sub: 'past expected delivery date', icon: 'alert', color: 'rose' })}
      </div>
      ${UI.filterBar('so-filters', [
        { type: 'search', id: 'f-search', label: 'Search', placeholder: 'Order #, PO #, customer…', value: s.search },
        { type: 'select', id: 'f-status', label: 'Status', options: SO_STATUSES, value: s.status },
      ])}
      ${UI.card(`
        ${UI.table([
          { key: 'so', label: 'Sales Order', render: r => `<a href="#/orders/${r.id}" class="font-medium text-brand-700 hover:underline">${r.soNumber}</a><div class="text-xs text-ink-400">PO: ${escapeHtml(r.customerPO)} · ${fmtDate(r.poDate)}</div>` },
          { key: 'customer', label: 'Customer', render: r => { const c = Store.find('customers', r.customerId); return c ? `<a href="#/customers/${c.id}" class="hover:text-brand-700">${escapeHtml(c.companyName)}</a>` : '—'; } },
          { key: 'value', label: 'Order Value', render: r => `<span class="font-medium">${fmtMoney(r.orderValue, r.currency)}</span>` },
          { key: 'delivery', label: 'Expected Delivery', render: r => `<span class="${!['Delivered','Closed'].includes(r.status) && r.deliveryDate < todayISO() ? 'text-rose-600 font-medium' : ''}">${fmtDate(r.deliveryDate)}</span>` },
          { key: 'status', label: 'Status', render: r => UI.badge(r.status) },
          { key: 'actions', label: '', cellCls: 'text-right', render: r => `<a href="#/orders/${r.id}" class="p-1.5 inline-block rounded-md text-ink-400 hover:text-brand-600 hover:bg-brand-50" title="View">${UI.icon('eye',15)}</a>` },
        ], pageRows, { emptyTitle: 'No sales orders yet', emptyMsg: 'Sales orders are created when a quotation is marked as Won.' })}
        ${UI.pagination(s.page, totalPages, 'so')}
      `)}
    `;

    const debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
    document.getElementById('f-search').addEventListener('input', debounce(e => { s.search = e.target.value; s.page = 1; this.renderList(); }, 250));
    document.getElementById('f-status').addEventListener('change', e => { s.status = e.target.value; s.page = 1; this.renderList(); });
    content.querySelectorAll('.so-page-btn').forEach(b => b.addEventListener('click', () => { s.page = +b.dataset.page; this.renderList(); }));
    document.getElementById('btn-export-orders').onclick = () => UI.exportCSV('sales_orders.csv', rows, [
      { key: 'soNumber', label: 'Order #' }, { key: 'customerPO', label: 'Customer PO' },
      { value: r => { const c = Store.find('customers', r.customerId); return c ? c.companyName : ''; }, label: 'Customer' },
      { key: 'poDate', label: 'PO Date' }, { key: 'deliveryDate', label: 'Expected Delivery' },
      { key: 'orderValue', label: 'Order Value' }, { key: 'currency', label: 'Currency' }, { key: 'status', label: 'Status' },
    ]);
  },

  /* -------------------------- Convert Quotation → Sales Order -------------------------- */
  openConvertModal(quotation) {
    const db = Store.load();
    const customer = Store.find('customers', quotation.customerId);
    if (db.sales_orders.some(o => o.quotationId === quotation.id)) { return; }
    UI.openModal('Convert Quotation to Sales Order', `
      <p class="text-sm text-ink-600 mb-4">Create a Sales Order for <strong>${escapeHtml(customer.companyName)}</strong> based on quotation <strong>${quotation.quotationNumber}</strong> (${fmtMoney(quotation.value, quotation.currency)}).</p>
      <form id="so-form" class="grid grid-cols-1 sm:grid-cols-2 gap-4">
        ${UI.field('Customer PO Number', UI.input('sf-po'), { required: true })}
        ${UI.field('PO Date', UI.input('sf-podate', 'date', todayISO()))}
        ${UI.field('Expected Delivery Date', UI.input('sf-delivery', 'date', todayISO(60)))}
        ${UI.field('Sourcing Vendor', UI.select('sf-vendor', db.vendors.map(v=>({value:v.id,label:v.companyName}))))}
      </form>
      <div class="flex justify-end gap-2 mt-6 pt-4 border-t border-ink-100">${UI.btn('Cancel', { id: 'sf-cancel' })}${UI.btn('Create Sales Order', { id: 'sf-save', variant: 'primary' })}</div>
    `, { width: 'max-w-xl' });
    document.getElementById('sf-cancel').onclick = UI.closeModal;
    document.getElementById('sf-save').onclick = () => {
      const customerPO = document.getElementById('sf-po').value.trim();
      if (!customerPO) { UI.toast('Please enter the customer PO number', 'error'); return; }
      const user = Auth.currentUser();
      const soNumber = 'SO-' + (3000 + db.sales_orders.length + 1);
      const poDate = document.getElementById('sf-podate').value;
      const so = {
        id: uid('SO'), soNumber, customerId: customer.id, quotationId: quotation.id, rfqId: quotation.rfqId,
        customerPO, poDate, orderValue: quotation.value, currency: quotation.currency,
        deliveryDate: document.getElementById('sf-delivery').value, paymentTerms: quotation.paymentTerms,
        status: 'PO Received', poAttached: true, createdAt: todayISO(), createdBy: user.id,
      };
      db.sales_orders.push(so);

      const vendorId = document.getElementById('sf-vendor').value;
      const vendor = Store.find('vendors', vendorId);
      const po = {
        id: uid('PO'), poNumber: 'VPO-' + rand(70000, 79999), salesOrderId: so.id, vendorId,
        poDate: todayISO(), value: Math.round(so.orderValue * 0.7), currency: 'USD', status: 'Issued',
      };
      db.purchase_orders.push(po);

      const execUser = db.users.find(u => u.role === 'Execution') || user;
      ['Vendor PO Issued','Material Readiness Confirmed','Pre-shipment Inspection','Export Packing Completed','Dispatch / Shipment Booked','Shipping Documents Prepared','Delivery Confirmation Received'].forEach((step, si) => {
        db.execution_tasks.push({ id: uid('EXT'), salesOrderId: so.id, task: step, status: si === 0 ? 'In Progress' : 'Pending', dueDate: todayISO(rand(5, 60)), assignedTo: execUser.id, completedAt: null });
      });

      Store.save();
      logActivity('sales_order', so.id, 'created', null, null, null, `Sales Order ${soNumber} created from ${quotation.quotationNumber}`);
      logActivity('purchase_order', po.id, 'created', null, null, null, `Vendor PO issued to ${vendor ? vendor.companyName : ''} for ${soNumber}`);
      notify(execUser.id, 'New order for execution', `Sales Order ${soNumber} requires execution tracking`, `#/orders/${so.id}`);
      UI.closeModal();
      UI.toast(`Sales Order ${soNumber} created — execution tracking initiated`);
      location.hash = `#/orders/${so.id}`;
    };
  },

  renderDetail(id) {
    const content = document.getElementById('page-content');
    const db = Store.load();
    const so = Store.find('sales_orders', id);
    if (!so) { content.innerHTML = UI.emptyState('Sales order not found', 'This order does not exist or was removed.', UI.btn('Back to Orders', { variant: 'primary', attrs: `onclick="location.hash='#/orders'"` })); return; }

    const customer = Store.find('customers', so.customerId);
    const quotation = so.quotationId ? Store.find('quotations', so.quotationId) : null;
    const pos = db.purchase_orders.filter(p => p.salesOrderId === so.id);
    const tasks = db.execution_tasks.filter(t => t.salesOrderId === so.id);
    const documents = db.documents.filter(d => d.salesOrderId === so.id);
    const invoice = db.invoices.find(i => i.salesOrderId === so.id);
    const canWrite = Auth.can('orders', 'w');
    const completedTasks = tasks.filter(t => t.status === 'Completed').length;
    const progressPct = tasks.length ? Math.round(completedTasks / tasks.length * 100) : 0;

    content.innerHTML = `
      <div class="mb-4 flex items-center justify-between flex-wrap gap-2">
        <a href="#/orders" class="inline-flex items-center gap-1.5 text-sm text-ink-500 hover:text-brand-600 font-medium">${UI.icon('chevLeft', 16)} Back to Orders</a>
        <div class="flex gap-2 flex-wrap">
          ${canWrite && so.status !== 'Closed' ? UI.btn('Advance Status', { id: 'btn-advance-so', variant: 'primary', icon: UI.icon('arrowRight',15) }) : ''}
          ${quotation ? UI.btn('View Quotation', { id: 'btn-view-quote', variant: 'secondary', icon: UI.icon('eye',15) }) : ''}
        </div>
      </div>
      <div class="bg-white rounded-xl border border-ink-200 p-5 mb-6">
        <div class="flex items-center gap-2 flex-wrap mb-1">
          <h1 class="text-xl font-bold text-ink-900">${so.soNumber}</h1>${UI.badge(so.status)}
        </div>
        <div class="text-sm text-ink-500">${customer ? `<a href="#/customers/${customer.id}" class="hover:text-brand-700 font-medium">${escapeHtml(customer.companyName)}</a>` : ''} · Customer PO: ${escapeHtml(so.customerPO)}</div>
        <div class="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-4 pt-4 border-t border-ink-100">
          ${Customers.miniStat('PO Date', fmtDate(so.poDate))}
          ${Customers.miniStat('Expected Delivery', fmtDate(so.deliveryDate))}
          ${Customers.miniStat('Order Value', fmtMoney(so.orderValue, so.currency), true)}
          ${Customers.miniStat('Payment Terms', so.paymentTerms || '—')}
        </div>
      </div>

      <div class="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-6">
        <div class="lg:col-span-2 space-y-4">
          ${UI.card(`
            ${UI.cardHeader('Execution Checklist', `<span class="text-xs text-ink-400">${completedTasks}/${tasks.length} steps complete</span>`)}
            <div class="h-2 rounded-full bg-ink-100 overflow-hidden mb-4"><div class="h-full bg-brand-600 rounded-full" style="width:${progressPct}%"></div></div>
            <div class="space-y-1">
              ${tasks.map(t => `
                <div class="flex items-center gap-3 py-2 border-b border-ink-50 last:border-0">
                  <div class="w-7 h-7 rounded-full flex items-center justify-center shrink-0 ${t.status==='Completed' ? 'bg-emerald-100 text-emerald-600' : t.status==='In Progress' ? 'bg-amber-100 text-amber-600' : 'bg-ink-100 text-ink-400'}">${t.status === 'Completed' ? UI.icon('check', 14) : UI.icon('clock', 14)}</div>
                  <div class="min-w-0 flex-1">
                    <div class="text-sm font-medium text-ink-700">${escapeHtml(t.task)}</div>
                    <div class="text-xs text-ink-400">Due ${fmtDate(t.dueDate)} ${t.completedAt ? `· Completed ${fmtDate(t.completedAt)}` : ''} ${t.status !== 'Completed' && t.dueDate < todayISO() ? '<span class="text-rose-500 font-medium">· Overdue</span>' : ''}</div>
                  </div>
                  ${UI.badge(t.status)}
                  ${canWrite && t.status !== 'Completed' ? `<button class="task-complete p-1.5 rounded-md text-ink-400 hover:text-emerald-600 hover:bg-emerald-50" data-id="${t.id}" title="Mark Complete">${UI.icon('check',15)}</button>` : ''}
                </div>
              `).join('') || `<div class="text-sm text-ink-400 py-4 text-center">No execution tasks recorded.</div>`}
            </div>
          `)}
          ${UI.card(`
            ${UI.cardHeader('Shipping & Compliance Documents', canWrite ? UI.btn('Add Document', { id: 'btn-add-doc', icon: UI.icon('upload',14) }) : '')}
            ${documents.length ? `<div class="grid sm:grid-cols-2 gap-2">${documents.map(d => `
              <div class="flex items-center gap-2.5 p-2.5 rounded-lg border border-ink-100">
                <div class="w-8 h-8 rounded-lg bg-brand-50 text-brand-600 flex items-center justify-center shrink-0">${UI.icon('file',16)}</div>
                <div class="min-w-0"><div class="text-sm font-medium text-ink-700 truncate">${escapeHtml(d.name)}</div><div class="text-xs text-ink-400">${escapeHtml(d.type)} · ${fmtDate(d.uploadedAt)}</div></div>
              </div>`).join('')}</div>` : `<div class="text-sm text-ink-400 py-4 text-center">No documents uploaded yet.</div>`}
          `)}
        </div>
        <div class="space-y-4">
          ${UI.card(`
            ${UI.cardHeader('Vendor Purchase Orders')}
            ${pos.length ? pos.map(p => { const v = Store.find('vendors', p.vendorId); return `
              <div class="py-2 border-b border-ink-50 last:border-0">
                <div class="flex items-center justify-between"><span class="text-sm font-medium text-ink-700">${p.poNumber}</span>${UI.badge(p.status)}</div>
                <div class="text-xs text-ink-400">${v ? escapeHtml(v.companyName) : '—'} · ${fmtMoney(p.value, p.currency)} · ${fmtDate(p.poDate)}</div>
              </div>`; }).join('') : `<div class="text-sm text-ink-400 py-4 text-center">No vendor POs linked.</div>`}
          `)}
          ${UI.card(`
            ${UI.cardHeader('Customer Invoice')}
            ${invoice ? `
              <div class="space-y-2 text-sm">
                <div class="flex justify-between"><span class="text-ink-500">Invoice</span><span class="font-medium">${invoice.invoiceNumber}</span></div>
                <div class="flex justify-between"><span class="text-ink-500">Value</span><span class="font-medium">${fmtMoney(invoice.invoiceValue, invoice.currency)}</span></div>
                <div class="flex justify-between"><span class="text-ink-500">Received</span><span class="font-medium text-emerald-600">${fmtMoney(invoice.amountReceived, invoice.currency)}</span></div>
                <div class="flex justify-between"><span class="text-ink-500">Balance</span><span class="font-medium text-rose-600">${fmtMoney(invoice.balance, invoice.currency)}</span></div>
                <div class="flex justify-between items-center pt-2 border-t border-ink-50"><span class="text-ink-500">Status</span>${UI.badge(invoice.status)}</div>
                <a href="#/payments" class="block text-center text-sm text-brand-700 hover:underline pt-1">View in Payments →</a>
              </div>` : `<div class="text-sm text-ink-400 py-4 text-center">No invoice raised yet.</div>`}
          `)}
        </div>
      </div>
    `;

    const advanceBtn = document.getElementById('btn-advance-so');
    if (advanceBtn) advanceBtn.onclick = () => this.advanceStatus(so);
    const viewQuoteBtn = document.getElementById('btn-view-quote');
    if (viewQuoteBtn) viewQuoteBtn.onclick = () => location.hash = `#/quotations/${quotation.id}`;
    content.querySelectorAll('.task-complete').forEach(b => b.addEventListener('click', () => Execution.completeTask(b.dataset.id, () => this.renderDetail(id))));
    const addDocBtn = document.getElementById('btn-add-doc');
    if (addDocBtn) addDocBtn.onclick = () => Execution.openAddDocument(so, () => this.renderDetail(id));
  },

  advanceStatus(so) {
    const idx = SO_STATUSES.indexOf(so.status);
    if (idx >= SO_STATUSES.length - 1) return;
    const next = SO_STATUSES[idx + 1];
    UI.confirm('Advance Order Status', `Move <strong>${so.soNumber}</strong> from "${so.status}" to "<strong>${next}</strong>"?`, () => {
      const old = so.status;
      so.status = next;
      Store.save();
      logActivity('sales_order', so.id, 'status_changed', 'status', old, next);
      const customer = Store.find('customers', so.customerId);
      notify(so.createdBy, 'Order status updated', `${so.soNumber} is now "${next}"`, `#/orders/${so.id}`);
      UI.toast(`Order advanced to "${next}"`);
      this.renderDetail(so.id);
    }, { confirmLabel: 'Advance' });
  },
};

/* ============================================================================
   Execution Module — checklist tasks, document tracking, delay alerts
   ========================================================================== */
const Execution = {
  state: { search: '', view: 'all' },

  render() {
    const content = document.getElementById('page-content');
    const db = Store.load();
    const s = this.state;
    const me = Auth.currentUser();
    const canWrite = Auth.can('execution', 'w');

    const activeOrders = db.sales_orders.filter(o => !['Delivered','Closed'].includes(o.status));
    let tasks = db.execution_tasks.filter(t => {
      if (s.view === 'mine' && t.assignedTo !== me.id) return false;
      if (s.view === 'overdue' && !(t.status !== 'Completed' && t.dueDate < todayISO())) return false;
      if (s.view === 'pending' && t.status === 'Completed') return false;
      return true;
    }).sort((a,b) => new Date(a.dueDate) - new Date(b.dueDate));

    const overdueTasks = db.execution_tasks.filter(t => t.status !== 'Completed' && t.dueDate < todayISO());
    const inProgress = db.execution_tasks.filter(t => t.status === 'In Progress');
    const dueThisWeek = db.execution_tasks.filter(t => t.status !== 'Completed' && t.dueDate >= todayISO() && t.dueDate <= todayISO(7));

    content.innerHTML = `
      ${UI.pageHeader('Execution & Order Tracking', `${activeOrders.length} active orders · ${db.execution_tasks.filter(t=>t.status!=='Completed').length} open tasks`)}
      <div class="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-5">
        ${UI.kpiCard({ label: 'Active Orders', value: activeOrders.length, sub: 'currently in execution', icon: 'package', color: 'brand' })}
        ${UI.kpiCard({ label: 'Overdue Tasks', value: overdueTasks.length, sub: 'past due date — needs action', icon: 'alert', color: 'rose' })}
        ${UI.kpiCard({ label: 'In Progress', value: inProgress.length, sub: 'tasks currently underway', icon: 'clock', color: 'amber' })}
        ${UI.kpiCard({ label: 'Due This Week', value: dueThisWeek.length, sub: `through ${fmtDate(todayISO(7))}`, icon: 'calendar', color: 'indigo' })}
      </div>
      <div class="flex flex-wrap gap-2 mb-4">
        ${[['all','All Tasks'],['pending','Pending / In Progress'],['overdue','Overdue'],['mine','Assigned to Me']].map(([v,l]) => `
          <button class="ext-view-btn px-3 py-1.5 rounded-lg text-sm font-medium border ${s.view===v ? 'bg-brand-600 text-white border-brand-600' : 'bg-white text-ink-600 border-ink-200 hover:border-brand-300'}" data-view="${v}">${l}</button>
        `).join('')}
      </div>
      ${UI.card(`
        ${UI.table([
          { key: 'order', label: 'Sales Order', render: r => { const so = Store.find('sales_orders', r.salesOrderId); return so ? `<a href="#/orders/${so.id}" class="font-medium text-brand-700 hover:underline">${so.soNumber}</a>` : '—'; } },
          { key: 'customer', label: 'Customer', render: r => { const so = Store.find('sales_orders', r.salesOrderId); const c = so ? Store.find('customers', so.customerId) : null; return c ? escapeHtml(c.companyName) : '—'; } },
          { key: 'task', label: 'Task', render: r => escapeHtml(r.task) },
          { key: 'due', label: 'Due Date', render: r => `<span class="${r.status!=='Completed' && r.dueDate < todayISO() ? 'text-rose-600 font-medium' : ''}">${fmtDate(r.dueDate)}</span>` },
          { key: 'assigned', label: 'Assigned To', render: r => { const u = Store.find('users', r.assignedTo); return u ? escapeHtml(u.name) : '—'; } },
          { key: 'status', label: 'Status', render: r => UI.badge(r.status) },
          { key: 'actions', label: '', cellCls: 'text-right', render: r => canWrite && r.status !== 'Completed' ? `<button class="ext-complete p-1.5 rounded-md text-ink-400 hover:text-emerald-600 hover:bg-emerald-50" data-id="${r.id}" title="Mark Complete">${UI.icon('check',15)}</button>` : '' },
        ], tasks.slice(0, 50), { emptyTitle: 'No execution tasks', emptyMsg: 'Execution checklists are generated automatically when sales orders are created.' })}
      `)}
    `;

    content.querySelectorAll('.ext-view-btn').forEach(b => b.addEventListener('click', () => { s.view = b.dataset.view; this.render(); }));
    content.querySelectorAll('.ext-complete').forEach(b => b.addEventListener('click', () => this.completeTask(b.dataset.id, () => this.render())));
  },

  completeTask(id, then) {
    const db = Store.load();
    const task = Store.find('execution_tasks', id);
    task.status = 'Completed';
    task.completedAt = todayISO();
    // mark next task as in progress
    const orderTasks = db.execution_tasks.filter(t => t.salesOrderId === task.salesOrderId);
    const idx = orderTasks.findIndex(t => t.id === task.id);
    if (orderTasks[idx + 1] && orderTasks[idx + 1].status === 'Pending') orderTasks[idx + 1].status = 'In Progress';
    Store.save();
    logActivity('execution_task', task.id, 'completed', 'status', 'Pending', 'Completed', task.task);
    UI.toast(`"${task.task}" marked complete`);
    if (then) then();
  },

  openAddDocument(so, then) {
    UI.openModal('Add Shipping / Compliance Document', `
      <form id="doc-form" class="grid grid-cols-1 gap-4">
        ${UI.field('Document Type', UI.select('df-type', EXEC_DOC_TYPES), { required: true })}
        ${UI.field('File Name', UI.input('df-name', 'text', `Document_${so.soNumber}.pdf`), { required: true })}
      </form>
      <div class="flex justify-end gap-2 mt-6 pt-4 border-t border-ink-100">${UI.btn('Cancel', { id: 'df-cancel' })}${UI.btn('Add Document', { id: 'df-save', variant: 'primary' })}</div>
    `, { width: 'max-w-md' });
    document.getElementById('df-cancel').onclick = UI.closeModal;
    document.getElementById('df-save').onclick = () => {
      const db = Store.load();
      const user = Auth.currentUser();
      const doc = { id: uid('DOC'), salesOrderId: so.id, type: document.getElementById('df-type').value, name: document.getElementById('df-name').value.trim() || 'document.pdf', uploadedAt: todayISO(), uploadedBy: user.id };
      db.documents.push(doc);
      Store.save();
      logActivity('document', doc.id, 'uploaded', null, null, null, `${doc.type} uploaded for ${so.soNumber}`);
      UI.closeModal();
      UI.toast('Document added');
      if (then) then();
    };
  },
};
