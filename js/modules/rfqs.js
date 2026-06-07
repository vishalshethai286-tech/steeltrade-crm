/* ============================================================================
   RFQ Module + Vendor Enquiry / Sourcing
   ========================================================================== */
const RFQs = {
  state: { page: 1, pageSize: 10, search: '', status: '', priority: '', source: '' },
  formItems: [],

  render(parts) {
    if (parts && parts[0]) return this.renderDetail(parts[0]);
    this.renderList();
  },

  renderList() {
    const content = document.getElementById('page-content');
    const db = Store.load();
    const s = this.state;

    let rows = db.rfqs.filter(r => {
      const cust = Store.find('customers', r.customerId);
      if (s.search && !(`${r.rfqNumber} ${cust ? cust.companyName : ''} ${r.productCategory}`.toLowerCase().includes(s.search.toLowerCase()))) return false;
      if (s.status && r.status !== s.status) return false;
      if (s.priority && r.priority !== s.priority) return false;
      if (s.source && r.source !== s.source) return false;
      return true;
    }).sort((a,b) => new Date(b.receivedDate) - new Date(a.receivedDate));

    const totalPages = Math.max(1, Math.ceil(rows.length / s.pageSize));
    s.page = Math.min(s.page, totalPages);
    const pageRows = rows.slice((s.page - 1) * s.pageSize, s.page * s.pageSize);
    const canWrite = Auth.can('rfqs', 'w');

    // Mini dashboard stats
    const open = db.rfqs.filter(r => !['Won','Lost'].includes(r.status));
    const overdue = db.rfqs.filter(r => !['Won','Lost','Quotation Submitted'].includes(r.status) && new Date(r.dueDate) < new Date(todayISO()));
    const urgent = db.rfqs.filter(r => r.priority === 'Urgent' && !['Won','Lost'].includes(r.status));

    content.innerHTML = `
      ${UI.pageHeader('RFQ Management', `${db.rfqs.length} requests for quotation · ${open.length} active`,
        canWrite ? UI.btn('New RFQ', { id: 'btn-add-rfq', variant: 'primary', icon: UI.icon('plus', 15) }) : ''
      )}
      <div class="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-5">
        ${UI.kpiCard({ label: 'Open RFQs', value: open.length, sub: 'in active pipeline', icon: 'file', color: 'brand' })}
        ${UI.kpiCard({ label: 'Overdue Submissions', value: overdue.length, sub: 'past due date', icon: 'alert', color: 'rose' })}
        ${UI.kpiCard({ label: 'Urgent Priority', value: urgent.length, sub: 'require immediate action', icon: 'clock', color: 'amber' })}
        ${UI.kpiCard({ label: 'Won This Period', value: db.rfqs.filter(r=>r.status==='Won').length, sub: fmtMoney(db.quotations.filter(q=>q.status==='Won').reduce((s,q)=>s+q.value,0)), icon: 'target', color: 'emerald' })}
      </div>
      ${UI.filterBar('rfq-filters', [
        { type: 'search', id: 'f-search', label: 'Search', placeholder: 'RFQ number, customer, product…', value: s.search },
        { type: 'select', id: 'f-status', label: 'Status', options: RFQ_STATUSES, value: s.status },
        { type: 'select', id: 'f-priority', label: 'Priority', options: PRIORITIES, value: s.priority },
        { type: 'select', id: 'f-source', label: 'Source', options: RFQ_SOURCES, value: s.source },
      ])}
      ${UI.card(`
        ${UI.table([
          { key: 'rfq', label: 'RFQ #', render: r => `<a href="#/rfqs/${r.id}" class="font-medium text-brand-700 hover:underline">${r.rfqNumber}</a><div class="text-xs text-ink-400">${fmtDate(r.receivedDate)}</div>` },
          { key: 'customer', label: 'Customer', render: r => { const c = Store.find('customers', r.customerId); return c ? `<a href="#/customers/${c.id}" class="hover:text-brand-700">${escapeHtml(c.companyName)}</a>` : '—'; } },
          { key: 'product', label: 'Product Category', render: r => escapeHtml(r.productCategory) },
          { key: 'source', label: 'Source', render: r => UI.badge(r.source) },
          { key: 'priority', label: 'Priority', render: r => UI.badge(r.priority) },
          { key: 'due', label: 'Due Date', render: r => `<span class="${new Date(r.dueDate) < new Date(todayISO()) && !['Won','Lost','Quotation Submitted'].includes(r.status) ? 'text-rose-600 font-medium' : ''}">${fmtDate(r.dueDate)}</span>` },
          { key: 'status', label: 'Status', render: r => UI.badge(r.status) },
          { key: 'actions', label: '', cellCls: 'text-right', render: r => `<a href="#/rfqs/${r.id}" class="p-1.5 inline-block rounded-md text-ink-400 hover:text-brand-600 hover:bg-brand-50" title="View">${UI.icon('eye',15)}</a>` },
        ], pageRows, { emptyTitle: 'No RFQs found', emptyMsg: 'Try adjusting your search or filters, or create a new RFQ.', emptyAction: canWrite ? UI.btn('New RFQ', { id: 'btn-add-rfq-empty', variant: 'primary', icon: UI.icon('plus',15) }) : '' })}
        ${UI.pagination(s.page, totalPages, 'rfq')}
      `)}
    `;

    const debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
    document.getElementById('f-search').addEventListener('input', debounce(e => { s.search = e.target.value; s.page = 1; this.renderList(); }, 250));
    ['status','priority','source'].forEach(k => { const el = document.getElementById('f-'+k); if (el) el.addEventListener('change', e => { s[k] = e.target.value; s.page = 1; this.renderList(); }); });
    content.querySelectorAll('.rfq-page-btn').forEach(b => b.addEventListener('click', () => { s.page = +b.dataset.page; this.renderList(); }));
    const addBtn = document.getElementById('btn-add-rfq'); if (addBtn) addBtn.onclick = () => this.openForm();
    const addBtnEmpty = document.getElementById('btn-add-rfq-empty'); if (addBtnEmpty) addBtnEmpty.onclick = () => this.openForm();
  },

  /* ----------------------------- RFQ Form (create) ----------------------------- */
  openForm(id, presetCustomerId) {
    const db = Store.load();
    this.formItems = [this.blankItem()];
    const customers = db.customers.filter(c => c.customerType !== 'Not Interested');
    const salesUsers = db.users.filter(u => u.role === 'Sales');
    const purchaseUsers = db.users.filter(u => u.role === 'Purchase');
    const estimationUsers = db.users.filter(u => u.role === 'Estimation');

    const renderModal = () => {
      const selectedCustomer = document.getElementById('rf-customer') ? document.getElementById('rf-customer').value : (presetCustomerId || (customers[0] && customers[0].id));
      const contacts = db.customer_contacts.filter(c => c.customerId === selectedCustomer);

      UI.openModal('Create New RFQ', `
        <form id="rfq-form" class="space-y-5">
          <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
            ${UI.field('Customer', UI.select('rf-customer', customers.map(c=>({value:c.id,label:c.companyName})), selectedCustomer), { required: true })}
            ${UI.field('Contact Person', UI.select('rf-contact', contacts.length ? contacts.map(c=>({value:c.id,label:`${c.name} (${c.designation})`})) : [{value:'',label:'No contacts available'}]))}
            ${UI.field('RFQ Source', UI.select('rf-source', RFQ_SOURCES))}
            ${UI.field('RFQ Received Date', UI.input('rf-received', 'date', todayISO()), { required: true })}
            ${UI.field('Submission Due Date', UI.input('rf-due', 'date', todayISO(14)), { required: true })}
            ${UI.field('Priority', UI.select('rf-priority', PRIORITIES, 'Medium'))}
            ${UI.field('Product Category', UI.select('rf-category', PRODUCT_CATEGORIES))}
            ${UI.field('Assign — Sales', UI.select('rf-sales', salesUsers.map(u=>({value:u.id,label:u.name}))))}
            ${UI.field('Assign — Purchase', UI.select('rf-purchase', purchaseUsers.map(u=>({value:u.id,label:u.name}))))}
          </div>
          ${UI.field('Notes', UI.textarea('rf-notes', '', 2))}

          <div>
            <div class="flex items-center justify-between mb-2">
              <label class="block text-xs font-semibold text-ink-700 uppercase tracking-wide">Line Items</label>
              ${UI.btn('Add Line Item', { id: 'rf-add-item', sm: true, icon: UI.icon('plus', 13) })}
            </div>
            <div id="rf-items-wrap" class="space-y-3"></div>
          </div>
        </form>
        <div class="flex justify-end gap-2 mt-6 pt-4 border-t border-ink-100">
          ${UI.btn('Cancel', { id: 'rf-cancel' })}
          ${UI.btn('Create RFQ', { id: 'rf-save', variant: 'primary' })}
        </div>
      `, { width: 'max-w-4xl' });

      this.renderItemRows();
      document.getElementById('rf-customer').onchange = renderModal;
      document.getElementById('rf-add-item').onclick = (e) => { e.preventDefault(); this.formItems.push(this.blankItem()); this.renderItemRows(); };
      document.getElementById('rf-cancel').onclick = UI.closeModal;
      document.getElementById('rf-save').onclick = () => this.saveNewRFQ(presetCustomerId);
    };
    renderModal();
  },

  blankItem() {
    return { product: PRODUCT_CATEGORIES[0], size: '', schedule: '', grade: MATERIAL_GRADES[0], standard: STANDARDS[0], quantity: '', unit: UNITS[0], endConnection: '', pressureClass: '', specialRequirements: '', requiredDelivery: todayISO(45), materialCodeId: null, materialCodeDesc: '' };
  },

  renderItemRows() {
    const wrap = document.getElementById('rf-items-wrap');
    wrap.innerHTML = this.formItems.map((it, i) => `
      <div class="border border-ink-200 rounded-xl p-4 relative" data-idx="${i}">
        ${this.formItems.length > 1 ? `<button class="rf-item-del absolute top-3 right-3 text-ink-300 hover:text-rose-600" data-idx="${i}">${UI.icon('trash',15)}</button>` : ''}
        <div class="flex items-center justify-between mb-3 pr-8">
          <div class="text-xs font-semibold text-ink-500">Item ${i + 1}</div>
          <button type="button" class="rf-item-pick text-xs font-medium text-brand-600 hover:text-brand-800 inline-flex items-center gap-1 px-2 py-1 rounded-md hover:bg-brand-50" data-idx="${i}">${UI.icon('search', 13)} Select from Material Code Database</button>
        </div>
        ${it.materialCodeId ? `<div class="mb-3 px-3 py-2 rounded-lg bg-brand-50 border border-brand-200 text-xs flex items-center justify-between gap-2">
          <span><span class="font-mono font-semibold text-brand-700">${escapeHtml((Store.find('material_codes', it.materialCodeId) || {}).code || '')}</span> <span class="text-ink-500">— ${escapeHtml(it.materialCodeDesc)}</span></span>
          <button type="button" class="rf-item-clear-code text-ink-400 hover:text-rose-600" data-idx="${i}" title="Clear linked code">${UI.icon('x', 13)}</button>
        </div>` : ''}
        <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">
          ${UI.field('Product', UI.select(`it-product-${i}`, PRODUCT_CATEGORIES, it.product))}
          ${UI.field('Size', UI.input(`it-size-${i}`, 'text', it.size, 'placeholder="e.g. 6\\""'))}
          ${UI.field('Schedule / Thickness', UI.input(`it-schedule-${i}`, 'text', it.schedule, 'placeholder="SCH 40 / 10mm"'))}
          ${UI.field('Grade / Material', UI.select(`it-grade-${i}`, MATERIAL_GRADES, it.grade))}
          ${UI.field('Standard / Spec', UI.select(`it-standard-${i}`, STANDARDS, it.standard))}
          ${UI.field('Quantity', UI.input(`it-qty-${i}`, 'number', it.quantity))}
          ${UI.field('Unit', UI.select(`it-unit-${i}`, UNITS, it.unit))}
          ${UI.field('End Connection', UI.input(`it-end-${i}`, 'text', it.endConnection, 'placeholder="Buttweld / Flanged"'))}
          ${UI.field('Pressure Class', UI.input(`it-pressure-${i}`, 'text', it.pressureClass, 'placeholder="150# / PN16"'))}
          ${UI.field('Required Delivery', UI.input(`it-delivery-${i}`, 'date', it.requiredDelivery))}
          ${UI.field('Special Requirements', UI.input(`it-special-${i}`, 'text', it.specialRequirements), { span: 2 })}
        </div>
      </div>
    `).join('');
    wrap.querySelectorAll('.rf-item-del').forEach(b => b.addEventListener('click', (e) => {
      e.preventDefault();
      this.formItems.splice(+b.dataset.idx, 1);
      this.renderItemRows();
    }));
    wrap.querySelectorAll('.rf-item-clear-code').forEach(b => b.addEventListener('click', (e) => {
      e.preventDefault();
      const idx = +b.dataset.idx;
      this.formItems[idx].materialCodeId = null;
      this.formItems[idx].materialCodeDesc = '';
      this.renderItemRows();
    }));
    wrap.querySelectorAll('.rf-item-pick').forEach(b => b.addEventListener('click', (e) => {
      e.preventDefault();
      const idx = +b.dataset.idx;
      MaterialCodePicker.open((rec) => {
        const it = this.formItems[idx];
        const a = rec.attributes || {};
        it.materialCodeId = rec.id;
        it.materialCodeDesc = rec.description;
        const cat = MC_CATEGORY_CONFIGS.find(c => c.key === rec.categoryKey);
        if (cat) it.product = PRODUCT_CATEGORIES.find(p => p.toLowerCase().includes(cat.name.toLowerCase().split(' ')[0].toLowerCase())) || it.product;
        if (a.size) it.size = a.size.name.replace(/^NPS\s*/, '');
        if (a.schedule) it.schedule = a.schedule.name;
        if (a.grade) it.grade = MATERIAL_GRADES.find(g => g.toLowerCase().includes(a.grade.abbreviation.toLowerCase().replace(/^[a-z]+/i, '').slice(0, 3))) || it.grade;
        if (a.standard) it.standard = STANDARDS.find(s => s.toLowerCase().includes(a.standard.name.toLowerCase().replace('astm ', '').replace('asme ', ''))) || it.standard;
        if (a.conn) it.endConnection = a.conn.name;
        if (a.face && a.ftype) it.endConnection = `${a.ftype.name} / ${a.face.name}`;
        if (a.schedule && a.schedule.group === 'Class') it.pressureClass = a.schedule.abbreviation + '#';
        UI.toast(`Linked material code ${rec.code} — fields auto-filled`);
        this.renderItemRows();
      }, { onManual: () => UI.toast('Continue entering item details manually', 'info') });
    }));
  },

  collectItems() {
    return this.formItems.map((it, i) => ({
      id: uid('RIT'),
      materialCodeId: it.materialCodeId || null,
      materialCodeDesc: it.materialCodeDesc || '',
      product: document.getElementById(`it-product-${i}`).value,
      size: document.getElementById(`it-size-${i}`).value.trim(),
      schedule: document.getElementById(`it-schedule-${i}`).value.trim(),
      grade: document.getElementById(`it-grade-${i}`).value,
      standard: document.getElementById(`it-standard-${i}`).value,
      quantity: +document.getElementById(`it-qty-${i}`).value || 0,
      unit: document.getElementById(`it-unit-${i}`).value,
      endConnection: document.getElementById(`it-end-${i}`).value.trim(),
      pressureClass: document.getElementById(`it-pressure-${i}`).value.trim(),
      specialRequirements: document.getElementById(`it-special-${i}`).value.trim(),
      requiredDelivery: document.getElementById(`it-delivery-${i}`).value,
    }));
  },

  saveNewRFQ(presetCustomerId) {
    const customerId = document.getElementById('rf-customer').value;
    if (!customerId) { UI.toast('Please select a customer', 'error'); return; }
    const db = Store.load();
    const user = Auth.currentUser();
    const items = this.collectItems();
    if (!items.length || !items[0].quantity) { UI.toast('Please add at least one valid line item with quantity', 'error'); return; }

    const rfqNumber = 'RFQ-' + (1000 + db.rfqs.length + 1);
    const rfq = {
      id: uid('RFQ'), rfqNumber,
      customerId, contactId: document.getElementById('rf-contact').value || null,
      receivedDate: document.getElementById('rf-received').value, dueDate: document.getElementById('rf-due').value,
      source: document.getElementById('rf-source').value, productCategory: document.getElementById('rf-category').value,
      priority: document.getElementById('rf-priority').value, status: 'Received',
      assignedSales: document.getElementById('rf-sales').value, assignedPurchase: document.getElementById('rf-purchase').value,
      assignedEstimation: (db.users.find(u=>u.role==='Estimation')||{}).id,
      attachments: [], notes: document.getElementById('rf-notes').value.trim(),
      createdAt: todayISO(), createdBy: user.id,
    };
    db.rfqs.push(rfq);
    items.forEach(it => { it.rfqId = rfq.id; db.rfq_items.push(it); });

    const cust = Store.find('customers', customerId);
    cust.lastRfqDate = rfq.receivedDate;
    Store.save();
    logActivity('rfq', rfq.id, 'created', null, null, null, `RFQ ${rfqNumber} created for ${cust.companyName}`);
    notify(rfq.assignedSales, 'New RFQ assigned', `${rfqNumber} has been assigned to you for ${cust.companyName}`, `#/rfqs/${rfq.id}`);
    notify(rfq.assignedPurchase, 'RFQ created', `${rfqNumber} created — review for vendor sourcing`, `#/rfqs/${rfq.id}`);
    UI.closeModal();
    UI.toast(`RFQ ${rfqNumber} created successfully`);
    location.hash = `#/rfqs/${rfq.id}`;
  },

  /* ----------------------------- RFQ Detail ----------------------------- */
  renderDetail(id) {
    const content = document.getElementById('page-content');
    const db = Store.load();
    const rfq = Store.find('rfqs', id);
    if (!rfq) { content.innerHTML = UI.emptyState('RFQ not found', 'This RFQ does not exist or was removed.', UI.btn('Back to RFQs', { variant: 'primary', attrs: `onclick="location.hash='#/rfqs'"` })); return; }

    const customer = Store.find('customers', rfq.customerId);
    const contact = rfq.contactId ? Store.find('customer_contacts', rfq.contactId) : null;
    const items = db.rfq_items.filter(it => it.rfqId === id);
    const salesUser = Store.find('users', rfq.assignedSales);
    const purchaseUser = Store.find('users', rfq.assignedPurchase);
    const estimation = db.estimations.find(e => e.rfqId === id);
    const quotation = db.quotations.find(q => q.rfqId === id);
    const canWrite = Auth.can('rfqs', 'w');

    content.innerHTML = `
      <div class="mb-4 flex items-center justify-between">
        <a href="#/rfqs" class="inline-flex items-center gap-1.5 text-sm text-ink-500 hover:text-brand-600 font-medium">${UI.icon('chevLeft', 16)} Back to RFQs</a>
      </div>
      <div class="bg-white rounded-xl border border-ink-200 p-5 lg:p-6 mb-6">
        <div class="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div>
            <div class="flex items-center gap-2 flex-wrap">
              <h1 class="text-xl font-bold text-ink-900">${rfq.rfqNumber}</h1>
              ${UI.badge(rfq.status)}${UI.badge(rfq.priority)}
            </div>
            <div class="text-sm text-ink-500 mt-1">${customer ? `<a href="#/customers/${customer.id}" class="hover:text-brand-700 font-medium">${escapeHtml(customer.companyName)}</a>` : '—'} ${contact ? `· ${escapeHtml(contact.name)} (${escapeHtml(contact.designation)})` : ''}</div>
          </div>
          <div class="flex gap-2 flex-wrap">
            ${canWrite ? `<select id="rfq-status-select" class="${'px-3 py-2 text-sm border border-ink-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-400'}">${RFQ_STATUSES.map(st=>`<option value="${st}" ${st===rfq.status?'selected':''}>${st}</option>`).join('')}</select>` : ''}
            ${canWrite && !['Won','Lost'].includes(rfq.status) && Auth.can('estimation','r') && !estimation && rfq.status !== 'Sent to Purchase' && rfq.status !== 'Vendor Pricing Awaited' ? UI.btn('Send to Purchase', { id: 'btn-send-purchase', variant: 'secondary', icon: UI.icon('truck',15) }) : ''}
            ${Auth.can('estimation','w') && !estimation && db.vendor_quotes.some(q=>items.some(it=>it.id===q.rfqItemId)) ? UI.btn('Create Estimation', { id: 'btn-create-estimation', variant: 'secondary', icon: UI.icon('dollar',15) }) : ''}
            ${estimation ? UI.btn('View Estimation', { id: 'btn-view-estimation', variant: 'secondary', icon: UI.icon('eye',15) }) : ''}
            ${canWrite && estimation && !quotation && Auth.can('quotations','w') ? UI.btn('Create Quotation', { id: 'btn-create-quote', variant: 'primary', icon: UI.icon('clipboard',15) }) : ''}
            ${quotation ? UI.btn('View Quotation', { id: 'btn-view-quote', variant: 'secondary', icon: UI.icon('eye',15) }) : ''}
          </div>
        </div>
        <div class="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-5 pt-5 border-t border-ink-100">
          ${Customers.miniStat('Received Date', fmtDate(rfq.receivedDate))}
          ${Customers.miniStat('Submission Due', fmtDate(rfq.dueDate))}
          ${Customers.miniStat('Source', rfq.source)}
          ${Customers.miniStat('Product Category', rfq.productCategory)}
          ${Customers.miniStat('Sales Owner', salesUser ? salesUser.name : '—')}
          ${Customers.miniStat('Purchase Owner', purchaseUser ? purchaseUser.name : '—')}
          ${Customers.miniStat('Line Items', items.length)}
          ${Customers.miniStat('Attachments', rfq.attachments.length)}
        </div>
        ${rfq.attachments.length ? `<div class="mt-4 pt-4 border-t border-ink-100">
          <div class="text-xs font-medium text-ink-500 mb-1.5">Attachments</div>
          <div class="flex flex-wrap gap-2">${rfq.attachments.map(a => `<span class="inline-flex items-center gap-1.5 text-xs px-2.5 py-1.5 rounded-lg bg-ink-100 text-ink-600">${UI.icon('file',13)} ${escapeHtml(a.name)} <span class="text-ink-400">(${a.size})</span></span>`).join('')}</div>
        </div>` : ''}
        ${rfq.notes ? `<div class="mt-4 pt-4 border-t border-ink-100"><div class="text-xs font-medium text-ink-500 mb-1">Notes</div><p class="text-sm text-ink-600">${escapeHtml(rfq.notes)}</p></div>` : ''}
      </div>

      ${UI.card(`${UI.cardHeader('RFQ Line Items')}
        <div class="overflow-x-auto"><table class="w-full border-collapse min-w-[900px]">
          <thead class="bg-ink-50/80"><tr>
            ${['Product','Size','Schedule','Grade/Material','Standard','Qty','End Conn.','Pressure Class','Required Delivery'].map(h=>`<th class="px-4 py-2.5 text-left text-[11px] font-semibold text-ink-500 uppercase">${h}</th>`).join('')}
          </tr></thead>
          <tbody>${items.map(it => `<tr class="border-t border-ink-100">
            <td class="px-4 py-2.5 text-sm font-medium text-ink-700">${escapeHtml(it.product)}</td>
            <td class="px-4 py-2.5 text-sm text-ink-600">${escapeHtml(it.size)}</td>
            <td class="px-4 py-2.5 text-sm text-ink-600">${escapeHtml(it.schedule)}</td>
            <td class="px-4 py-2.5 text-sm text-ink-600">${escapeHtml(it.grade)}</td>
            <td class="px-4 py-2.5 text-sm text-ink-600">${escapeHtml(it.standard)}</td>
            <td class="px-4 py-2.5 text-sm text-ink-600">${it.quantity} ${escapeHtml(it.unit)}</td>
            <td class="px-4 py-2.5 text-sm text-ink-600">${escapeHtml(it.endConnection)||'—'}</td>
            <td class="px-4 py-2.5 text-sm text-ink-600">${escapeHtml(it.pressureClass)||'—'}</td>
            <td class="px-4 py-2.5 text-sm text-ink-600">${fmtDate(it.requiredDelivery)}</td>
          </tr>${it.specialRequirements ? `<tr class="border-t border-ink-50 bg-amber-50/40"><td colspan="9" class="px-4 py-2 text-xs text-amber-700"><strong>Special requirement:</strong> ${escapeHtml(it.specialRequirements)}</td></tr>` : ''}`).join('')}</tbody>
        </table></div>
      `, 'mb-6')}

      ${this.renderVendorSourcing(rfq, items, canWrite)}
    `;

    // status change
    const statusSel = document.getElementById('rfq-status-select');
    if (statusSel) statusSel.onchange = () => {
      const old = rfq.status;
      rfq.status = statusSel.value;
      Store.save();
      logActivity('rfq', rfq.id, 'status_changed', 'status', old, rfq.status);
      UI.toast(`RFQ status updated to "${rfq.status}"`);
      if (rfq.status === 'Lost' && Auth.can('rfqs','w')) this.promptLostReason(rfq, customer);
      this.renderDetail(id);
    };
    const btnSendPurchase = document.getElementById('btn-send-purchase');
    if (btnSendPurchase) btnSendPurchase.onclick = () => {
      rfq.status = 'Sent to Purchase'; Store.save();
      logActivity('rfq', rfq.id, 'status_changed', 'status', 'Received', 'Sent to Purchase');
      notify(rfq.assignedPurchase, 'RFQ sent to Purchase', `${rfq.rfqNumber} requires vendor sourcing`, `#/rfqs/${rfq.id}`);
      UI.toast('RFQ sent to Purchase for vendor sourcing');
      this.renderDetail(id);
    };
    const btnCreateEst = document.getElementById('btn-create-estimation');
    if (btnCreateEst) btnCreateEst.onclick = () => { Estimation.createForRFQ(rfq); UI.toast('Estimation created from vendor quotes'); this.renderDetail(id); };
    const btnViewEst = document.getElementById('btn-view-estimation');
    if (btnViewEst) btnViewEst.onclick = () => Estimation.openDetail(estimation.id);
    const btnCreateQuote = document.getElementById('btn-create-quote');
    if (btnCreateQuote) btnCreateQuote.onclick = () => Quotations.openCreateFromEstimation(estimation, rfq);
    const btnViewQuote = document.getElementById('btn-view-quote');
    if (btnViewQuote) btnViewQuote.onclick = () => location.hash = `#/quotations/${quotation.id}`;

    this.bindVendorSourcing(rfq, items);
  },

  promptLostReason(rfq, customer) {
    const salesUsers = Store.table('users');
    UI.openModal('Record Lost Enquiry Details', `
      <p class="text-sm text-ink-600 mb-4">This RFQ has been marked as <strong>Lost</strong>. Please record the reason for our analysis reports.</p>
      <form id="lost-form" class="grid grid-cols-1 sm:grid-cols-2 gap-4">
        ${UI.field('Lost Reason', UI.select('lf-reason', LOST_REASONS), { required: true })}
        ${UI.field('Competitor Name', UI.input('lf-competitor'))}
        ${UI.field('Competitor Price (if known)', UI.input('lf-compprice', 'number'))}
        ${UI.field('Our Quoted Price', UI.input('lf-ourprice', 'number'))}
        ${UI.field('Remarks', UI.textarea('lf-remarks', '', 2), { span: 2 })}
      </form>
      <div class="flex justify-end gap-2 mt-6 pt-4 border-t border-ink-100">${UI.btn('Skip', { id: 'lf-skip' })}${UI.btn('Save Lost Record', { id: 'lf-save', variant: 'primary' })}</div>
    `, { width: 'max-w-xl' });
    document.getElementById('lf-skip').onclick = UI.closeModal;
    document.getElementById('lf-save').onclick = () => {
      const db = Store.load();
      const quotation = db.quotations.find(q => q.rfqId === rfq.id);
      db.lost_records.push({
        id: uid('LST'), rfqId: rfq.id, quotationId: quotation ? quotation.id : null, customerId: customer.id,
        salesPersonId: rfq.assignedSales, productCategory: rfq.productCategory,
        reason: document.getElementById('lf-reason').value,
        competitorName: document.getElementById('lf-competitor').value.trim(),
        competitorPrice: +document.getElementById('lf-compprice').value || null,
        ourPrice: +document.getElementById('lf-ourprice').value || (quotation ? quotation.value : null),
        remarks: document.getElementById('lf-remarks').value.trim(),
        recordedAt: todayISO(),
      });
      if (quotation) quotation.status = 'Lost';
      Store.save();
      logActivity('rfq', rfq.id, 'lost_recorded', null, null, null, `Lost reason recorded: ${document.getElementById('lf-reason').value}`);
      UI.closeModal();
      UI.toast('Lost enquiry details recorded');
    };
  },

  /* ----------------------------- Vendor Sourcing Section ----------------------------- */
  renderVendorSourcing(rfq, items, canWrite) {
    const db = Store.load();
    return `<div class="space-y-6">` + items.map(item => {
      const enquiries = db.vendor_enquiries.filter(e => e.rfqItemId === item.id);
      const quotes = db.vendor_quotes.filter(q => q.rfqItemId === item.id);
      return `
        <div class="bg-white rounded-xl border border-ink-200">
          <div class="px-5 py-4 border-b border-ink-100 flex items-center justify-between flex-wrap gap-2">
            <div>
              <h3 class="font-semibold text-ink-900 text-sm">Vendor Sourcing — ${escapeHtml(item.product)} (${escapeHtml(item.size)}, ${escapeHtml(item.grade)})</h3>
              <p class="text-xs text-ink-400 mt-0.5">${enquiries.length} vendor(s) enquired · ${quotes.length} quote(s) received</p>
            </div>
            ${canWrite && Auth.can('vendors','r') ? UI.btn('Send Vendor Enquiry', { id: `send-enq-${item.id}`, sm: true, icon: UI.icon('plus',13) }) : ''}
          </div>
          <div class="p-5">
            ${quotes.length ? `<div class="overflow-x-auto"><table class="w-full border-collapse min-w-[760px]">
              <thead><tr>${['Vendor','Quoted Price','Lead Time','Freight + Pkg + Insp.','Validity','Remarks','Selected'].map(h=>`<th class="px-3 py-2 text-left text-[11px] font-semibold text-ink-500 uppercase">${h}</th>`).join('')}</tr></thead>
              <tbody>${quotes.map(q => {
                const vendor = Store.find('vendors', q.vendorId);
                const enquiry = Store.find('vendor_enquiries', q.enquiryId);
                const isBest = q.quotedPrice === Math.min(...quotes.map(x=>x.quotedPrice));
                return `<tr class="border-t border-ink-100 ${enquiry && enquiry.selected ? 'bg-emerald-50/50' : ''}">
                  <td class="px-3 py-2.5 text-sm font-medium text-ink-700"><a href="#/vendors/${vendor?vendor.id:''}" class="hover:text-brand-700">${vendor?escapeHtml(vendor.vendorName):'—'}</a></td>
                  <td class="px-3 py-2.5 text-sm ${isBest ? 'text-emerald-700 font-semibold' : 'text-ink-600'}">${fmtMoney(q.quotedPrice, q.currency)} ${isBest ? '<span class="text-[10px] bg-emerald-100 text-emerald-700 px-1.5 py-0.5 rounded ml-1">BEST</span>' : ''}</td>
                  <td class="px-3 py-2.5 text-sm text-ink-600">${q.leadTimeWeeks} wks</td>
                  <td class="px-3 py-2.5 text-sm text-ink-600">${fmtMoney(q.freight)} / ${fmtMoney(q.packing)} / ${fmtMoney(q.inspection)}</td>
                  <td class="px-3 py-2.5 text-sm text-ink-600">${fmtDate(q.validity)}</td>
                  <td class="px-3 py-2.5 text-xs text-ink-500 max-w-[180px] truncate" title="${escapeHtml(q.remarks)}">${escapeHtml(q.remarks)}</td>
                  <td class="px-3 py-2.5">${canWrite ? `<button class="select-vendor-btn ${enquiry && enquiry.selected ? 'text-emerald-600' : 'text-ink-300 hover:text-emerald-600'}" data-enq="${q.enquiryId}" data-item="${item.id}" title="Mark as selected vendor">${UI.icon(enquiry && enquiry.selected ? 'check' : 'target', 18)}</button>` : (enquiry && enquiry.selected ? UI.badge('Selected') : '')}</td>
                </tr>`;
              }).join('')}</tbody>
            </table></div>` : `<div class="text-sm text-ink-400 text-center py-6">No vendor quotes received yet for this item.</div>`}
            ${enquiries.filter(e => e.status !== 'Responded').length ? `<div class="mt-4 pt-4 border-t border-ink-100">
              <div class="text-xs font-medium text-ink-500 mb-2">Awaiting Vendor Response</div>
              <div class="flex flex-wrap gap-2">${enquiries.filter(e=>e.status!=='Responded').map(e => {
                const vendor = Store.find('vendors', e.vendorId);
                return `<span class="inline-flex items-center gap-1.5 text-xs px-2.5 py-1.5 rounded-lg bg-ink-100 text-ink-600">${vendor?escapeHtml(vendor.vendorName):''} ${UI.badge(e.status)}
                  ${canWrite ? `<button class="log-response-btn text-brand-600 hover:underline font-medium" data-enq="${e.id}" data-item="${item.id}">Log response</button>` : ''}</span>`;
              }).join('')}</div>
            </div>` : ''}
          </div>
        </div>`;
    }).join('') + `</div>`;
  },

  bindVendorSourcing(rfq, items) {
    items.forEach(item => {
      const btn = document.getElementById(`send-enq-${item.id}`);
      if (btn) btn.onclick = () => this.openSendEnquiryModal(rfq, item);
    });
    document.querySelectorAll('.log-response-btn').forEach(b => b.addEventListener('click', () => this.openLogResponseModal(rfq, b.dataset.enq, b.dataset.item)));
    document.querySelectorAll('.select-vendor-btn').forEach(b => b.addEventListener('click', () => {
      const db = Store.load();
      const itemId = b.dataset.item;
      db.vendor_enquiries.filter(e => e.rfqItemId === itemId).forEach(e => e.selected = (e.id === b.dataset.enq));
      Store.save();
      logActivity('rfq_item', itemId, 'vendor_selected', null, null, null, 'Selected vendor marked for sourcing');
      UI.toast('Vendor marked as selected for this item');
      this.renderDetail(rfq.id);
    }));
  },

  openLogResponseModal(rfq, enquiryId, itemId) {
    const db = Store.load();
    const enquiry = Store.find('vendor_enquiries', enquiryId);
    const vendor = Store.find('vendors', enquiry.vendorId);
    const item = Store.find('rfq_items', itemId);
    UI.openModal(`Log Vendor Response — ${vendor.vendorName}`, `
      <form id="vresp-form" class="grid grid-cols-1 sm:grid-cols-2 gap-4">
        ${UI.field('Quoted Unit Price', UI.input('vr-price', 'number'), { required: true })}
        ${UI.field('Currency', UI.select('vr-currency', CURRENCIES))}
        ${UI.field('Lead Time (weeks)', UI.input('vr-lead', 'number', 6))}
        ${UI.field('Validity Date', UI.input('vr-validity', 'date', todayISO(30)))}
        ${UI.field('Freight Cost', UI.input('vr-freight', 'number', 0))}
        ${UI.field('Packing Cost', UI.input('vr-packing', 'number', 0))}
        ${UI.field('Inspection Cost', UI.input('vr-inspection', 'number', 0))}
        ${UI.field('Attach Vendor Quote', `<label class="flex items-center gap-2 mt-2"><input type="checkbox" id="vr-attached" class="rounded border-ink-300 text-brand-600" checked /> <span class="text-sm text-ink-600">Document attached</span></label>`)}
        ${UI.field('Remarks', UI.textarea('vr-remarks', '', 2), { span: 2 })}
      </form>
      <div class="flex justify-end gap-2 mt-6 pt-4 border-t border-ink-100">${UI.btn('Cancel', { id: 'vr-cancel' })}${UI.btn('Save Response', { id: 'vr-save', variant: 'primary' })}</div>
    `, { width: 'max-w-xl' });
    document.getElementById('vr-cancel').onclick = UI.closeModal;
    document.getElementById('vr-save').onclick = () => {
      const price = +document.getElementById('vr-price').value;
      if (!price) { UI.toast('Quoted price is required', 'error'); return; }
      enquiry.status = 'Responded';
      enquiry.respondedDate = todayISO();
      db.vendor_quotes.push({
        id: uid('VQT'), enquiryId: enquiry.id, vendorId: vendor.id, rfqItemId: itemId,
        quotedPrice: price, currency: document.getElementById('vr-currency').value,
        leadTimeWeeks: +document.getElementById('vr-lead').value || 0,
        freight: +document.getElementById('vr-freight').value || 0,
        packing: +document.getElementById('vr-packing').value || 0,
        inspection: +document.getElementById('vr-inspection').value || 0,
        validity: document.getElementById('vr-validity').value,
        remarks: document.getElementById('vr-remarks').value.trim(),
        attached: document.getElementById('vr-attached').checked,
      });
      if (rfq.status === 'Vendor Pricing Awaited') { rfq.status = 'Estimation Ready'; logActivity('rfq', rfq.id, 'status_changed', 'status', 'Vendor Pricing Awaited', 'Estimation Ready'); }
      Store.save();
      logActivity('vendor_enquiry', enquiry.id, 'response_logged', null, null, null, `${vendor.vendorName} quoted ${fmtMoney(price)} for ${item.product}`);
      UI.closeModal();
      UI.toast('Vendor response recorded');
      this.renderDetail(rfq.id);
    };
  },

  openSendEnquiryModal(rfq, item) {
    const db = Store.load();
    const eligibleVendors = db.vendors.filter(v => v.productCategories.includes(item.product));
    const alreadySent = db.vendor_enquiries.filter(e => e.rfqItemId === item.id).map(e => e.vendorId);
    const available = eligibleVendors.filter(v => !alreadySent.includes(v.id));

    UI.openModal(`Send Vendor Enquiry — ${item.product}`, `
      <p class="text-sm text-ink-600 mb-3">Select one or more vendors who supply <strong>${escapeHtml(item.product)}</strong> to send a sourcing enquiry for this line item.</p>
      ${available.length ? `<div class="space-y-2 max-h-72 overflow-y-auto">${available.map(v => `
        <label class="flex items-center gap-3 p-3 border border-ink-200 rounded-lg cursor-pointer hover:border-brand-300 hover:bg-brand-50/40">
          <input type="checkbox" name="enq-vendor" value="${v.id}" class="rounded border-ink-300 text-brand-600 focus:ring-brand-400" />
          ${UI.avatar(v.vendorName, '#0f766e', 32)}
          <div class="min-w-0"><div class="text-sm font-medium text-ink-800">${escapeHtml(v.vendorName)}</div><div class="text-xs text-ink-400">${escapeHtml(v.country)} · ${escapeHtml(v.vendorType)}</div></div>
          <div class="ml-auto">${UI.ratingStars(Math.round((v.deliveryRating+v.priceRating+v.qualityRating)/3))}</div>
        </label>`).join('')}</div>` : `<div class="text-sm text-ink-400 py-6 text-center">All eligible vendors for this product category have already been sent an enquiry, or no vendors supply this category yet.</div>`}
      <div class="flex justify-end gap-2 mt-6 pt-4 border-t border-ink-100">
        ${UI.btn('Cancel', { id: 'enq-cancel' })}
        ${available.length ? UI.btn('Send Enquiry', { id: 'enq-send', variant: 'primary' }) : ''}
      </div>
    `, { width: 'max-w-lg' });
    document.getElementById('enq-cancel').onclick = UI.closeModal;
    const sendBtn = document.getElementById('enq-send');
    if (sendBtn) sendBtn.onclick = () => {
      const selected = [...document.querySelectorAll('input[name="enq-vendor"]:checked')].map(i => i.value);
      if (!selected.length) { UI.toast('Select at least one vendor', 'error'); return; }
      selected.forEach(vendorId => {
        db.vendor_enquiries.push({ id: uid('VEQ'), rfqItemId: item.id, rfqId: rfq.id, vendorId, sentDate: todayISO(), respondedDate: null, status: 'Pending', selected: false });
      });
      if (rfq.status === 'Received' || rfq.status === 'Under Review') { rfq.status = 'Vendor Pricing Awaited'; logActivity('rfq', rfq.id, 'status_changed', 'status', 'Received', 'Vendor Pricing Awaited'); }
      Store.save();
      logActivity('rfq_item', item.id, 'enquiry_sent', null, null, null, `Enquiry sent to ${selected.length} vendor(s)`);
      UI.closeModal();
      UI.toast(`Enquiry sent to ${selected.length} vendor(s)`);
      this.renderDetail(rfq.id);
    };
  },
};
