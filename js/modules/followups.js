/* ============================================================================
   Follow-Up Module — calendar/list, overdue tracking, completion, lost analysis
   ========================================================================== */
const FollowUps = {
  state: { page: 1, pageSize: 10, search: '', status: '', type: '', view: 'all' },

  render(parts) {
    if (parts && parts[0] === 'lost') return this.renderLostAnalysis();
    this.renderList();
  },

  renderList() {
    const content = document.getElementById('page-content');
    const db = Store.load();
    const s = this.state;
    const me = Auth.currentUser();
    const canWrite = Auth.can('followups', 'w');
    const isMine = u => me.role === 'Sales' ? u.assignedTo === me.id : true;

    let rows = db.follow_ups.filter(f => {
      const cust = Store.find('customers', f.customerId);
      if (s.search && !(`${cust ? cust.companyName : ''} ${f.notes}`.toLowerCase().includes(s.search.toLowerCase()))) return false;
      if (s.status && f.status !== s.status) return false;
      if (s.type && f.type !== s.type) return false;
      if (s.view === 'overdue' && !(f.status === 'Pending' && f.dueDate < todayISO())) return false;
      if (s.view === 'today' && f.dueDate !== todayISO()) return false;
      if (s.view === 'mine' && f.assignedTo !== me.id) return false;
      return true;
    }).sort((a,b) => new Date(a.dueDate) - new Date(b.dueDate));

    const overdue = db.follow_ups.filter(f => f.status === 'Pending' && f.dueDate < todayISO());
    const today = db.follow_ups.filter(f => f.status === 'Pending' && f.dueDate === todayISO());
    const completed = db.follow_ups.filter(f => f.status === 'Completed');

    const totalPages = Math.max(1, Math.ceil(rows.length / s.pageSize));
    s.page = Math.min(s.page, totalPages);
    const pageRows = rows.slice((s.page - 1) * s.pageSize, s.page * s.pageSize);

    content.innerHTML = `
      ${UI.pageHeader('Follow-Ups', `${db.follow_ups.filter(f=>f.status==='Pending').length} pending · ${overdue.length} overdue`,
        `${UI.btn('Lost Enquiry Analysis', { id: 'btn-lost-analysis', icon: UI.icon('chart',15) })}
         ${canWrite ? UI.btn('Schedule Follow-up', { id: 'btn-add-fup', variant: 'primary', icon: UI.icon('plus', 15) }) : ''}`
      )}
      <div class="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-5">
        ${UI.kpiCard({ label: 'Overdue', value: overdue.length, sub: 'requires immediate attention', icon: 'alert', color: 'rose' })}
        ${UI.kpiCard({ label: 'Due Today', value: today.length, sub: fmtDate(todayISO()), icon: 'calendar', color: 'amber' })}
        ${UI.kpiCard({ label: 'Pending', value: db.follow_ups.filter(f=>f.status==='Pending').length, sub: 'across all salespeople', icon: 'clock', color: 'indigo' })}
        ${UI.kpiCard({ label: 'Completed', value: completed.length, sub: 'follow-ups closed out', icon: 'check', color: 'emerald' })}
      </div>
      <div class="flex flex-wrap gap-2 mb-4">
        ${[['all','All'],['overdue','Overdue'],['today','Due Today'],['mine','My Follow-ups']].map(([v,l]) => `
          <button class="fup-view-btn px-3 py-1.5 rounded-lg text-sm font-medium border ${s.view===v ? 'bg-brand-600 text-white border-brand-600' : 'bg-white text-ink-600 border-ink-200 hover:border-brand-300'}" data-view="${v}">${l}</button>
        `).join('')}
      </div>
      ${UI.filterBar('fup-filters', [
        { type: 'search', id: 'f-search', label: 'Search', placeholder: 'Customer, notes…', value: s.search },
        { type: 'select', id: 'f-status', label: 'Status', options: FOLLOWUP_STATUSES, value: s.status },
        { type: 'select', id: 'f-type', label: 'Type', options: FOLLOWUP_TYPES, value: s.type },
      ])}
      ${UI.card(`
        ${UI.table([
          { key: 'due', label: 'Due Date', render: r => `<div class="font-medium ${r.status==='Pending' && r.dueDate < todayISO() ? 'text-rose-600' : 'text-ink-700'}">${fmtDate(r.dueDate)}</div>${r.status==='Pending' && r.dueDate < todayISO() ? '<div class="text-xs text-rose-500">Overdue</div>' : ''}` },
          { key: 'customer', label: 'Customer', render: r => { const c = Store.find('customers', r.customerId); return c ? `<a href="#/customers/${c.id}" class="font-medium text-brand-700 hover:underline">${escapeHtml(c.companyName)}</a>` : '—'; } },
          { key: 'type', label: 'Type', render: r => UI.badge(r.type) },
          { key: 'mode', label: 'Mode', render: r => escapeHtml(r.mode) },
          { key: 'assigned', label: 'Assigned To', render: r => { const u = Store.find('users', r.assignedTo); return u ? `<div class="flex items-center gap-1.5">${UI.avatar(u.name, u.avatarColor, 22)}<span class="text-xs">${escapeHtml(u.name)}</span></div>` : '—'; } },
          { key: 'status', label: 'Status', render: r => UI.badge(r.status) },
          { key: 'actions', label: '', cellCls: 'text-right', render: r => `
            <div class="flex items-center justify-end gap-1">
              <button class="fup-view p-1.5 rounded-md text-ink-400 hover:text-brand-600 hover:bg-brand-50" data-id="${r.id}" title="View">${UI.icon('eye',15)}</button>
              ${canWrite && r.status === 'Pending' ? `<button class="fup-complete p-1.5 rounded-md text-ink-400 hover:text-emerald-600 hover:bg-emerald-50" data-id="${r.id}" title="Mark Complete">${UI.icon('check',15)}</button>` : ''}
            </div>` },
        ], pageRows, { emptyTitle: 'No follow-ups found', emptyMsg: 'Follow-ups are auto-created after quotations are submitted, or can be scheduled manually.' })}
        ${UI.pagination(s.page, totalPages, 'fup')}
      `)}
    `;

    const debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
    document.getElementById('f-search').addEventListener('input', debounce(e => { s.search = e.target.value; s.page = 1; this.renderList(); }, 250));
    ['status','type'].forEach(k => { document.getElementById('f-' + k).addEventListener('change', e => { s[k] = e.target.value; s.page = 1; this.renderList(); }); });
    content.querySelectorAll('.fup-view-btn').forEach(b => b.addEventListener('click', () => { s.view = b.dataset.view; s.page = 1; this.renderList(); }));
    content.querySelectorAll('.fup-page-btn').forEach(b => b.addEventListener('click', () => { s.page = +b.dataset.page; this.renderList(); }));
    content.querySelectorAll('.fup-view').forEach(b => b.addEventListener('click', () => this.openDetail(b.dataset.id)));
    content.querySelectorAll('.fup-complete').forEach(b => b.addEventListener('click', () => this.complete(b.dataset.id)));
    const lostBtn = document.getElementById('btn-lost-analysis');
    if (lostBtn) lostBtn.onclick = () => location.hash = '#/followups/lost';
    const addBtn = document.getElementById('btn-add-fup');
    if (addBtn) addBtn.onclick = () => this.openForm();
    const addEmptyBtn = document.getElementById('btn-add-fup-empty');
    if (addEmptyBtn) addEmptyBtn.onclick = () => this.openForm();
  },

  openForm() {
    const db = Store.load();
    const me = Auth.currentUser();
    const salesUsers = db.users.filter(u => u.role === 'Sales' || u.role === 'Management');
    UI.openModal('Schedule Follow-up', `
      <form id="fup-form" class="grid grid-cols-1 sm:grid-cols-2 gap-4">
        ${UI.field('Customer', UI.select('ff-customer', db.customers.map(c=>({value:c.id,label:c.companyName}))), { required: true, span: 2 })}
        ${UI.field('Type', UI.select('ff-type', FOLLOWUP_TYPES))}
        ${UI.field('Mode', UI.select('ff-mode', FOLLOWUP_MODES))}
        ${UI.field('Due Date', UI.input('ff-due', 'date', todayISO(3)), { required: true })}
        ${UI.field('Assigned To', UI.select('ff-assigned', salesUsers.map(u=>({value:u.id,label:u.name})), me.id))}
        ${UI.field('Notes', UI.textarea('ff-notes', '', 2), { span: 2 })}
        ${UI.field('Next Action', UI.textarea('ff-nextaction', '', 2), { span: 2 })}
      </form>
      <div class="flex justify-end gap-2 mt-6 pt-4 border-t border-ink-100">${UI.btn('Cancel', { id: 'ff-cancel' })}${UI.btn('Schedule', { id: 'ff-save', variant: 'primary' })}</div>
    `, { width: 'max-w-2xl' });
    document.getElementById('ff-cancel').onclick = UI.closeModal;
    document.getElementById('ff-save').onclick = () => {
      const customerId = document.getElementById('ff-customer').value;
      if (!customerId) { UI.toast('Please select a customer', 'error'); return; }
      const fu = {
        id: uid('FUP'), customerId, rfqId: null, quotationId: null,
        type: document.getElementById('ff-type').value, dueDate: document.getElementById('ff-due').value,
        assignedTo: document.getElementById('ff-assigned').value, mode: document.getElementById('ff-mode').value,
        status: 'Pending', notes: document.getElementById('ff-notes').value.trim(),
        nextAction: document.getElementById('ff-nextaction').value.trim(), createdAt: todayISO(),
      };
      db.follow_ups.push(fu);
      Store.save();
      logActivity('followup', fu.id, 'created', null, null, null, `Follow-up scheduled for ${fmtDate(fu.dueDate)}`);
      notify(fu.assignedTo, 'New follow-up scheduled', `Follow-up due ${fmtDate(fu.dueDate)}`, '#/followups');
      UI.closeModal();
      UI.toast('Follow-up scheduled');
      this.renderList();
    };
  },

  openDetail(id) {
    const db = Store.load();
    const fu = Store.find('follow_ups', id);
    const customer = Store.find('customers', fu.customerId);
    const assignee = Store.find('users', fu.assignedTo);
    const rfq = fu.rfqId ? Store.find('rfqs', fu.rfqId) : null;
    const quotation = fu.quotationId ? Store.find('quotations', fu.quotationId) : null;
    const canWrite = Auth.can('followups', 'w');

    UI.openModal('Follow-up Details', `
      <div class="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-5">
        ${Customers.miniStat('Customer', customer ? customer.companyName : '—')}
        ${Customers.miniStat('Due Date', fmtDate(fu.dueDate))}
        ${Customers.miniStat('Type / Mode', `${fu.type} · ${fu.mode}`)}
        ${Customers.miniStat('Assigned To', assignee ? assignee.name : '—')}
      </div>
      ${rfq || quotation ? `<div class="mb-4 text-sm text-ink-500 flex gap-4">${rfq ? `<span>RFQ: <a href="#/rfqs/${rfq.id}" class="text-brand-700 hover:underline">${rfq.rfqNumber}</a></span>` : ''}${quotation ? `<span>Quotation: <a href="#/quotations/${quotation.id}" class="text-brand-700 hover:underline">${quotation.quotationNumber}</a></span>` : ''}</div>` : ''}
      <div class="space-y-3 text-sm mb-5">
        <div><div class="text-xs font-semibold text-ink-400 uppercase mb-1">Notes</div><div class="text-ink-600">${escapeHtml(fu.notes || '—')}</div></div>
        <div><div class="text-xs font-semibold text-ink-400 uppercase mb-1">Next Action</div><div class="text-ink-600">${escapeHtml(fu.nextAction || '—')}</div></div>
        ${fu.status === 'Completed' ? `<div><div class="text-xs font-semibold text-ink-400 uppercase mb-1">Outcome</div><div class="text-ink-600">${escapeHtml(fu.outcome || '—')}</div></div>` : ''}
      </div>
      <div class="flex items-center justify-between pt-4 border-t border-ink-100">
        ${UI.badge(fu.status)}
        <div class="flex gap-2">
          ${UI.btn('Close', { id: 'fd-close' })}
          ${canWrite && fu.status === 'Pending' ? UI.btn('Mark Complete', { id: 'fd-complete', variant: 'primary', icon: UI.icon('check',15) }) : ''}
        </div>
      </div>
    `, { width: 'max-w-xl' });
    document.getElementById('fd-close').onclick = UI.closeModal;
    const completeBtn = document.getElementById('fd-complete');
    if (completeBtn) completeBtn.onclick = () => { UI.closeModal(); this.complete(id); };
  },

  complete(id) {
    const fu = Store.find('follow_ups', id);
    const customer = Store.find('customers', fu.customerId);
    UI.openModal('Complete Follow-up', `
      <p class="text-sm text-ink-600 mb-4">Recording outcome for follow-up with <strong>${customer ? escapeHtml(customer.companyName) : ''}</strong>.</p>
      <form id="fc-form" class="grid grid-cols-1 gap-4">
        ${UI.field('Outcome / Notes', UI.textarea('fc-outcome', '', 3), { required: true })}
        ${UI.field('Schedule Next Follow-up?', UI.select('fc-next', [{value:'',label:'No further follow-up needed'},{value:'3',label:'In 3 days'},{value:'7',label:'In 1 week'},{value:'14',label:'In 2 weeks'},{value:'30',label:'In 1 month'}]))}
      </form>
      <div class="flex justify-end gap-2 mt-6 pt-4 border-t border-ink-100">${UI.btn('Cancel', { id: 'fc-cancel' })}${UI.btn('Mark Completed', { id: 'fc-save', variant: 'primary' })}</div>
    `, { width: 'max-w-lg' });
    document.getElementById('fc-cancel').onclick = UI.closeModal;
    document.getElementById('fc-save').onclick = () => {
      const outcome = document.getElementById('fc-outcome').value.trim();
      if (!outcome) { UI.toast('Please record an outcome', 'error'); return; }
      const db = Store.load();
      fu.status = 'Completed';
      fu.outcome = outcome;
      fu.completedAt = todayISO();
      Store.save();
      logActivity('followup', fu.id, 'completed', 'status', 'Pending', 'Completed', outcome);

      const nextDays = document.getElementById('fc-next').value;
      if (nextDays) {
        const next = {
          id: uid('FUP'), customerId: fu.customerId, rfqId: fu.rfqId, quotationId: fu.quotationId,
          type: fu.type, dueDate: todayISO(+nextDays), assignedTo: fu.assignedTo, mode: fu.mode,
          status: 'Pending', notes: `Follow-up to: ${outcome}`, nextAction: fu.nextAction, createdAt: todayISO(),
        };
        db.follow_ups.push(next);
        Store.save();
        logActivity('followup', next.id, 'created', null, null, null, `Next follow-up scheduled for ${fmtDate(next.dueDate)}`);
        notify(next.assignedTo, 'Next follow-up scheduled', `Follow-up due ${fmtDate(next.dueDate)}`, '#/followups');
      }
      UI.closeModal();
      UI.toast('Follow-up marked complete');
      this.renderList();
    };
  },

  /* Auto-create hook used by Quotations module */
  createAfterQuotation(quotation) {
    const db = Store.load();
    const customer = Store.find('customers', quotation.customerId);
    const salesUser = db.users.find(u => u.id === quotation.createdBy) || db.users.find(u => u.role === 'Sales');
    const fu = {
      id: uid('FUP'), customerId: customer.id, rfqId: quotation.rfqId, quotationId: quotation.id,
      type: 'Buying Follow-up', dueDate: todayISO(5), assignedTo: salesUser.id, mode: 'Email',
      status: 'Pending', notes: `Auto-created after submission of ${quotation.quotationNumber}.`,
      nextAction: 'Confirm receipt and gauge customer interest', createdAt: todayISO(),
    };
    db.follow_ups.push(fu);
    Store.save();
    logActivity('followup', fu.id, 'created', null, null, null, `Auto-created follow-up for ${quotation.quotationNumber}`);
    notify(salesUser.id, 'Follow-up auto-created', `Follow-up for ${quotation.quotationNumber} due ${fmtDate(fu.dueDate)}`, '#/followups');
    return fu;
  },

  /* ----------------------------- Lost Enquiry Analysis ----------------------------- */
  renderLostAnalysis() {
    const content = document.getElementById('page-content');
    const db = Store.load();
    const records = db.lost_records.slice().sort((a,b) => new Date(b.recordedAt) - new Date(a.recordedAt));

    const reasonCounts = {};
    LOST_REASONS.forEach(r => reasonCounts[r] = 0);
    records.forEach(r => { reasonCounts[r.reason] = (reasonCounts[r.reason] || 0) + 1; });

    const byCategory = {};
    records.forEach(r => { byCategory[r.productCategory || 'Unspecified'] = (byCategory[r.productCategory || 'Unspecified'] || 0) + 1; });
    const topCategory = Object.entries(byCategory).sort((a,b) => b[1]-a[1])[0];

    const totalLostValue = records.reduce((s,r) => s + (r.ourPrice || 0), 0);
    const priceLossCount = records.filter(r => r.competitorPrice && r.ourPrice && r.competitorPrice < r.ourPrice).length;

    content.innerHTML = `
      <div class="mb-4"><a href="#/followups" class="inline-flex items-center gap-1.5 text-sm text-ink-500 hover:text-brand-600 font-medium">${UI.icon('chevLeft', 16)} Back to Follow-ups</a></div>
      ${UI.pageHeader('Lost Enquiry Analysis', `${records.length} lost records · ${fmtMoney(totalLostValue)} potential value lost`,
        UI.btn('Export CSV', { id: 'btn-export-lost', icon: UI.icon('download', 15) })
      )}
      <div class="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-5">
        ${UI.kpiCard({ label: 'Total Lost', value: records.length, sub: 'recorded lost enquiries', icon: 'alert', color: 'rose' })}
        ${UI.kpiCard({ label: 'Value Lost', value: fmtMoney(totalLostValue), sub: 'cumulative quotation value', icon: 'dollar', color: 'rose' })}
        ${UI.kpiCard({ label: 'Lost on Price', value: priceLossCount, sub: 'competitor quoted lower', icon: 'target', color: 'amber' })}
        ${UI.kpiCard({ label: 'Top Category Affected', value: topCategory ? topCategory[0] : '—', sub: topCategory ? `${topCategory[1]} lost enquiries` : '', icon: 'package', color: 'indigo' })}
      </div>
      <div class="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-6">
        ${UI.card(`${UI.cardHeader('Lost Reasons Breakdown')}<div class="h-72"><canvas id="chart-lost-reasons"></canvas></div>`)}
        ${UI.card(`${UI.cardHeader('Lost Enquiries by Product Category')}<div class="h-72"><canvas id="chart-lost-category"></canvas></div>`)}
      </div>
      ${UI.card(`
        ${UI.table([
          { key: 'date', label: 'Date', render: r => fmtDate(r.recordedAt) },
          { key: 'customer', label: 'Customer', render: r => { const c = Store.find('customers', r.customerId); return c ? `<a href="#/customers/${c.id}" class="font-medium text-brand-700 hover:underline">${escapeHtml(c.companyName)}</a>` : '—'; } },
          { key: 'category', label: 'Category', render: r => escapeHtml(r.productCategory || '—') },
          { key: 'reason', label: 'Reason', render: r => UI.badge(r.reason) },
          { key: 'competitor', label: 'Competitor', render: r => r.competitorName ? `${escapeHtml(r.competitorName)}${r.competitorPrice ? ` · ${fmtMoney(r.competitorPrice)}` : ''}` : '—' },
          { key: 'ourPrice', label: 'Our Price', render: r => fmtMoney(r.ourPrice) },
          { key: 'salesperson', label: 'Salesperson', render: r => { const u = Store.find('users', r.salesPersonId); return u ? escapeHtml(u.name) : '—'; } },
        ], records, { emptyTitle: 'No lost enquiries recorded', emptyMsg: 'Lost enquiries are recorded when an RFQ or quotation is marked as lost.' })}
      `)}
    `;

    const ctx1 = document.getElementById('chart-lost-reasons');
    if (ctx1 && records.length) {
      new Chart(ctx1, { type: 'doughnut', data: {
        labels: Object.keys(reasonCounts).filter(k => reasonCounts[k] > 0),
        datasets: [{ data: Object.values(reasonCounts).filter(v => v > 0), backgroundColor: ['#ef4444','#f59e0b','#6366f1','#10b981','#3b82f6','#ec4899','#8b5cf6','#14b8a6'] }]
      }, options: { plugins: { legend: { position: 'bottom', labels: { boxWidth: 12, font: { size: 11 } } } }, maintainAspectRatio: false } });
    }
    const ctx2 = document.getElementById('chart-lost-category');
    if (ctx2 && records.length) {
      new Chart(ctx2, { type: 'bar', data: {
        labels: Object.keys(byCategory), datasets: [{ label: 'Lost Enquiries', data: Object.values(byCategory), backgroundColor: '#3b6ff2', borderRadius: 6 }]
      }, options: { plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true, ticks: { precision: 0 } } }, maintainAspectRatio: false } });
    }

    const exportBtn = document.getElementById('btn-export-lost');
    if (exportBtn) exportBtn.onclick = () => UI.exportCSV('lost_enquiries.csv', records, [
      { key: 'recordedAt', label: 'Date' },
      { value: r => { const c = Store.find('customers', r.customerId); return c ? c.companyName : ''; }, label: 'Customer' },
      { key: 'productCategory', label: 'Category' }, { key: 'reason', label: 'Reason' },
      { key: 'competitorName', label: 'Competitor' }, { key: 'competitorPrice', label: 'Competitor Price' },
      { key: 'ourPrice', label: 'Our Price' }, { key: 'remarks', label: 'Remarks' },
    ]);
  },
};
