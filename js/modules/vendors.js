/* ============================================================================
   Vendors module
   ========================================================================== */
const Vendors = {
  state: { page: 1, pageSize: 10, search: '', type: '', country: '', product: '' },

  render(parts) {
    if (parts && parts[0]) return this.renderProfile(parts[0]);
    this.renderList();
  },

  renderList() {
    const content = document.getElementById('page-content');
    const db = Store.load();
    const s = this.state;

    let rows = db.vendors.filter(v => {
      if (s.search && !(`${v.vendorName} ${v.code} ${v.country}`.toLowerCase().includes(s.search.toLowerCase()))) return false;
      if (s.type && v.vendorType !== s.type) return false;
      if (s.country && v.country !== s.country) return false;
      if (s.product && !v.productCategories.includes(s.product)) return false;
      return true;
    });

    const totalPages = Math.max(1, Math.ceil(rows.length / s.pageSize));
    s.page = Math.min(s.page, totalPages);
    const pageRows = rows.slice((s.page - 1) * s.pageSize, s.page * s.pageSize);
    const canWrite = Auth.can('vendors', 'w');

    content.innerHTML = `
      ${UI.pageHeader('Vendors', `${db.vendors.length} suppliers · product-wise sourcing network`,
        `${UI.btn('Export CSV', { id: 'btn-export-vendors', icon: UI.icon('download', 15) })}
         ${canWrite ? UI.btn('Add Vendor', { id: 'btn-add-vendor', variant: 'primary', icon: UI.icon('plus', 15) }) : ''}`
      )}
      ${UI.filterBar('vend-filters', [
        { type: 'search', id: 'f-search', label: 'Search', placeholder: 'Vendor name, code, country…', value: s.search },
        { type: 'select', id: 'f-type', label: 'Vendor Type', options: VENDOR_TYPES, value: s.type },
        { type: 'select', id: 'f-country', label: 'Country', options: [...new Set(db.vendors.map(v=>v.country))].sort(), value: s.country },
        { type: 'select', id: 'f-product', label: 'Product Category', options: PRODUCT_CATEGORIES, value: s.product },
      ])}
      ${UI.card(`
        ${UI.table([
          { key: 'vendor', label: 'Vendor', render: r => `
            <a href="#/vendors/${r.id}" class="flex items-center gap-3 group">
              ${UI.avatar(r.vendorName, '#0f766e', 34)}
              <div class="min-w-0"><div class="font-medium text-ink-800 group-hover:text-brand-700 truncate">${escapeHtml(r.vendorName)}</div><div class="text-xs text-ink-400">${escapeHtml(r.code)} · ${escapeHtml(r.country)}</div></div>
            </a>` },
          { key: 'type', label: 'Type', render: r => UI.badge(r.vendorType) },
          { key: 'categories', label: 'Product Categories', render: r => `<div class="flex flex-wrap gap-1 max-w-xs">${r.productCategories.slice(0,2).map(p=>`<span class="text-[11px] px-2 py-0.5 rounded-full bg-ink-100 text-ink-600">${escapeHtml(p)}</span>`).join('')}${r.productCategories.length>2 ? `<span class="text-[11px] text-ink-400">+${r.productCategories.length-2} more</span>` : ''}</div>` },
          { key: 'delivery', label: 'Delivery', render: r => UI.ratingStars(r.deliveryRating) },
          { key: 'price', label: 'Price', render: r => UI.ratingStars(r.priceRating) },
          { key: 'quality', label: 'Quality', render: r => UI.ratingStars(r.qualityRating) },
          { key: 'actions', label: '', cellCls: 'text-right', render: r => `
            <div class="flex items-center justify-end gap-1">
              <a href="#/vendors/${r.id}" class="p-1.5 rounded-md text-ink-400 hover:text-brand-600 hover:bg-brand-50" title="View">${UI.icon('eye',15)}</a>
              ${canWrite ? `<button class="vend-edit p-1.5 rounded-md text-ink-400 hover:text-brand-600 hover:bg-brand-50" data-id="${r.id}" title="Edit">${UI.icon('edit',15)}</button>
              <button class="vend-del p-1.5 rounded-md text-ink-400 hover:text-rose-600 hover:bg-rose-50" data-id="${r.id}" title="Delete">${UI.icon('trash',15)}</button>` : ''}
            </div>` },
        ], pageRows, { emptyTitle: 'No vendors found', emptyMsg: 'Try adjusting your search or filters, or add a new vendor.', emptyAction: canWrite ? UI.btn('Add Vendor', { id: 'btn-add-vendor-empty', variant: 'primary', icon: UI.icon('plus',15) }) : '' })}
        ${UI.pagination(s.page, totalPages, 'vend')}
      `)}
    `;

    const debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
    document.getElementById('f-search').addEventListener('input', debounce(e => { s.search = e.target.value; s.page = 1; this.renderList(); }, 250));
    ['type','country','product'].forEach(k => {
      const el = document.getElementById('f-' + k);
      if (el) el.addEventListener('change', e => { s[k] = e.target.value; s.page = 1; this.renderList(); });
    });
    content.querySelectorAll('.vend-page-btn').forEach(b => b.addEventListener('click', () => { s.page = +b.dataset.page; this.renderList(); }));
    content.querySelectorAll('.vend-edit').forEach(b => b.addEventListener('click', () => this.openForm(b.dataset.id)));
    content.querySelectorAll('.vend-del').forEach(b => b.addEventListener('click', () => this.confirmDelete(b.dataset.id)));
    const addBtn = document.getElementById('btn-add-vendor'); if (addBtn) addBtn.onclick = () => this.openForm();
    const addBtnEmpty = document.getElementById('btn-add-vendor-empty'); if (addBtnEmpty) addBtnEmpty.onclick = () => this.openForm();
    document.getElementById('btn-export-vendors').onclick = () => UI.exportCSV('vendors.csv', rows, [
      { key: 'code', label: 'Code' }, { key: 'vendorName', label: 'Vendor Name' }, { key: 'website', label: 'Website' },
      { key: 'country', label: 'Country' }, { key: 'vendorType', label: 'Type' },
      { value: r => r.productCategories.join('; '), label: 'Product Categories' },
      { value: r => r.materialGrades.join('; '), label: 'Material Grades' },
      { value: r => r.approvedBrands.join('; '), label: 'Approved Brands' },
      { key: 'paymentTerms', label: 'Payment Terms' },
      { key: 'deliveryRating', label: 'Delivery Rating' }, { key: 'priceRating', label: 'Price Rating' }, { key: 'qualityRating', label: 'Quality Rating' },
      { key: 'notes', label: 'Notes' },
    ]);
  },

  confirmDelete(id) {
    const v = Store.find('vendors', id);
    UI.confirm('Delete Vendor', `Are you sure you want to delete <strong>${escapeHtml(v.vendorName)}</strong>? This will also remove related contacts. This action cannot be undone.`, () => {
      Store.table('vendor_contacts').filter(vc => vc.vendorId === id).forEach(vc => Store.remove('vendor_contacts', vc.id));
      Store.remove('vendors', id);
      logActivity('vendor', id, 'deleted', null, v.vendorName, null);
      UI.toast('Vendor deleted');
      this.renderList();
    }, { danger: true, confirmLabel: 'Delete' });
  },

  openForm(id) {
    const editing = id ? Store.find('vendors', id) : null;
    const v = editing || { vendorName: '', website: '', country: '', vendorType: 'Manufacturer', productCategories: [], materialGrades: [], approvedBrands: [], paymentTerms: '', deliveryRating: 3, priceRating: 3, qualityRating: 3, notes: '' };

    UI.openModal(editing ? 'Edit Vendor' : 'Add New Vendor', `
      <form id="vendor-form" class="grid grid-cols-1 sm:grid-cols-2 gap-4">
        ${UI.field('Vendor Name', UI.input('vf-name', 'text', v.vendorName), { required: true, span: 2 })}
        ${UI.field('Website', UI.input('vf-website', 'text', v.website))}
        ${UI.field('Country', UI.select('vf-country', COUNTRIES.concat(['China','South Korea','Italy','Turkey','Japan','Belgium','Germany']).filter((x,i,a)=>a.indexOf(x)===i), v.country))}
        ${UI.field('Vendor Type', UI.select('vf-type', VENDOR_TYPES, v.vendorType))}
        ${UI.field('Payment Terms', UI.input('vf-terms', 'text', v.paymentTerms))}
        ${UI.field('Product Categories Supplied', UI.checkboxGroup('vf-products', PRODUCT_CATEGORIES, v.productCategories), { span: 2 })}
        ${UI.field('Material Grades Supplied', UI.checkboxGroup('vf-grades', MATERIAL_GRADES, v.materialGrades), { span: 2 })}
        ${UI.field('Approved Brands / Approvals', UI.checkboxGroup('vf-brands', ['Tenaris','Vallourec','Sandvik','JFE Steel','Tata Steel','ArcelorMittal','Salzgitter','Nippon Steel'], v.approvedBrands), { span: 2 })}
        ${UI.field('Delivery Performance Rating (1-5)', UI.select('vf-delivery', [1,2,3,4,5], v.deliveryRating))}
        ${UI.field('Price Competitiveness Rating (1-5)', UI.select('vf-price', [1,2,3,4,5], v.priceRating))}
        ${UI.field('Quality Rating (1-5)', UI.select('vf-quality', [1,2,3,4,5], v.qualityRating))}
        ${UI.field('Notes', UI.textarea('vf-notes', v.notes, 3), { span: 2 })}
      </form>
      <div class="flex justify-end gap-2 mt-6 pt-4 border-t border-ink-100">
        ${UI.btn('Cancel', { id: 'vf-cancel' })}
        ${UI.btn(editing ? 'Save Changes' : 'Create Vendor', { id: 'vf-save', variant: 'primary' })}
      </div>
    `, { width: 'max-w-2xl' });

    document.getElementById('vf-cancel').onclick = UI.closeModal;
    document.getElementById('vf-save').onclick = () => {
      const name = document.getElementById('vf-name').value.trim();
      if (!name) { UI.toast('Vendor name is required', 'error'); return; }
      const db = Store.load();
      const rec = editing || { id: uid('VEN'), code: 'V' + (2000 + db.vendors.length), createdAt: todayISO() };
      Object.assign(rec, {
        vendorName: name, website: document.getElementById('vf-website').value.trim(),
        country: document.getElementById('vf-country').value, vendorType: document.getElementById('vf-type').value,
        paymentTerms: document.getElementById('vf-terms').value.trim(),
        productCategories: [...document.querySelectorAll('input[name="vf-products"]:checked')].map(i => i.value),
        materialGrades: [...document.querySelectorAll('input[name="vf-grades"]:checked')].map(i => i.value),
        approvedBrands: [...document.querySelectorAll('input[name="vf-brands"]:checked')].map(i => i.value),
        deliveryRating: +document.getElementById('vf-delivery').value,
        priceRating: +document.getElementById('vf-price').value,
        qualityRating: +document.getElementById('vf-quality').value,
        notes: document.getElementById('vf-notes').value.trim(),
      });
      Store.upsert('vendors', rec);
      logActivity('vendor', rec.id, editing ? 'updated' : 'created', null, null, null, `Vendor ${rec.vendorName} ${editing ? 'updated' : 'created'}`);
      UI.closeModal();
      UI.toast(editing ? 'Vendor updated successfully' : 'Vendor created successfully');
      if (editing && location.hash.includes(rec.id)) this.renderProfile(rec.id); else this.renderList();
    };
  },

  renderProfile(id) {
    const content = document.getElementById('page-content');
    const db = Store.load();
    const v = Store.find('vendors', id);
    if (!v) { content.innerHTML = UI.emptyState('Vendor not found', 'This vendor record does not exist or was removed.', UI.btn('Back to Vendors', { variant: 'primary', attrs: `onclick="location.hash='#/vendors'"` })); return; }

    const contacts = db.vendor_contacts.filter(vc => vc.vendorId === id);
    const quotes = db.vendor_quotes.filter(q => q.vendorId === id);
    const enquiries = db.vendor_enquiries.filter(e => e.vendorId === id);
    const canWrite = Auth.can('vendors', 'w');
    const avgRating = ((v.deliveryRating + v.priceRating + v.qualityRating) / 3).toFixed(1);
    const responseRate = enquiries.length ? Math.round(enquiries.filter(e=>e.status==='Responded').length / enquiries.length * 100) : 0;

    content.innerHTML = `
      <div class="mb-4"><a href="#/vendors" class="inline-flex items-center gap-1.5 text-sm text-ink-500 hover:text-brand-600 font-medium">${UI.icon('chevLeft', 16)} Back to Vendors</a></div>
      <div class="bg-white rounded-xl border border-ink-200 p-5 lg:p-6 mb-6">
        <div class="flex flex-col sm:flex-row sm:items-start gap-4 justify-between">
          <div class="flex items-start gap-4">
            ${UI.avatar(v.vendorName, '#0f766e', 56)}
            <div>
              <div class="flex items-center gap-2 flex-wrap"><h1 class="text-xl font-bold text-ink-900">${escapeHtml(v.vendorName)}</h1>${UI.badge(v.vendorType)}</div>
              <div class="text-sm text-ink-500 mt-1">${escapeHtml(v.code)} · ${escapeHtml(v.country)}</div>
              ${v.website ? `<a href="https://${v.website.replace(/^https?:\/\//,'')}" target="_blank" class="text-sm text-brand-600 hover:underline mt-1 inline-block">${escapeHtml(v.website)}</a>` : ''}
            </div>
          </div>
          ${canWrite ? UI.btn('Edit', { id: 'vp-edit', icon: UI.icon('edit', 15) }) : ''}
        </div>
        <div class="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-5 pt-5 border-t border-ink-100">
          <div class="bg-ink-50 rounded-lg px-3 py-2.5"><div class="text-[10px] font-medium text-ink-400 uppercase">Delivery Rating</div><div class="mt-1">${UI.ratingStars(v.deliveryRating)}</div></div>
          <div class="bg-ink-50 rounded-lg px-3 py-2.5"><div class="text-[10px] font-medium text-ink-400 uppercase">Price Competitiveness</div><div class="mt-1">${UI.ratingStars(v.priceRating)}</div></div>
          <div class="bg-ink-50 rounded-lg px-3 py-2.5"><div class="text-[10px] font-medium text-ink-400 uppercase">Quality Rating</div><div class="mt-1">${UI.ratingStars(v.qualityRating)}</div></div>
          <div class="bg-ink-50 rounded-lg px-3 py-2.5"><div class="text-[10px] font-medium text-ink-400 uppercase">Overall Score</div><div class="text-sm font-semibold text-ink-800 mt-1">${avgRating} / 5.0</div></div>
        </div>
        <div class="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-3">
          ${Customers.miniStat('Payment Terms', v.paymentTerms || '—')}
          ${Customers.miniStat('Enquiries Sent', enquiries.length)}
          ${Customers.miniStat('Response Rate', responseRate + '%')}
          ${Customers.miniStat('Quotes Received', quotes.length)}
        </div>
        <div class="mt-4 pt-4 border-t border-ink-100 grid sm:grid-cols-3 gap-4">
          <div><div class="text-xs font-medium text-ink-500 mb-1.5">Product Categories Supplied</div><div class="flex flex-wrap gap-1.5">${v.productCategories.map(p=>`<span class="px-2.5 py-1 rounded-full text-xs bg-ink-100 text-ink-600">${escapeHtml(p)}</span>`).join('') || '<span class="text-sm text-ink-400">—</span>'}</div></div>
          <div><div class="text-xs font-medium text-ink-500 mb-1.5">Material Grades Supplied</div><div class="flex flex-wrap gap-1.5">${v.materialGrades.map(p=>`<span class="px-2.5 py-1 rounded-full text-xs bg-ink-100 text-ink-600">${escapeHtml(p)}</span>`).join('') || '<span class="text-sm text-ink-400">—</span>'}</div></div>
          <div><div class="text-xs font-medium text-ink-500 mb-1.5">Approved Brands</div><div class="flex flex-wrap gap-1.5">${v.approvedBrands.map(p=>`<span class="px-2.5 py-1 rounded-full text-xs bg-emerald-50 text-emerald-700 border border-emerald-200">${escapeHtml(p)}</span>`).join('') || '<span class="text-sm text-ink-400">—</span>'}</div></div>
        </div>
        ${v.notes ? `<div class="mt-4 pt-4 border-t border-ink-100"><div class="text-xs font-medium text-ink-500 mb-1">Notes</div><p class="text-sm text-ink-600">${escapeHtml(v.notes)}</p></div>` : ''}
      </div>

      <div class="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div class="lg:col-span-2">
          ${UI.card(`${UI.cardHeader('Vendor Quotation History')}
            ${UI.table([
              { key: 'rfq', label: 'RFQ Item', render: r => { const it = Store.find('rfq_items', r.rfqItemId); const rfq = it ? Store.find('rfqs', it.rfqId) : null; return `<a href="#/rfqs/${rfq?rfq.id:''}" class="text-brand-700 hover:underline text-sm">${rfq ? rfq.rfqNumber : '—'}</a><div class="text-xs text-ink-400">${it ? escapeHtml(it.product + ' · ' + it.size) : ''}</div>`; } },
              { key: 'price', label: 'Quoted Price', render: r => `<span class="font-medium">${fmtMoney(r.quotedPrice, r.currency)}</span>` },
              { key: 'lead', label: 'Lead Time', render: r => r.leadTimeWeeks + ' weeks' },
              { key: 'validity', label: 'Validity', render: r => fmtDate(r.validity) },
              { key: 'remarks', label: 'Remarks', render: r => `<span class="text-xs text-ink-500">${escapeHtml(r.remarks)}</span>` },
            ], quotes.slice(0,15), { emptyTitle: 'No quotation history', emptyMsg: 'This vendor has not submitted any quotes yet.' })}
          `)}
        </div>
        <div>
          ${UI.card(`${UI.cardHeader('Contact Persons')}
            <div class="divide-y divide-ink-100">${contacts.length ? contacts.map(ct => `
              <div class="px-5 py-3.5">
                <div class="font-medium text-sm text-ink-800">${escapeHtml(ct.name)} ${ct.isPrimary ? '<span class="text-[10px] text-brand-600 font-semibold bg-brand-50 px-1.5 py-0.5 rounded">PRIMARY</span>' : ''}</div>
                <div class="text-xs text-ink-500">${escapeHtml(ct.designation)}</div>
                <div class="text-xs text-ink-400 mt-1.5 space-y-0.5"><div>✉ ${escapeHtml(ct.email)}</div><div>☎ ${escapeHtml(ct.phone)}</div></div>
              </div>`).join('') : `<div class="px-5 py-6 text-sm text-ink-400 text-center">No contacts added yet.</div>`}
            </div>`)}
        </div>
      </div>
    `;
    document.getElementById('vp-edit').onclick = () => this.openForm(id);
  },
};
