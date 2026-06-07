/* ============================================================================
   Estimation Module — line-item costing, auto-calc, approval, versioning
   ========================================================================== */
const Estimation = {
  state: { search: '', status: '' },
  MARGIN_THRESHOLD: 12,

  render() {
    const content = document.getElementById('page-content');
    const db = Store.load();
    const s = this.state;

    let rows = db.estimations.filter(e => {
      const rfq = Store.find('rfqs', e.rfqId);
      const cust = rfq ? Store.find('customers', rfq.customerId) : null;
      if (s.search && !(`${rfq?rfq.rfqNumber:''} ${cust?cust.companyName:''}`.toLowerCase().includes(s.search.toLowerCase()))) return false;
      if (s.status === 'pending' && e.approvalStatus !== 'Pending') return false;
      if (s.status === 'approved' && e.approvalStatus !== 'Approved') return false;
      if (s.status === 'none' && e.approvalStatus !== 'Not Required') return false;
      return true;
    }).sort((a,b) => new Date(b.createdAt) - new Date(a.createdAt));

    const pendingApproval = db.estimations.filter(e => e.approvalStatus === 'Pending');
    const avgMargin = db.estimations.length ? (db.estimations.reduce((s,e)=>s+e.grossMarginPct,0) / db.estimations.length).toFixed(1) : 0;
    const canWrite = Auth.can('estimation', 'w');
    const canApprove = ['Admin','Management'].includes(Auth.currentUser().role);

    content.innerHTML = `
      ${UI.pageHeader('Estimation & Costing', `${db.estimations.length} estimations · margin threshold ${this.MARGIN_THRESHOLD}%`)}
      <div class="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-5">
        ${UI.kpiCard({ label: 'Total Estimations', value: db.estimations.length, sub: 'across all RFQs', icon: 'dollar', color: 'brand' })}
        ${UI.kpiCard({ label: 'Pending Approval', value: pendingApproval.length, sub: 'margin below threshold', icon: 'alert', color: 'amber' })}
        ${UI.kpiCard({ label: 'Average Gross Margin', value: avgMargin + '%', sub: 'across active estimations', icon: 'chart', color: 'emerald' })}
        ${UI.kpiCard({ label: 'Total Estimated Profit', value: fmtMoney(db.estimations.reduce((s,e)=>s+e.grossProfit,0)), sub: 'gross profit potential', icon: 'target', color: 'emerald' })}
      </div>
      ${UI.filterBar('est-filters', [
        { type: 'search', id: 'f-search', label: 'Search', placeholder: 'RFQ number, customer…', value: s.search },
        { type: 'select', id: 'f-status', label: 'Approval Status', options: [{value:'pending',label:'Pending Approval'},{value:'approved',label:'Approved'},{value:'none',label:'Not Required'}], value: s.status },
      ])}
      ${UI.card(`
        ${UI.table([
          { key: 'rfq', label: 'RFQ', render: r => { const rfq = Store.find('rfqs', r.rfqId); return rfq ? `<a href="#/rfqs/${rfq.id}" class="font-medium text-brand-700 hover:underline">${rfq.rfqNumber}</a>` : '—'; } },
          { key: 'customer', label: 'Customer', render: r => { const rfq = Store.find('rfqs', r.rfqId); const c = rfq ? Store.find('customers', rfq.customerId) : null; return c ? escapeHtml(c.companyName) : '—'; } },
          { key: 'cost', label: 'Total Cost', render: r => fmtMoney(r.totalCost, r.currency) },
          { key: 'price', label: 'Selling Price', render: r => `<span class="font-medium">${fmtMoney(r.sellingPrice, r.currency)}</span>` },
          { key: 'profit', label: 'Gross Profit', render: r => fmtMoney(r.grossProfit, r.currency) },
          { key: 'margin', label: 'Margin %', render: r => `<span class="font-semibold ${r.grossMarginPct < this.MARGIN_THRESHOLD ? 'text-rose-600' : 'text-emerald-600'}">${r.grossMarginPct}%</span>` },
          { key: 'approval', label: 'Approval', render: r => r.approvalStatus === 'Not Required' ? UI.badge('Active') : UI.badge(r.approvalStatus === 'Approved' ? 'Completed' : 'Pending') },
          { key: 'actions', label: '', cellCls: 'text-right', render: r => `
            <div class="flex items-center justify-end gap-1">
              <button class="est-view p-1.5 rounded-md text-ink-400 hover:text-brand-600 hover:bg-brand-50" data-id="${r.id}" title="View / Edit">${UI.icon('eye',15)}</button>
              ${canApprove && r.approvalStatus === 'Pending' ? `<button class="est-approve p-1.5 rounded-md text-ink-400 hover:text-emerald-600 hover:bg-emerald-50" data-id="${r.id}" title="Approve">${UI.icon('check',15)}</button>` : ''}
            </div>` },
        ], rows, { emptyTitle: 'No estimations yet', emptyMsg: 'Estimations are created from RFQs once vendor pricing is received.' })}
      `)}
    `;

    const debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
    document.getElementById('f-search').addEventListener('input', debounce(e => { s.search = e.target.value; this.render(); }, 250));
    document.getElementById('f-status').addEventListener('change', e => { s.status = e.target.value; this.render(); });
    content.querySelectorAll('.est-view').forEach(b => b.addEventListener('click', () => this.openDetail(b.dataset.id)));
    content.querySelectorAll('.est-approve').forEach(b => b.addEventListener('click', () => this.approve(b.dataset.id)));
  },

  approve(id) {
    const est = Store.find('estimations', id);
    UI.confirm('Approve Estimation', `Approve this estimation with a gross margin of <strong>${est.grossMarginPct}%</strong> (below the ${this.MARGIN_THRESHOLD}% threshold)?`, () => {
      est.approvalStatus = 'Approved';
      est.approvedBy = Auth.currentUser().id;
      est.approvedAt = todayISO();
      Store.save();
      logActivity('estimation', est.id, 'approved', 'approvalStatus', 'Pending', 'Approved');
      UI.toast('Estimation approved');
      this.render();
    });
  },

  openDetail(id) {
    const est = Store.find('estimations', id);
    const rfq = Store.find('rfqs', est.rfqId);
    const customer = rfq ? Store.find('customers', rfq.customerId) : null;
    const canEdit = Auth.can('estimation', 'w');
    const fields = [
      ['vendorCost','Vendor Cost'], ['freight','Freight Cost'], ['packing','Packing Cost'],
      ['inspection','Inspection Cost'], ['documentation','Documentation Cost'], ['bankCharges','Bank Charges'], ['misc','Miscellaneous Cost']
    ];

    const renderForm = () => `
      <div class="mb-4 p-3 bg-ink-50 rounded-lg flex items-center justify-between text-sm">
        <div><span class="text-ink-500">RFQ:</span> <a href="#/rfqs/${rfq?rfq.id:''}" class="font-medium text-brand-700 hover:underline">${rfq?rfq.rfqNumber:'—'}</a> · <span class="text-ink-500">Customer:</span> <span class="font-medium">${customer?escapeHtml(customer.companyName):'—'}</span></div>
        <span class="text-xs text-ink-400">Version ${est.version} · ${fmtDate(est.createdAt)}</span>
      </div>
      <form id="est-form" class="grid grid-cols-1 sm:grid-cols-2 gap-4">
        ${fields.map(([key,label]) => UI.field(label, UI.input(`ef-${key}`, 'number', est[key], canEdit ? '' : 'disabled'))).join('')}
        ${UI.field('Currency', UI.select('ef-currency', CURRENCIES, est.currency, canEdit ? '' : 'disabled'))}
        ${UI.field('Currency Conversion Rate', UI.input('ef-conversion', 'number', est.conversionRate, canEdit ? '' : 'disabled'))}
        ${UI.field('Margin Type', UI.select('ef-margintype', [{value:'percentage',label:'Percentage'},{value:'fixed',label:'Fixed Amount'}], est.marginType, canEdit ? '' : 'disabled'))}
        ${UI.field('Margin Value', UI.input('ef-marginvalue', 'number', est.marginValue, canEdit ? '' : 'disabled'))}
      </form>
      <div id="est-summary" class="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-5 pt-5 border-t border-ink-100"></div>
      <div class="flex items-center justify-between mt-6 pt-4 border-t border-ink-100">
        <div class="text-xs text-ink-400">${est.approvalRequired ? `⚠ Margin below ${this.MARGIN_THRESHOLD}% threshold — management approval ${est.approvalStatus === 'Approved' ? 'granted ✓' : 'required'}` : 'No special approval required for this margin level.'}</div>
        <div class="flex gap-2">
          ${UI.btn('Close', { id: 'ef-close' })}
          ${canEdit ? UI.btn('Recalculate & Save (New Version)', { id: 'ef-save', variant: 'primary' }) : ''}
        </div>
      </div>
    `;

    UI.openModal(`Estimation Details — ${rfq ? rfq.rfqNumber : ''}`, renderForm(), { width: 'max-w-3xl' });

    const recalc = () => {
      const get = k => +document.getElementById(`ef-${k}`).value || 0;
      const totalCost = fields.reduce((s,[k]) => s + get(k), 0);
      const marginType = document.getElementById('ef-margintype').value;
      const marginValue = get('marginvalue');
      const sellingPrice = marginType === 'percentage' ? Math.round(totalCost * (1 + marginValue / 100)) : totalCost + marginValue;
      const grossProfit = sellingPrice - totalCost;
      const grossMarginPct = sellingPrice ? +(grossProfit / sellingPrice * 100).toFixed(2) : 0;
      document.getElementById('est-summary').innerHTML = `
        ${Customers.miniStat('Total Cost', fmtMoney(totalCost, est.currency), true)}
        ${Customers.miniStat('Final Selling Price', fmtMoney(sellingPrice, est.currency), true)}
        ${Customers.miniStat('Gross Profit', fmtMoney(grossProfit, est.currency), true)}
        <div class="bg-${grossMarginPct < this.MARGIN_THRESHOLD ? 'rose' : 'emerald'}-50 rounded-lg px-3 py-2.5">
          <div class="text-[10px] font-medium text-${grossMarginPct < this.MARGIN_THRESHOLD ? 'rose' : 'emerald'}-500 uppercase tracking-wide">Gross Margin %</div>
          <div class="text-sm font-semibold text-${grossMarginPct < this.MARGIN_THRESHOLD ? 'rose' : 'emerald'}-700 mt-0.5">${grossMarginPct}% ${grossMarginPct < this.MARGIN_THRESHOLD ? '⚠' : '✓'}</div>
        </div>`;
      return { totalCost, sellingPrice, grossProfit, grossMarginPct, marginType, marginValue };
    };
    recalc();
    [...fields.map(f=>f[0]), 'margintype', 'marginvalue'].forEach(k => {
      const el = document.getElementById(`ef-${k}`);
      if (el) el.addEventListener('input', recalc);
    });

    document.getElementById('ef-close').onclick = UI.closeModal;
    const saveBtn = document.getElementById('ef-save');
    if (saveBtn) saveBtn.onclick = () => {
      const calc = recalc();
      const get = k => +document.getElementById(`ef-${k}`).value || 0;
      const db = Store.load();
      // create new version (history)
      const newVersion = {
        ...est, id: uid('EST'), version: est.version + 1,
        vendorCost: get('vendorCost'), freight: get('freight'), packing: get('packing'), inspection: get('inspection'),
        documentation: get('documentation'), bankCharges: get('bankCharges'), misc: get('misc'),
        currency: document.getElementById('ef-currency').value, conversionRate: get('conversion'),
        marginType: calc.marginType, marginValue: calc.marginValue,
        totalCost: calc.totalCost, sellingPrice: calc.sellingPrice, grossProfit: calc.grossProfit, grossMarginPct: calc.grossMarginPct,
        approvalRequired: calc.grossMarginPct < this.MARGIN_THRESHOLD,
        approvalStatus: calc.grossMarginPct < this.MARGIN_THRESHOLD ? 'Pending' : 'Not Required',
        previousVersionId: est.id, preparedBy: Auth.currentUser().id, createdAt: todayISO(),
      };
      db.estimations.push(newVersion);
      Store.save();
      logActivity('estimation', newVersion.id, 'revised', 'sellingPrice', est.sellingPrice, newVersion.sellingPrice, `New version v${newVersion.version} created`);
      if (newVersion.approvalRequired) {
        const mgmt = db.users.find(u => u.role === 'Management');
        if (mgmt) notify(mgmt.id, 'Estimation requires approval', `Estimation for ${rfq ? rfq.rfqNumber : ''} has margin ${newVersion.grossMarginPct}% — below threshold`, '#/estimation');
      }
      if (rfq && rfq.status !== 'Estimation Ready' && !['Quotation Submitted','Won','Lost','Follow-Up'].includes(rfq.status)) {
        rfq.status = 'Estimation Ready'; Store.save();
        logActivity('rfq', rfq.id, 'status_changed', 'status', null, 'Estimation Ready');
      }
      UI.closeModal();
      UI.toast(`New estimation version v${newVersion.version} saved`);
      this.render();
    };
  },

  /* Helper used by RFQ detail to create estimation if not exists */
  createForRFQ(rfq) {
    const db = Store.load();
    const itemQuotes = db.rfq_items.filter(it => it.rfqId === rfq.id).flatMap(it => db.vendor_quotes.filter(q => q.rfqItemId === it.id));
    const selected = db.vendor_enquiries.filter(e => e.rfqId === rfq.id && e.selected).map(e => db.vendor_quotes.find(q => q.enquiryId === e.id)).filter(Boolean);
    const basis = selected.length ? selected : itemQuotes;
    const vendorCost = basis.reduce((s,q) => s + q.quotedPrice, 0) || 10000;
    const freight = basis.reduce((s,q) => s + (q.freight||0), 0);
    const packing = basis.reduce((s,q) => s + (q.packing||0), 0);
    const inspection = basis.reduce((s,q) => s + (q.inspection||0), 0);
    const documentation = 200, bank = 150, misc = 100;
    const totalCost = vendorCost + freight + packing + inspection + documentation + bank + misc;
    const marginValue = 15;
    const sellingPrice = Math.round(totalCost * (1 + marginValue / 100));
    const grossProfit = sellingPrice - totalCost;
    const est = {
      id: uid('EST'), rfqId: rfq.id, version: 1,
      vendorCost, freight, packing, inspection, documentation, bankCharges: bank, misc,
      currency: 'USD', conversionRate: 1, marginType: 'percentage', marginValue,
      totalCost, sellingPrice, grossProfit, grossMarginPct: +(grossProfit/sellingPrice*100).toFixed(2),
      approvalRequired: false, approvalStatus: 'Not Required',
      preparedBy: Auth.currentUser().id, createdAt: todayISO(),
    };
    db.estimations.push(est);
    Store.save();
    logActivity('estimation', est.id, 'created', null, null, null, `Estimation created for ${rfq.rfqNumber}`);
    return est;
  },
};
