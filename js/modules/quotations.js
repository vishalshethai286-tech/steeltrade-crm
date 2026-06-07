/* ============================================================================
   Quotation Module — generation from estimation, status workflow, PDF/print
   ========================================================================== */
const Quotations = {
  state: { page: 1, pageSize: 10, search: '', status: '' },

  render(parts) {
    if (parts && parts[0]) return this.renderDetail(parts[0]);
    this.renderList();
  },

  renderList() {
    const content = document.getElementById('page-content');
    const db = Store.load();
    const s = this.state;

    let rows = db.quotations.filter(q => {
      const cust = Store.find('customers', q.customerId);
      if (s.search && !(`${q.quotationNumber} ${cust ? cust.companyName : ''}`.toLowerCase().includes(s.search.toLowerCase()))) return false;
      if (s.status && q.status !== s.status) return false;
      return true;
    }).sort((a,b) => new Date(b.quotationDate) - new Date(a.quotationDate));

    const totalPages = Math.max(1, Math.ceil(rows.length / s.pageSize));
    s.page = Math.min(s.page, totalPages);
    const pageRows = rows.slice((s.page - 1) * s.pageSize, s.page * s.pageSize);

    content.innerHTML = `
      ${UI.pageHeader('Quotations', `${db.quotations.length} quotations · total value ${fmtMoney(db.quotations.reduce((s,q)=>s+q.value,0))}`,
        UI.btn('Export CSV', { id: 'btn-export-quotes', icon: UI.icon('download', 15) })
      )}
      <div class="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-5">
        ${UI.kpiCard({ label: 'Won', value: db.quotations.filter(q=>q.status==='Won').length, sub: fmtMoney(db.quotations.filter(q=>q.status==='Won').reduce((s,q)=>s+q.value,0)), icon: 'target', color: 'emerald' })}
        ${UI.kpiCard({ label: 'Under Negotiation', value: db.quotations.filter(q=>q.status==='Under Negotiation').length, sub: 'active discussions', icon: 'clipboard', color: 'amber' })}
        ${UI.kpiCard({ label: 'Submitted', value: db.quotations.filter(q=>q.status==='Submitted').length, sub: 'awaiting customer response', icon: 'mail', color: 'indigo' })}
        ${UI.kpiCard({ label: 'Lost', value: db.quotations.filter(q=>q.status==='Lost').length, sub: 'see lost analysis in Reports', icon: 'alert', color: 'rose' })}
      </div>
      ${UI.filterBar('quo-filters', [
        { type: 'search', id: 'f-search', label: 'Search', placeholder: 'Quotation number, customer…', value: s.search },
        { type: 'select', id: 'f-status', label: 'Status', options: QUOTATION_STATUSES, value: s.status },
      ])}
      ${UI.card(`
        ${UI.table([
          { key: 'num', label: 'Quotation #', render: r => `<a href="#/quotations/${r.id}" class="font-medium text-brand-700 hover:underline">${r.quotationNumber}</a><div class="text-xs text-ink-400">v${r.version} · ${fmtDate(r.quotationDate)}</div>` },
          { key: 'customer', label: 'Customer', render: r => { const c = Store.find('customers', r.customerId); return c ? `<a href="#/customers/${c.id}" class="hover:text-brand-700">${escapeHtml(c.companyName)}</a>` : '—'; } },
          { key: 'rfq', label: 'RFQ Ref', render: r => { const rfq = Store.find('rfqs', r.rfqId); return rfq ? `<a href="#/rfqs/${rfq.id}" class="text-ink-500 hover:text-brand-700">${rfq.rfqNumber}</a>` : '—'; } },
          { key: 'value', label: 'Value', render: r => `<span class="font-medium">${fmtMoney(r.value, r.currency)}</span>` },
          { key: 'validity', label: 'Validity', render: r => fmtDate(r.validity) },
          { key: 'status', label: 'Status', render: r => UI.badge(r.status) },
          { key: 'actions', label: '', cellCls: 'text-right', render: r => `<a href="#/quotations/${r.id}" class="p-1.5 inline-block rounded-md text-ink-400 hover:text-brand-600 hover:bg-brand-50" title="View">${UI.icon('eye',15)}</a>` },
        ], pageRows, { emptyTitle: 'No quotations yet', emptyMsg: 'Quotations are generated from approved estimations once RFQs reach the estimation stage.' })}
        ${UI.pagination(s.page, totalPages, 'quo')}
      `)}
    `;

    const debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
    document.getElementById('f-search').addEventListener('input', debounce(e => { s.search = e.target.value; s.page = 1; this.renderList(); }, 250));
    document.getElementById('f-status').addEventListener('change', e => { s.status = e.target.value; s.page = 1; this.renderList(); });
    content.querySelectorAll('.quo-page-btn').forEach(b => b.addEventListener('click', () => { s.page = +b.dataset.page; this.renderList(); }));
    document.getElementById('btn-export-quotes').onclick = () => UI.exportCSV('quotations.csv', rows, [
      { key: 'quotationNumber', label: 'Quotation #' },
      { value: r => { const c = Store.find('customers', r.customerId); return c ? c.companyName : ''; }, label: 'Customer' },
      { value: r => { const rfq = Store.find('rfqs', r.rfqId); return rfq ? rfq.rfqNumber : ''; }, label: 'RFQ Ref' },
      { key: 'quotationDate', label: 'Date' }, { key: 'validity', label: 'Validity' },
      { key: 'currency', label: 'Currency' }, { key: 'incoterm', label: 'Incoterms' },
      { key: 'value', label: 'Value' }, { key: 'status', label: 'Status' },
    ]);
  },

  /* ----------------------- Create from Estimation ----------------------- */
  openCreateFromEstimation(estimation, rfq) {
    const customer = Store.find('customers', rfq.customerId);
    const db = Store.load();
    UI.openModal(`Generate Quotation from Estimation`, `
      <div class="mb-3 p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-sm text-emerald-800">
        Generating from estimation: Total cost ${fmtMoney(estimation.totalCost)} → Selling price <strong>${fmtMoney(estimation.sellingPrice)}</strong> (${estimation.grossMarginPct}% margin)
      </div>
      <form id="quo-form" class="grid grid-cols-1 sm:grid-cols-2 gap-4">
        ${UI.field('Quotation Date', UI.input('qf-date', 'date', todayISO()), { required: true })}
        ${UI.field('Validity', UI.input('qf-validity', 'date', todayISO(30)), { required: true })}
        ${UI.field('Currency', UI.select('qf-currency', CURRENCIES, estimation.currency))}
        ${UI.field('Incoterms', UI.select('qf-incoterm', INCOTERMS))}
        ${UI.field('Payment Terms', UI.input('qf-payment', 'text', '30% Advance / 70% Against B/L copy'), { span: 2 })}
        ${UI.field('Delivery Terms', UI.input('qf-delivery', 'text', '6-8 weeks from order confirmation & advance receipt'), { span: 2 })}
        ${UI.field('Inspection Terms', UI.input('qf-inspection', 'text', 'Third-party inspection by SGS/BV at supplier works'), { span: 2 })}
        ${UI.field('Packing Terms', UI.input('qf-packing', 'text', 'Seaworthy export packing in wooden cases / bundles'), { span: 2 })}
        ${UI.field('Warranty / Guarantee Clause', UI.input('qf-warranty', 'text', '12 months from date of delivery against manufacturing defects'), { span: 2 })}
        ${UI.field('Special Notes', UI.textarea('qf-notes', '', 2), { span: 2 })}
      </form>
      <div class="flex justify-end gap-2 mt-6 pt-4 border-t border-ink-100">${UI.btn('Cancel', { id: 'qf-cancel' })}${UI.btn('Generate Quotation', { id: 'qf-save', variant: 'primary' })}</div>
    `, { width: 'max-w-2xl' });

    document.getElementById('qf-cancel').onclick = UI.closeModal;
    document.getElementById('qf-save').onclick = () => {
      const user = Auth.currentUser();
      const quotationNumber = 'QTN-' + (5000 + db.quotations.length + 1);
      const q = {
        id: uid('QUO'), quotationNumber, customerId: customer.id, rfqId: rfq.id, estimationId: estimation.id,
        quotationDate: document.getElementById('qf-date').value, validity: document.getElementById('qf-validity').value,
        currency: document.getElementById('qf-currency').value, incoterm: document.getElementById('qf-incoterm').value,
        paymentTerms: document.getElementById('qf-payment').value.trim(),
        deliveryTerms: document.getElementById('qf-delivery').value.trim(),
        inspectionTerms: document.getElementById('qf-inspection').value.trim(),
        packingTerms: document.getElementById('qf-packing').value.trim(),
        warranty: document.getElementById('qf-warranty').value.trim(),
        specialNotes: document.getElementById('qf-notes').value.trim(),
        status: 'Draft', version: 1, value: estimation.sellingPrice,
        createdBy: user.id, createdAt: todayISO(), revisions: [],
      };
      db.quotations.push(q);
      rfq.status = 'Quotation Submitted';
      customer.lastQuotationDate = q.quotationDate;
      customer.totalQuotationValue = (customer.totalQuotationValue || 0) + q.value;
      Store.save();
      logActivity('quotation', q.id, 'created', null, null, null, `Quotation ${quotationNumber} generated from estimation for ${customer.companyName}`);
      logActivity('rfq', rfq.id, 'status_changed', 'status', rfq.status, 'Quotation Submitted');
      UI.closeModal();
      UI.toast(`Quotation ${quotationNumber} created as Draft`);
      location.hash = `#/quotations/${q.id}`;
    };
  },

  /* ----------------------------- Detail / Workflow ----------------------------- */
  renderDetail(id) {
    const content = document.getElementById('page-content');
    const db = Store.load();
    const q = Store.find('quotations', id);
    if (!q) { content.innerHTML = UI.emptyState('Quotation not found', 'This quotation does not exist or was removed.', UI.btn('Back to Quotations', { variant: 'primary', attrs: `onclick="location.hash='#/quotations'"` })); return; }

    const customer = Store.find('customers', q.customerId);
    const rfq = Store.find('rfqs', q.rfqId);
    const items = rfq ? db.rfq_items.filter(it => it.rfqId === rfq.id) : [];
    const estimation = q.estimationId ? Store.find('estimations', q.estimationId) : null;
    const canWrite = Auth.can('quotations', 'w');
    const order = db.sales_orders.find(o => o.quotationId === q.id);

    content.innerHTML = `
      <div class="mb-4 flex items-center justify-between flex-wrap gap-2">
        <a href="#/quotations" class="inline-flex items-center gap-1.5 text-sm text-ink-500 hover:text-brand-600 font-medium">${UI.icon('chevLeft', 16)} Back to Quotations</a>
        <div class="flex gap-2 flex-wrap no-print">
          ${UI.btn('Print / PDF', { id: 'btn-print-quote', icon: UI.icon('print', 15) })}
          ${UI.btn('Email to Customer', { id: 'btn-email-quote', icon: UI.icon('mail', 15) })}
          ${canWrite && q.status === 'Draft' ? UI.btn('Submit to Customer', { id: 'btn-submit-quote', variant: 'primary', icon: UI.icon('arrowRight',15) }) : ''}
          ${canWrite && ['Submitted','Revised'].includes(q.status) ? UI.btn('Mark Under Negotiation', { id: 'btn-negotiate', variant: 'secondary' }) : ''}
          ${canWrite && ['Submitted','Revised','Under Negotiation'].includes(q.status) ? UI.btn('Create Revision', { id: 'btn-revise', variant: 'secondary', icon: UI.icon('edit',15) }) : ''}
          ${canWrite && !['Won','Lost','Draft'].includes(q.status) ? UI.btn('Mark Won', { id: 'btn-won', variant: 'primary', icon: UI.icon('check',15) }) : ''}
          ${canWrite && !['Won','Lost','Draft'].includes(q.status) ? UI.btn('Mark Lost', { id: 'btn-lost', variant: 'danger', icon: UI.icon('x',15) }) : ''}
          ${order ? UI.btn('View Sales Order', { id: 'btn-view-so', variant: 'secondary', icon: UI.icon('package',15) }) : ''}
        </div>
      </div>

      <div class="bg-white rounded-xl border border-ink-200 p-5 mb-6 no-print">
        <div class="flex items-center gap-2 flex-wrap mb-1">
          <h1 class="text-xl font-bold text-ink-900">${q.quotationNumber}</h1>
          ${UI.badge(q.status)}<span class="text-xs text-ink-400">Version ${q.version}</span>
        </div>
        <div class="text-sm text-ink-500">${customer ? `<a href="#/customers/${customer.id}" class="hover:text-brand-700 font-medium">${escapeHtml(customer.companyName)}</a>` : ''} ${rfq ? `· RFQ Ref: <a href="#/rfqs/${rfq.id}" class="hover:text-brand-700">${rfq.rfqNumber}</a>` : ''}</div>
        <div class="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-4 pt-4 border-t border-ink-100">
          ${Customers.miniStat('Quotation Date', fmtDate(q.quotationDate))}
          ${Customers.miniStat('Validity', fmtDate(q.validity))}
          ${Customers.miniStat('Currency / Incoterm', `${q.currency} · ${q.incoterm}`)}
          ${Customers.miniStat('Quotation Value', fmtMoney(q.value, q.currency), true)}
        </div>
      </div>

      <div id="print-area">
        ${this.renderPrintTemplate(q, customer, rfq, items, estimation)}
      </div>
    `;

    document.getElementById('btn-print-quote').onclick = () => window.print();
    document.getElementById('btn-email-quote').onclick = () => {
      const contact = customer ? db.customer_contacts.find(c => c.customerId === customer.id && c.isPrimary) : null;
      UI.toast(`Quotation emailed to ${contact ? contact.email : (customer ? customer.companyName : 'customer')} (simulated)`);
      logActivity('quotation', q.id, 'emailed', null, null, null, `Quotation ${q.quotationNumber} emailed to customer`);
    };
    const submitBtn = document.getElementById('btn-submit-quote');
    if (submitBtn) submitBtn.onclick = () => this.changeStatus(q, 'Submitted', () => this.autoCreateFollowUp(q, customer));
    const negBtn = document.getElementById('btn-negotiate');
    if (negBtn) negBtn.onclick = () => this.changeStatus(q, 'Under Negotiation');
    const reviseBtn = document.getElementById('btn-revise');
    if (reviseBtn) reviseBtn.onclick = () => this.openReviseModal(q);
    const wonBtn = document.getElementById('btn-won');
    if (wonBtn) wonBtn.onclick = () => this.markWon(q, customer, rfq);
    const lostBtn = document.getElementById('btn-lost');
    if (lostBtn) lostBtn.onclick = () => this.markLost(q, customer, rfq);
    const viewSoBtn = document.getElementById('btn-view-so');
    if (viewSoBtn) viewSoBtn.onclick = () => location.hash = `#/orders/${order.id}`;
  },

  changeStatus(q, status, then) {
    const old = q.status;
    q.status = status;
    Store.save();
    logActivity('quotation', q.id, 'status_changed', 'status', old, status);
    UI.toast(`Quotation marked as "${status}"`);
    if (then) then();
    this.renderDetail(q.id);
  },

  autoCreateFollowUp(q, customer) {
    const db = Store.load();
    const salesUser = db.users.find(u => u.id === q.createdBy) || db.users.find(u => u.role === 'Sales');
    const fu = {
      id: uid('FUP'), customerId: customer.id, rfqId: q.rfqId, quotationId: q.id,
      type: 'Buying Follow-up', dueDate: todayISO(5), assignedTo: salesUser.id, mode: 'Email',
      status: 'Pending', notes: `Auto-created after submission of ${q.quotationNumber}. Confirm receipt and gauge interest.`,
      nextAction: 'Call customer to confirm quotation receipt and discuss next steps', createdAt: todayISO(),
    };
    db.follow_ups.push(fu);
    Store.save();
    logActivity('quotation', q.id, 'followup_autocreated', null, null, null, `Follow-up auto-created for ${q.quotationNumber}`);
    notify(salesUser.id, 'Follow-up auto-created', `A buying follow-up for ${q.quotationNumber} is due ${fmtDate(fu.dueDate)}`, '#/followups');
  },

  openReviseModal(q) {
    UI.openModal(`Create Revision — ${q.quotationNumber}`, `
      <p class="text-sm text-ink-600 mb-4">This will create a new version of the quotation. The current version will be preserved in the revision history.</p>
      <form id="rev-form" class="grid grid-cols-1 sm:grid-cols-2 gap-4">
        ${UI.field('Revised Value', UI.input('rv-value', 'number', q.value), { required: true })}
        ${UI.field('New Validity Date', UI.input('rv-validity', 'date', todayISO(30)))}
        ${UI.field('Reason for Revision', UI.textarea('rv-reason', '', 2), { span: 2 })}
      </form>
      <div class="flex justify-end gap-2 mt-6 pt-4 border-t border-ink-100">${UI.btn('Cancel', { id: 'rv-cancel' })}${UI.btn('Save Revision', { id: 'rv-save', variant: 'primary' })}</div>
    `, { width: 'max-w-lg' });
    document.getElementById('rv-cancel').onclick = UI.closeModal;
    document.getElementById('rv-save').onclick = () => {
      const newValue = +document.getElementById('rv-value').value;
      if (!newValue) { UI.toast('Please enter a valid value', 'error'); return; }
      const reason = document.getElementById('rv-reason').value.trim();
      q.revisions = q.revisions || [];
      q.revisions.push({ version: q.version, value: q.value, validity: q.validity, status: q.status, revisedAt: todayISO(), reason });
      q.version += 1;
      q.value = newValue;
      q.validity = document.getElementById('rv-validity').value;
      q.status = 'Revised';
      Store.save();
      logActivity('quotation', q.id, 'revised', 'value', q.revisions[q.revisions.length-1].value, newValue, reason);
      UI.closeModal();
      UI.toast(`Revision v${q.version} created`);
      this.renderDetail(q.id);
    };
  },

  markWon(q, customer, rfq) {
    UI.confirm('Mark Quotation as Won', `Confirm that <strong>${q.quotationNumber}</strong> has been won by the customer? This will allow conversion to a Sales Order.`, () => {
      this.changeStatus(q, 'Won');
      if (rfq) { rfq.status = 'Won'; Store.save(); logActivity('rfq', rfq.id, 'status_changed', 'status', rfq.status, 'Won'); }
      customer.lastOrderDate = todayISO();
      customer.totalOrderValue = (customer.totalOrderValue || 0) + q.value;
      Store.save();
      UI.toast('Quotation marked as Won — you can now convert it to a Sales Order');
      setTimeout(() => Orders.openConvertModal(q), 400);
    }, { confirmLabel: 'Confirm Won' });
  },

  markLost(q, customer, rfq) {
    UI.openModal('Record Lost Enquiry', `
      <p class="text-sm text-ink-600 mb-4">Marking <strong>${q.quotationNumber}</strong> as lost. Please record the reason for analysis.</p>
      <form id="lost-form" class="grid grid-cols-1 sm:grid-cols-2 gap-4">
        ${UI.field('Lost Reason', UI.select('lf-reason', LOST_REASONS), { required: true })}
        ${UI.field('Competitor Name', UI.input('lf-competitor'))}
        ${UI.field('Competitor Price (if known)', UI.input('lf-compprice', 'number'))}
        ${UI.field('Our Price', UI.input('lf-ourprice', 'number', q.value))}
        ${UI.field('Remarks', UI.textarea('lf-remarks', '', 2), { span: 2 })}
      </form>
      <div class="flex justify-end gap-2 mt-6 pt-4 border-t border-ink-100">${UI.btn('Cancel', { id: 'lf-cancel' })}${UI.btn('Confirm Lost', { id: 'lf-save', variant: 'danger' })}</div>
    `, { width: 'max-w-xl' });
    document.getElementById('lf-cancel').onclick = UI.closeModal;
    document.getElementById('lf-save').onclick = () => {
      const db = Store.load();
      db.lost_records.push({
        id: uid('LST'), rfqId: rfq ? rfq.id : null, quotationId: q.id, customerId: customer.id,
        salesPersonId: q.createdBy, productCategory: rfq ? rfq.productCategory : '',
        reason: document.getElementById('lf-reason').value,
        competitorName: document.getElementById('lf-competitor').value.trim(),
        competitorPrice: +document.getElementById('lf-compprice').value || null,
        ourPrice: +document.getElementById('lf-ourprice').value || q.value,
        remarks: document.getElementById('lf-remarks').value.trim(),
        recordedAt: todayISO(),
      });
      Store.save();
      this.changeStatus(q, 'Lost');
      if (rfq) { rfq.status = 'Lost'; Store.save(); logActivity('rfq', rfq.id, 'status_changed', 'status', rfq.status, 'Lost'); }
      UI.closeModal();
      UI.toast('Quotation marked as Lost — recorded in lost enquiry analysis');
    };
  },

  renderPrintTemplate(q, customer, rfq, items, estimation) {
    const contact = customer ? Store.table('customer_contacts').find(c => c.customerId === customer.id && c.isPrimary) : null;
    const subtotal = q.value;
    return `
    <div class="bg-white rounded-xl border border-ink-200 p-8 lg:p-10 max-w-4xl mx-auto print:border-0 print:shadow-none">
      <div class="flex items-start justify-between border-b-2 border-ink-800 pb-6 mb-6">
        <div>
          <div class="flex items-center gap-2.5 mb-2">
            <div class="w-10 h-10 rounded-lg bg-brand-600 flex items-center justify-center">${UI.icon('building', 22)}</div>
            <div><div class="font-extrabold text-lg text-ink-900 tracking-tight">SteelTrade CRM Trading LLC</div><div class="text-xs text-ink-400">Pipes · Tubes · Flanges · Fittings — Export Division</div></div>
          </div>
          <div class="text-xs text-ink-500 leading-relaxed">P.O. Box 00000, Jebel Ali Free Zone, Dubai, UAE<br/>Tel: +971-4-000-0000 · export@steeltradecrm.com · www.steeltradecrm.com</div>
        </div>
        <div class="text-right">
          <div class="text-2xl font-extrabold text-brand-700 tracking-tight">QUOTATION</div>
          <div class="text-sm text-ink-600 mt-1">${q.quotationNumber}</div>
          <div class="text-xs text-ink-400 mt-0.5">Version ${q.version} · ${UI.badge(q.status)}</div>
        </div>
      </div>
      <div class="grid grid-cols-2 gap-6 mb-6 text-sm">
        <div>
          <div class="text-xs font-semibold text-ink-400 uppercase mb-1">To</div>
          <div class="font-semibold text-ink-800">${customer ? escapeHtml(customer.companyName) : ''}</div>
          <div class="text-ink-500">${customer ? `${escapeHtml(customer.city)}, ${escapeHtml(customer.country)}` : ''}</div>
          ${contact ? `<div class="text-ink-500 mt-1">Attn: ${escapeHtml(contact.name)}, ${escapeHtml(contact.designation)}<br/>${escapeHtml(contact.email)}</div>` : ''}
        </div>
        <div class="text-right">
          <div><span class="text-ink-400">Date:</span> <span class="font-medium text-ink-700">${fmtDate(q.quotationDate)}</span></div>
          <div><span class="text-ink-400">Validity:</span> <span class="font-medium text-ink-700">${fmtDate(q.validity)}</span></div>
          <div><span class="text-ink-400">RFQ Ref:</span> <span class="font-medium text-ink-700">${rfq ? rfq.rfqNumber : '—'}</span></div>
          <div><span class="text-ink-400">Currency:</span> <span class="font-medium text-ink-700">${q.currency}</span></div>
          <div><span class="text-ink-400">Incoterms:</span> <span class="font-medium text-ink-700">${q.incoterm}</span></div>
        </div>
      </div>
      <table class="w-full border-collapse text-sm mb-6">
        <thead><tr class="bg-ink-900 text-white">
          ${['#','Description','Size / Sched.','Grade / Std.','Qty','Unit'].map(h => `<th class="px-3 py-2 text-left text-xs font-semibold uppercase">${h}</th>`).join('')}
        </tr></thead>
        <tbody>${items.length ? items.map((it,i) => `
          <tr class="border-b border-ink-100">
            <td class="px-3 py-2 text-ink-500">${i+1}</td>
            <td class="px-3 py-2 font-medium text-ink-700">${escapeHtml(it.product)}${it.endConnection ? ` — ${escapeHtml(it.endConnection)}` : ''}${it.pressureClass && it.pressureClass !== '—' ? `, ${escapeHtml(it.pressureClass)}` : ''}</td>
            <td class="px-3 py-2 text-ink-600">${escapeHtml(it.size)} ${escapeHtml(it.schedule)}</td>
            <td class="px-3 py-2 text-ink-600">${escapeHtml(it.grade)}<br/><span class="text-xs text-ink-400">${escapeHtml(it.standard)}</span></td>
            <td class="px-3 py-2 text-ink-600">${it.quantity}</td>
            <td class="px-3 py-2 text-ink-600">${escapeHtml(it.unit)}</td>
          </tr>`).join('') : `<tr><td colspan="6" class="px-3 py-4 text-center text-ink-400">No line items linked</td></tr>`}
        </tbody>
      </table>
      <div class="flex justify-end mb-6">
        <div class="w-full sm:w-72">
          <div class="flex justify-between py-2 text-sm border-b border-ink-100"><span class="text-ink-500">Subtotal</span><span class="font-medium text-ink-700">${fmtMoney(subtotal, q.currency)}</span></div>
          <div class="flex justify-between py-2.5 text-base font-bold border-t-2 border-ink-800 mt-1"><span>Total Quotation Value</span><span class="text-brand-700">${fmtMoney(q.value, q.currency)}</span></div>
        </div>
      </div>
      <div class="grid sm:grid-cols-2 gap-4 text-xs text-ink-600 mb-6">
        <div><span class="font-semibold text-ink-800">Payment Terms:</span> ${escapeHtml(q.paymentTerms)}</div>
        <div><span class="font-semibold text-ink-800">Delivery Terms:</span> ${escapeHtml(q.deliveryTerms)}</div>
        <div><span class="font-semibold text-ink-800">Inspection Terms:</span> ${escapeHtml(q.inspectionTerms)}</div>
        <div><span class="font-semibold text-ink-800">Packing Terms:</span> ${escapeHtml(q.packingTerms)}</div>
        <div class="sm:col-span-2"><span class="font-semibold text-ink-800">Warranty / Guarantee:</span> ${escapeHtml(q.warranty)}</div>
        ${q.specialNotes ? `<div class="sm:col-span-2"><span class="font-semibold text-ink-800">Special Notes:</span> ${escapeHtml(q.specialNotes)}</div>` : ''}
      </div>
      <div class="text-xs text-ink-400 border-t border-ink-100 pt-4">This quotation is valid until ${fmtDate(q.validity)} and is subject to our standard terms & conditions of sale. Prices quoted are ${q.incoterm} unless otherwise stated. E. & O.E.</div>
      ${q.revisions && q.revisions.length ? `
        <div class="mt-6 pt-4 border-t border-ink-100 no-print">
          <div class="text-xs font-semibold text-ink-500 uppercase mb-2">Revision History</div>
          <div class="space-y-1.5">${q.revisions.map(r => `<div class="text-xs text-ink-500 flex items-center gap-2"><span class="px-1.5 py-0.5 rounded bg-ink-100 font-medium">v${r.version}</span> ${fmtMoney(r.value, q.currency)} · valid till ${fmtDate(r.validity)} · ${r.status} ${r.reason ? `— ${escapeHtml(r.reason)}` : ''} <span class="text-ink-300">(${fmtDate(r.revisedAt)})</span></div>`).join('')}</div>
        </div>` : ''}
    </div>`;
  },
};
