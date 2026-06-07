/* ============================================================================
   Customers module
   ========================================================================== */
const Customers = {
  state: { page: 1, pageSize: 10, search: '', type: '', grade: '', country: '', assignedTo: '' },

  render(parts) {
    if (parts && parts[0]) return this.renderProfile(parts[0]);
    this.renderList();
  },

  renderList() {
    const content = document.getElementById('page-content');
    const db = Store.load();
    const s = this.state;
    const users = db.users.filter(u => u.role === 'Sales' || u.role === 'Management');

    let rows = db.customers.filter(c => {
      if (s.search && !(`${c.companyName} ${c.code} ${c.country}`.toLowerCase().includes(s.search.toLowerCase()))) return false;
      if (s.type && c.customerType !== s.type) return false;
      if (s.grade && c.grade !== s.grade) return false;
      if (s.country && c.country !== s.country) return false;
      if (s.assignedTo && c.assignedTo !== s.assignedTo) return false;
      return true;
    });

    const dormant = db.customers.filter(c => c.customerType === 'Current' && c.lastRfqDate && daysBetween(c.lastRfqDate, todayISO()) > 90);

    const totalPages = Math.max(1, Math.ceil(rows.length / s.pageSize));
    s.page = Math.min(s.page, totalPages);
    const pageRows = rows.slice((s.page - 1) * s.pageSize, s.page * s.pageSize);

    const canWrite = Auth.can('customers', 'w');

    content.innerHTML = `
      ${UI.pageHeader('Customers', `${db.customers.length} accounts · ${db.customers.filter(c=>c.customerType==='Current').length} active`,
        `${UI.btn('Export CSV', { id: 'btn-export-customers', icon: UI.icon('download', 15) })}
         ${canWrite ? UI.btn('Import CSV', { id: 'btn-import-customers', icon: UI.icon('upload', 15) }) : ''}
         ${canWrite ? UI.btn('Add Customer', { id: 'btn-add-customer', variant: 'primary', icon: UI.icon('plus', 15) }) : ''}`
      )}
      ${dormant.length ? `<div class="mb-4 flex items-start gap-3 bg-amber-50 border border-amber-200 text-amber-800 rounded-xl px-4 py-3 text-sm">
        ${UI.icon('alert', 18)}<div><span class="font-semibold">${dormant.length} dormant customer(s)</span> — no RFQ received in over 90 days: ${dormant.slice(0,4).map(c=>escapeHtml(c.companyName)).join(', ')}${dormant.length>4 ? ', …' : ''}</div>
      </div>` : ''}
      ${UI.filterBar('cust-filters', [
        { type: 'search', id: 'f-search', label: 'Search', placeholder: 'Company name, code, country…', value: s.search },
        { type: 'select', id: 'f-type', label: 'Customer Type', options: CUSTOMER_TYPES, value: s.type },
        { type: 'select', id: 'f-grade', label: 'Grade', options: CUSTOMER_GRADES, value: s.grade },
        { type: 'select', id: 'f-country', label: 'Country', options: [...new Set(db.customers.map(c=>c.country))].sort(), value: s.country },
        { type: 'select', id: 'f-assigned', label: 'Salesperson', options: users.map(u=>({value:u.id,label:u.name})), value: s.assignedTo },
      ])}
      ${UI.card(`
        ${UI.table([
          { key: 'company', label: 'Company', render: r => `
            <a href="#/customers/${r.id}" class="flex items-center gap-3 group">
              ${UI.avatar(r.companyName, '#3b6ff2', 34)}
              <div class="min-w-0"><div class="font-medium text-ink-800 group-hover:text-brand-700 truncate">${escapeHtml(r.companyName)}</div><div class="text-xs text-ink-400">${escapeHtml(r.code)} · ${escapeHtml(r.city)}, ${escapeHtml(r.country)}</div></div>
            </a>` },
          { key: 'industry', label: 'Industry', render: r => escapeHtml(r.industry) },
          { key: 'type', label: 'Type', render: r => UI.badge(r.customerType) },
          { key: 'grade', label: 'Grade', render: r => UI.badge(r.grade) },
          { key: 'assigned', label: 'Salesperson', render: r => { const u = Store.find('users', r.assignedTo); return u ? `<div class="flex items-center gap-1.5">${UI.avatar(u.name, u.avatarColor, 22)}<span class="text-xs">${escapeHtml(u.name)}</span></div>` : '—'; } },
          { key: 'lastRfq', label: 'Last RFQ', render: r => fmtDate(r.lastRfqDate) },
          { key: 'orderValue', label: 'Total Order Value', render: r => `<span class="font-medium">${fmtMoney(r.totalOrderValue)}</span>` },
          { key: 'actions', label: '', cellCls: 'text-right', render: r => `
            <div class="flex items-center justify-end gap-1">
              <a href="#/customers/${r.id}" class="p-1.5 rounded-md text-ink-400 hover:text-brand-600 hover:bg-brand-50" title="View">${UI.icon('eye',15)}</a>
              ${canWrite ? `<button class="cust-edit p-1.5 rounded-md text-ink-400 hover:text-brand-600 hover:bg-brand-50" data-id="${r.id}" title="Edit">${UI.icon('edit',15)}</button>
              <button class="cust-del p-1.5 rounded-md text-ink-400 hover:text-rose-600 hover:bg-rose-50" data-id="${r.id}" title="Delete">${UI.icon('trash',15)}</button>` : ''}
            </div>` },
        ], pageRows, { emptyTitle: 'No customers found', emptyMsg: 'Try adjusting your search or filters, or add a new customer.', emptyAction: canWrite ? UI.btn('Add Customer', { id: 'btn-add-customer-empty', variant: 'primary', icon: UI.icon('plus',15) }) : '' })}
        ${UI.pagination(s.page, totalPages, 'cust')}
      `)}
    `;

    // bind filters
    const debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
    document.getElementById('f-search').addEventListener('input', debounce(e => { s.search = e.target.value; s.page = 1; this.renderList(); }, 250));
    ['type','grade','country','assigned'].forEach(k => {
      const el = document.getElementById('f-' + k);
      if (el) el.addEventListener('change', e => { s[k === 'assigned' ? 'assignedTo' : k] = e.target.value; s.page = 1; this.renderList(); });
    });
    content.querySelectorAll('.cust-page-btn').forEach(b => b.addEventListener('click', () => { s.page = +b.dataset.page; this.renderList(); }));
    content.querySelectorAll('.cust-edit').forEach(b => b.addEventListener('click', () => this.openForm(b.dataset.id)));
    content.querySelectorAll('.cust-del').forEach(b => b.addEventListener('click', () => this.confirmDelete(b.dataset.id)));
    const addBtn = document.getElementById('btn-add-customer'); if (addBtn) addBtn.onclick = () => this.openForm();
    const addBtnEmpty = document.getElementById('btn-add-customer-empty'); if (addBtnEmpty) addBtnEmpty.onclick = () => this.openForm();
    document.getElementById('btn-export-customers').onclick = () => this.exportCSV(rows);
    const importBtn = document.getElementById('btn-import-customers'); if (importBtn) importBtn.onclick = () => this.importCSV();
  },

  exportCSV(rows) {
    UI.exportCSV('customers.csv', rows, [
      { key: 'code', label: 'Code' }, { key: 'companyName', label: 'Company Name' },
      { key: 'website', label: 'Website' }, { key: 'country', label: 'Country' }, { key: 'city', label: 'City' },
      { key: 'industry', label: 'Industry' }, { key: 'customerType', label: 'Type' }, { key: 'grade', label: 'Grade' },
      { key: 'source', label: 'Source' }, { value: r => (r.productsOfInterest||[]).join('; '), label: 'Products of Interest' },
      { key: 'approvalStatus', label: 'Approval Status' },
      { value: r => { const u = Store.find('users', r.assignedTo); return u ? u.name : ''; }, label: 'Assigned Salesperson' },
      { key: 'lastRfqDate', label: 'Last RFQ Date' }, { key: 'lastQuotationDate', label: 'Last Quotation Date' }, { key: 'lastOrderDate', label: 'Last Order Date' },
      { key: 'totalQuotationValue', label: 'Total Quotation Value' }, { key: 'totalOrderValue', label: 'Total Order Value' },
      { key: 'notes', label: 'Notes' },
    ]);
  },

  importCSV() {
    UI.openModal('Import Customers from CSV', `
      <p class="text-sm text-ink-600 mb-3">Upload a CSV with columns: <code class="text-xs bg-ink-100 px-1 py-0.5 rounded">companyName, website, country, city, industry, customerType, grade, source</code>. New customer records will be created and assigned to you.</p>
      <input type="file" id="csv-file" accept=".csv" class="block w-full text-sm border border-ink-200 rounded-lg px-3 py-2" />
      <div class="flex justify-end gap-2 mt-6">${UI.btn('Cancel', { id: 'csv-cancel' })}${UI.btn('Import', { id: 'csv-import', variant: 'primary' })}</div>
    `, { width: 'max-w-lg' });
    document.getElementById('csv-cancel').onclick = UI.closeModal;
    document.getElementById('csv-import').onclick = () => {
      const f = document.getElementById('csv-file').files[0];
      if (!f) { UI.toast('Please select a CSV file', 'error'); return; }
      const reader = new FileReader();
      reader.onload = (e) => {
        const lines = e.target.result.split(/\r?\n/).filter(Boolean);
        const headers = lines[0].split(',').map(h => h.trim().replace(/^"|"$/g, ''));
        const db = Store.load();
        const user = Auth.currentUser();
        let count = 0;
        for (let i = 1; i < lines.length; i++) {
          const vals = lines[i].split(',').map(v => v.trim().replace(/^"|"$/g, ''));
          const rec = {}; headers.forEach((h, idx) => rec[h] = vals[idx] || '');
          if (!rec.companyName) continue;
          const cust = {
            id: uid('CUS'), code: 'C' + (1000 + db.customers.length + count),
            companyName: rec.companyName, website: rec.website || '', country: rec.country || '', city: rec.city || '',
            industry: rec.industry || '', customerType: CUSTOMER_TYPES.includes(rec.customerType) ? rec.customerType : 'Target',
            grade: CUSTOMER_GRADES.includes(rec.grade) ? rec.grade : 'C', source: rec.source || 'Imported',
            productsOfInterest: [], approvalStatus: 'Not Registered', notes: 'Imported via CSV.',
            assignedTo: user.id, lastRfqDate: null, lastQuotationDate: null, lastOrderDate: null,
            totalQuotationValue: 0, totalOrderValue: 0, createdAt: todayISO(), createdBy: user.id,
          };
          db.customers.push(cust);
          logActivity('customer', cust.id, 'created', null, null, null, `Imported via CSV by ${user.name}`);
          count++;
        }
        Store.save();
        UI.closeModal();
        UI.toast(`Imported ${count} customer(s) successfully`);
        this.renderList();
      };
      reader.readAsText(f);
    };
  },

  confirmDelete(id) {
    const c = Store.find('customers', id);
    UI.confirm('Delete Customer', `Are you sure you want to delete <strong>${escapeHtml(c.companyName)}</strong>? This will also remove related contacts. This action cannot be undone.`, () => {
      Store.table('customer_contacts').filter(cc => cc.customerId === id).forEach(cc => Store.remove('customer_contacts', cc.id));
      Store.remove('customers', id);
      logActivity('customer', id, 'deleted', null, c.companyName, null, `Customer ${c.companyName} deleted`);
      UI.toast('Customer deleted');
      this.renderList();
    }, { danger: true, confirmLabel: 'Delete' });
  },

  openForm(id) {
    const db = Store.load();
    const editing = id ? Store.find('customers', id) : null;
    const salesUsers = db.users.filter(u => u.role === 'Sales' || u.role === 'Management');
    const c = editing || { companyName: '', website: '', country: '', city: '', industry: '', customerType: 'Target', grade: 'C', source: '', productsOfInterest: [], approvalStatus: 'Not Registered', notes: '', assignedTo: salesUsers[0] ? salesUsers[0].id : '' };

    UI.openModal(editing ? 'Edit Customer' : 'Add New Customer', `
      <form id="customer-form" class="grid grid-cols-1 sm:grid-cols-2 gap-4">
        ${UI.field('Company Name', UI.input('cf-name', 'text', c.companyName), { required: true, span: 2 })}
        ${UI.field('Website', UI.input('cf-website', 'text', c.website))}
        ${UI.field('Industry', UI.select('cf-industry', INDUSTRIES, c.industry))}
        ${UI.field('Country', UI.select('cf-country', COUNTRIES, c.country))}
        ${UI.field('City', UI.input('cf-city', 'text', c.city))}
        ${UI.field('Customer Type', UI.select('cf-type', CUSTOMER_TYPES, c.customerType))}
        ${UI.field('Customer Grade', UI.select('cf-grade', CUSTOMER_GRADES, c.grade))}
        ${UI.field('Source', UI.select('cf-source', CUSTOMER_SOURCES, c.source))}
        ${UI.field('Approval / Vendor Registration', UI.select('cf-approval', APPROVAL_STATUSES, c.approvalStatus))}
        ${UI.field('Assigned Salesperson', UI.select('cf-assigned', salesUsers.map(u=>({value:u.id,label:`${u.name} (${u.role})`})), c.assignedTo), { span: 2 })}
        ${UI.field('Products of Interest', UI.checkboxGroup('cf-products', PRODUCT_CATEGORIES, c.productsOfInterest), { span: 2 })}
        ${UI.field('Notes', UI.textarea('cf-notes', c.notes, 3), { span: 2 })}
      </form>
      <div class="flex justify-end gap-2 mt-6 pt-4 border-t border-ink-100">
        ${UI.btn('Cancel', { id: 'cf-cancel' })}
        ${UI.btn(editing ? 'Save Changes' : 'Create Customer', { id: 'cf-save', variant: 'primary' })}
      </div>
    `, { width: 'max-w-2xl' });

    document.getElementById('cf-cancel').onclick = UI.closeModal;
    document.getElementById('cf-save').onclick = () => {
      const name = document.getElementById('cf-name').value.trim();
      if (!name) { UI.toast('Company name is required', 'error'); return; }
      const products = [...document.querySelectorAll('input[name="cf-products"]:checked')].map(i => i.value);
      const user = Auth.currentUser();
      const rec = editing || { id: uid('CUS'), code: 'C' + (1000 + db.customers.length), createdAt: todayISO(), createdBy: user.id, lastRfqDate: null, lastQuotationDate: null, lastOrderDate: null, totalQuotationValue: 0, totalOrderValue: 0 };
      const oldType = editing ? editing.customerType : null;
      Object.assign(rec, {
        companyName: name,
        website: document.getElementById('cf-website').value.trim(),
        industry: document.getElementById('cf-industry').value,
        country: document.getElementById('cf-country').value,
        city: document.getElementById('cf-city').value.trim(),
        customerType: document.getElementById('cf-type').value,
        grade: document.getElementById('cf-grade').value,
        source: document.getElementById('cf-source').value,
        approvalStatus: document.getElementById('cf-approval').value,
        assignedTo: document.getElementById('cf-assigned').value,
        productsOfInterest: products,
        notes: document.getElementById('cf-notes').value.trim(),
      });
      Store.upsert('customers', rec);
      if (editing) {
        logActivity('customer', rec.id, 'updated', null, null, null, `Customer ${rec.companyName} updated`);
        if (oldType !== rec.customerType) logActivity('customer', rec.id, 'status_changed', 'customerType', oldType, rec.customerType);
      } else {
        logActivity('customer', rec.id, 'created', null, null, null, `Customer ${rec.companyName} created by ${user.name}`);
      }
      UI.closeModal();
      UI.toast(editing ? 'Customer updated successfully' : 'Customer created successfully');
      if (editing && location.hash.includes(rec.id)) this.renderProfile(rec.id); else this.renderList();
    };
  },

  /* ---------------------------------------------------------------------
     Customer profile page
  --------------------------------------------------------------------- */
  renderProfile(id) {
    const content = document.getElementById('page-content');
    const db = Store.load();
    const c = Store.find('customers', id);
    if (!c) { content.innerHTML = UI.emptyState('Customer not found', 'This customer record does not exist or was removed.', UI.btn('Back to Customers', { variant: 'primary', attrs: `onclick="location.hash='#/customers'"` })); return; }

    const contacts = db.customer_contacts.filter(cc => cc.customerId === id);
    const rfqs = db.rfqs.filter(r => r.customerId === id);
    const quotations = db.quotations.filter(q => q.customerId === id);
    const orders = db.sales_orders.filter(o => o.customerId === id);
    const followups = db.follow_ups.filter(f => f.customerId === id);
    const assignedUser = Store.find('users', c.assignedTo);
    const dormant = c.customerType === 'Current' && c.lastRfqDate && daysBetween(c.lastRfqDate, todayISO()) > 90;
    const canWrite = Auth.can('customers', 'w');

    // Build timeline
    const events = [];
    rfqs.forEach(r => events.push({ date: r.createdAt, icon: 'file', color: 'sky', title: `RFQ ${r.rfqNumber} received`, sub: `${r.productCategory} · ${r.status}` }));
    quotations.forEach(q => events.push({ date: q.createdAt, icon: 'clipboard', color: 'indigo', title: `Quotation ${q.quotationNumber} ${q.status.toLowerCase()}`, sub: `${fmtMoney(q.value, q.currency)} · ${q.status}` }));
    followups.forEach(f => events.push({ date: f.createdAt || f.dueDate, icon: 'bell', color: 'amber', title: `${f.type} scheduled`, sub: `${f.mode} · ${f.status} · Due ${fmtDate(f.dueDate)}` }));
    orders.forEach(o => events.push({ date: o.createdAt, icon: 'package', color: 'emerald', title: `Sales Order ${o.soNumber} created`, sub: `${fmtMoney(o.orderValue, o.currency)} · ${o.status}` }));
    events.sort((a, b) => new Date(b.date) - new Date(a.date));

    content.innerHTML = `
      <div class="mb-4">
        <a href="#/customers" class="inline-flex items-center gap-1.5 text-sm text-ink-500 hover:text-brand-600 font-medium">${UI.icon('chevLeft', 16)} Back to Customers</a>
      </div>
      <div class="bg-white rounded-xl border border-ink-200 p-5 lg:p-6 mb-6">
        <div class="flex flex-col sm:flex-row sm:items-start gap-4 justify-between">
          <div class="flex items-start gap-4">
            ${UI.avatar(c.companyName, '#3b6ff2', 56)}
            <div>
              <div class="flex items-center gap-2 flex-wrap">
                <h1 class="text-xl font-bold text-ink-900">${escapeHtml(c.companyName)}</h1>
                ${UI.badge(c.customerType)}${UI.badge('Grade ' + c.grade, '')}
                ${dormant ? UI.badge('Dormant') : ''}
              </div>
              <div class="text-sm text-ink-500 mt-1">${escapeHtml(c.code)} · ${escapeHtml(c.industry)} · ${escapeHtml(c.city)}, ${escapeHtml(c.country)}</div>
              ${c.website ? `<a href="https://${c.website.replace(/^https?:\/\//,'')}" target="_blank" class="text-sm text-brand-600 hover:underline mt-1 inline-block">${escapeHtml(c.website)}</a>` : ''}
            </div>
          </div>
          <div class="flex gap-2">
            ${canWrite ? UI.btn('Edit', { id: 'profile-edit', icon: UI.icon('edit', 15) }) : ''}
            ${Auth.can('rfqs','w') ? UI.btn('New RFQ', { id: 'profile-new-rfq', variant: 'primary', icon: UI.icon('plus', 15) }) : ''}
          </div>
        </div>
        ${dormant ? `<div class="mt-4 flex items-center gap-2 bg-amber-50 border border-amber-200 text-amber-800 rounded-lg px-3 py-2 text-sm">${UI.icon('alert',16)} No RFQ received in ${daysBetween(c.lastRfqDate, todayISO())} days — consider a dormant customer follow-up.</div>` : ''}
        <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 mt-5 pt-5 border-t border-ink-100">
          ${this.miniStat('Source', c.source)}
          ${this.miniStat('Approval Status', c.approvalStatus)}
          ${this.miniStat('Salesperson', assignedUser ? assignedUser.name : '—')}
          ${this.miniStat('Last RFQ', fmtDate(c.lastRfqDate))}
          ${this.miniStat('Last Quotation', fmtDate(c.lastQuotationDate))}
          ${this.miniStat('Last Order', fmtDate(c.lastOrderDate))}
        </div>
        <div class="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-3">
          ${this.miniStat('Total Quotation Value', fmtMoney(c.totalQuotationValue), true)}
          ${this.miniStat('Total Order Value', fmtMoney(c.totalOrderValue), true)}
          ${this.miniStat('Total RFQs', rfqs.length, true)}
          ${this.miniStat('Total Orders', orders.length, true)}
        </div>
        ${c.productsOfInterest && c.productsOfInterest.length ? `<div class="mt-4 pt-4 border-t border-ink-100">
          <div class="text-xs font-medium text-ink-500 mb-1.5">Products of Interest</div>
          <div class="flex flex-wrap gap-1.5">${c.productsOfInterest.map(p => `<span class="px-2.5 py-1 rounded-full text-xs bg-ink-100 text-ink-600">${escapeHtml(p)}</span>`).join('')}</div>
        </div>` : ''}
        ${c.notes ? `<div class="mt-4 pt-4 border-t border-ink-100"><div class="text-xs font-medium text-ink-500 mb-1">Notes</div><p class="text-sm text-ink-600">${escapeHtml(c.notes)}</p></div>` : ''}
      </div>

      <div class="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div class="lg:col-span-2 space-y-6">
          ${UI.card(`${UI.cardHeader('Activity Timeline')}<div class="p-5">${events.length ? events.slice(0,15).map((e,i) => UI.timelineItem(e.icon, e.color, e.title, e.sub, fmtDate(e.date), i === Math.min(events.length,15)-1)).join('') : UI.emptyState('No activity yet', 'RFQs, quotations, follow-ups and orders will appear here.')}</div>`)}
        </div>
        <div class="space-y-6">
          ${UI.card(`${UI.cardHeader('Contact Persons', canWrite ? UI.btn('Add', { id: 'btn-add-contact', sm: true, icon: UI.icon('plus',13) }) : '')}
            <div class="divide-y divide-ink-100">${contacts.length ? contacts.map(ct => `
              <div class="px-5 py-3.5">
                <div class="flex items-center justify-between">
                  <div class="font-medium text-sm text-ink-800">${escapeHtml(ct.name)} ${ct.isPrimary ? '<span class="text-[10px] text-brand-600 font-semibold bg-brand-50 px-1.5 py-0.5 rounded">PRIMARY</span>' : ''}</div>
                  ${canWrite ? `<button class="contact-del text-ink-300 hover:text-rose-600" data-id="${ct.id}">${UI.icon('trash',14)}</button>` : ''}
                </div>
                <div class="text-xs text-ink-500">${escapeHtml(ct.designation)}</div>
                <div class="text-xs text-ink-400 mt-1.5 space-y-0.5">
                  <div>✉ ${escapeHtml(ct.email)}</div>
                  <div>☎ ${escapeHtml(ct.phone)}</div>
                  <div>💬 ${escapeHtml(ct.whatsapp)}</div>
                </div>
              </div>`).join('') : `<div class="px-5 py-6 text-sm text-ink-400 text-center">No contacts added yet.</div>`}
            </div>`)}
          ${UI.card(`${UI.cardHeader('Quotation History')}
            <div class="divide-y divide-ink-100">${quotations.length ? quotations.slice(0,6).map(q => `
              <a href="#/quotations/${q.id}" class="flex items-center justify-between px-5 py-3 hover:bg-ink-50">
                <div><div class="text-sm font-medium text-ink-800">${q.quotationNumber}</div><div class="text-xs text-ink-400">${fmtDate(q.quotationDate)}</div></div>
                <div class="text-right">${UI.badge(q.status)}<div class="text-xs text-ink-500 mt-1">${fmtMoney(q.value, q.currency)}</div></div>
              </a>`).join('') : `<div class="px-5 py-6 text-sm text-ink-400 text-center">No quotations yet.</div>`}
            </div>`)}
        </div>
      </div>
    `;

    document.getElementById('profile-edit').onclick = () => this.openForm(id);
    const newRfqBtn = document.getElementById('profile-new-rfq');
    if (newRfqBtn) newRfqBtn.onclick = () => RFQs.openForm(null, id);
    const addContactBtn = document.getElementById('btn-add-contact');
    if (addContactBtn) addContactBtn.onclick = () => this.openContactForm(id);
    content.querySelectorAll('.contact-del').forEach(b => b.addEventListener('click', () => {
      UI.confirm('Remove Contact', 'Remove this contact person from the customer record?', () => {
        Store.remove('customer_contacts', b.dataset.id);
        UI.toast('Contact removed');
        this.renderProfile(id);
      }, { danger: true, confirmLabel: 'Remove' });
    }));
  },

  miniStat(label, value, big) {
    return `<div class="bg-ink-50 rounded-lg px-3 py-2.5">
      <div class="text-[10px] font-medium text-ink-400 uppercase tracking-wide truncate">${label}</div>
      <div class="text-sm font-semibold text-ink-800 mt-0.5 truncate">${value}</div>
    </div>`;
  },

  openContactForm(customerId) {
    UI.openModal('Add Contact Person', `
      <form id="contact-form" class="grid grid-cols-1 sm:grid-cols-2 gap-4">
        ${UI.field('Name', UI.input('ct-name'), { required: true })}
        ${UI.field('Designation', UI.input('ct-designation'))}
        ${UI.field('Email', UI.input('ct-email', 'email'))}
        ${UI.field('Phone', UI.input('ct-phone'))}
        ${UI.field('WhatsApp', UI.input('ct-whatsapp'))}
        ${UI.field('Primary Contact', `<label class="flex items-center gap-2 mt-2"><input type="checkbox" id="ct-primary" class="rounded border-ink-300 text-brand-600" /> <span class="text-sm text-ink-600">Mark as primary contact</span></label>`)}
      </form>
      <div class="flex justify-end gap-2 mt-6 pt-4 border-t border-ink-100">${UI.btn('Cancel', { id: 'ct-cancel' })}${UI.btn('Add Contact', { id: 'ct-save', variant: 'primary' })}</div>
    `, { width: 'max-w-lg' });
    document.getElementById('ct-cancel').onclick = UI.closeModal;
    document.getElementById('ct-save').onclick = () => {
      const name = document.getElementById('ct-name').value.trim();
      if (!name) { UI.toast('Contact name is required', 'error'); return; }
      Store.upsert('customer_contacts', {
        id: uid('CCT'), customerId,
        name, designation: document.getElementById('ct-designation').value.trim(),
        email: document.getElementById('ct-email').value.trim(),
        phone: document.getElementById('ct-phone').value.trim(),
        whatsapp: document.getElementById('ct-whatsapp').value.trim(),
        isPrimary: document.getElementById('ct-primary').checked,
      });
      logActivity('customer', customerId, 'contact_added', null, null, null, `Contact ${name} added`);
      UI.closeModal();
      UI.toast('Contact added successfully');
      this.renderProfile(customerId);
    };
  },
};
