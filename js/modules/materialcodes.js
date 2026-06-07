/* ============================================================================
   Material Code Database (SKU Master) — the foundation master-data module.
   Every RFQ / vendor enquiry / estimation / quotation / sales & purchase
   order / invoice line item references a system-generated Material Code
   built from a configurable classification hierarchy (see MC_CATEGORY_CONFIGS
   in data.js): Category → Type/Form → Material Family → Grade → Size →
   Schedule/Class/Thickness → Standard → additional attributes.
   ========================================================================== */
const MaterialCodes = {
  state: {
    view: 'list',
    search: '', category: '', status: '', page: 1, pageSize: 12,
    form: null, // { categoryKey, sel: {fieldKey: masterId}, manualDesc, editingId, descTouched }
  },

  /* --------------------------- master-data helpers --------------------------- */
  masterRows(table, opts = {}) {
    const db = Store.load();
    let rows = db[table].filter(r => r.active !== false || opts.includeInactive);
    if (opts.group) rows = rows.filter(r => r.group === opts.group);
    if (opts.parentId) rows = rows.filter(r => r.parentId === opts.parentId);
    return rows;
  },
  fieldOptions(field, sel) {
    const opts = { group: field.group };
    if (field.dependsOn && sel[field.dependsOn]) opts.parentId = sel[field.dependsOn];
    return this.masterRows(field.table, opts);
  },

  /* -------------------------------- routing -------------------------------- */
  render(parts = []) {
    const p0 = parts[0];
    if (p0 === 'new') return this.renderForm(null);
    if (p0 === 'edit' && parts[1]) return this.renderForm(parts[1]);
    if (p0 === 'setup') return this.renderSetup(parts[1]);
    if (p0) return this.renderDetail(p0);
    return this.renderList();
  },

  /* --------------------------------- LIST ---------------------------------- */
  renderList() {
    const content = document.getElementById('page-content');
    const s = this.state;
    const db = Store.load();
    const canWrite = Auth.can('materialcodes', 'rw');

    let rows = db.material_codes.slice().sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));
    if (s.category) rows = rows.filter(r => r.categoryKey === s.category);
    if (s.status) rows = rows.filter(r => (s.status === 'Active' ? r.active !== false : r.active === false));
    if (s.search.trim()) {
      const terms = s.search.toLowerCase().trim().split(/\s+/);
      rows = rows.filter(r => {
        const hay = [r.code, r.description, r.categoryKey, ...Object.values(r.attributes || {}).map(a => `${a.name} ${a.abbreviation}`)].join(' ').toLowerCase();
        return terms.every(t => hay.includes(t));
      });
    }

    const totalPages = Math.max(1, Math.ceil(rows.length / s.pageSize));
    s.page = Math.min(s.page, totalPages);
    const pageRows = rows.slice((s.page - 1) * s.pageSize, s.page * s.pageSize);

    content.innerHTML = `
      ${UI.pageHeader('Material Code Database', 'System-generated SKU codes — the master classification foundation for RFQs, quotations, orders & invoices across the ERP.',
        canWrite ? `<div class="flex gap-2">
          ${UI.btn('Import CSV', { id: 'mc-import', icon: UI.icon('download', 15) })}
          ${UI.btn('Export CSV', { id: 'mc-export', icon: UI.icon('download', 15) })}
          ${UI.btn('New Material Code', { id: 'mc-new', variant: 'primary', icon: UI.icon('plus', 15) })}
        </div>` : `${UI.btn('Export CSV', { id: 'mc-export', icon: UI.icon('download', 15) })}`)}

      <div class="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-5">
        ${UI.kpiCard({ label: 'Total Codes', value: db.material_codes.length, icon: 'clipboard', color: 'brand' })}
        ${UI.kpiCard({ label: 'Active', value: db.material_codes.filter(r => r.active !== false).length, icon: 'check', color: 'emerald' })}
        ${UI.kpiCard({ label: 'Inactive', value: db.material_codes.filter(r => r.active === false).length, icon: 'x', color: 'amber' })}
        ${UI.kpiCard({ label: 'Categories', value: MC_CATEGORY_CONFIGS.length, icon: 'grid', color: 'ink' })}
      </div>

      ${UI.filterBar('mc-filters', [
        { type: 'search', id: 'mc-f-search', label: 'Fuzzy Search', placeholder: 'e.g. "316L 6 inch sch40 pipe", "WNRF 150 304L"…', value: s.search },
        { type: 'select', id: 'mc-f-category', label: 'Category', value: s.category, options: [{ value: '', label: 'All Categories' }, ...MC_CATEGORY_CONFIGS.map(c => ({ value: c.key, label: c.name }))] },
        { type: 'select', id: 'mc-f-status', label: 'Status', value: s.status, options: [{ value: '', label: 'All Status' }, { value: 'Active', label: 'Active' }, { value: 'Inactive', label: 'Inactive' }] },
      ])}

      ${UI.card(`
        ${UI.table([
          { key: 'code', label: 'Material Code', render: r => `<a href="#/materialcodes/${r.id}" class="font-mono font-semibold text-brand-700 hover:underline">${escapeHtml(r.code)}</a>${r.revision > 1 ? `<span class="ml-1.5 text-[10px] px-1.5 py-0.5 rounded bg-ink-100 text-ink-500">Rev ${r.revision}</span>` : ''}` },
          { key: 'category', label: 'Category', render: r => UI.badge((MC_CATEGORY_CONFIGS.find(c => c.key === r.categoryKey) || {}).name || r.categoryKey) },
          { key: 'description', label: 'Description', cellCls: 'max-w-[260px] truncate', render: r => `<span title="${escapeHtml(r.description)}">${escapeHtml(r.description)}</span>` },
          { key: 'family', label: 'Material Family', render: r => escapeHtml(r.attributes && r.attributes.family ? r.attributes.family.name : '—') },
          { key: 'grade', label: 'Grade', render: r => escapeHtml(r.attributes && r.attributes.grade ? r.attributes.grade.abbreviation : '—') },
          { key: 'size', label: 'Size', render: r => escapeHtml(r.attributes && r.attributes.size ? r.attributes.size.abbreviation : '—') },
          { key: 'spec', label: 'Sched./Class/Thk.', render: r => escapeHtml(r.attributes && r.attributes.schedule ? r.attributes.schedule.abbreviation : '—') },
          { key: 'standard', label: 'Standard', render: r => escapeHtml(r.attributes && r.attributes.standard ? r.attributes.standard.abbreviation : '—') },
          { key: 'status', label: 'Status', render: r => UI.badge(r.active === false ? 'Inactive' : 'Active') },
          { key: 'created', label: 'Created', render: r => fmtDate(r.createdAt) },
          { key: 'actions', label: '', cellCls: 'text-right', render: r => `
            <div class="flex items-center justify-end gap-1">
              <a href="#/materialcodes/${r.id}" class="p-1.5 rounded-md text-ink-400 hover:text-brand-600 hover:bg-brand-50" title="View">${UI.icon('eye', 15)}</a>
              ${canWrite ? `<button class="mc-edit p-1.5 rounded-md text-ink-400 hover:text-brand-600 hover:bg-brand-50" data-id="${r.id}" title="Edit / Revise">${UI.icon('edit', 15)}</button>
              <button class="mc-toggle p-1.5 rounded-md text-ink-400 hover:text-amber-600 hover:bg-amber-50" data-id="${r.id}" title="${r.active === false ? 'Activate' : 'Deactivate'}">${UI.icon(r.active === false ? 'check' : 'x', 15)}</button>` : ''}
            </div>` },
        ], pageRows, { emptyTitle: 'No material codes found', emptyMsg: 'Try adjusting your filters, or create a new system-generated material code.',
          emptyAction: canWrite ? UI.btn('New Material Code', { id: 'mc-empty-new', variant: 'primary' }) : '' })}
        ${UI.pagination(s.page, totalPages, 'mc')}
      `)}
      <p class="text-xs text-ink-400 mt-3">${rows.length} material code(s) found${s.search || s.category || s.status ? ' matching current filters' : ''}. Codes are auto-generated from the configured classification hierarchy and checked for duplicates before saving.</p>
    `;

    document.getElementById('mc-f-search').addEventListener('input', e => { s.search = e.target.value; s.page = 1; this.renderList(); });
    document.getElementById('mc-f-category').addEventListener('change', e => { s.category = e.target.value; s.page = 1; this.renderList(); });
    document.getElementById('mc-f-status').addEventListener('change', e => { s.status = e.target.value; s.page = 1; this.renderList(); });
    content.querySelectorAll('.mc-page-btn').forEach(b => b.addEventListener('click', () => { s.page = +b.dataset.page; this.renderList(); }));

    const newBtn = document.getElementById('mc-new') || document.getElementById('mc-empty-new');
    if (newBtn) newBtn.onclick = () => { location.hash = '#/materialcodes/new'; };
    document.getElementById('mc-export').onclick = () => this.exportCSV(rows);
    const importBtn = document.getElementById('mc-import');
    if (importBtn) importBtn.onclick = () => this.openImport();

    content.querySelectorAll('.mc-edit').forEach(b => b.addEventListener('click', () => { location.hash = `#/materialcodes/edit/${b.dataset.id}`; }));
    content.querySelectorAll('.mc-toggle').forEach(b => b.addEventListener('click', () => this.toggleStatus(b.dataset.id)));
  },

  exportCSV(rows) {
    UI.exportCSV(`material_codes_${todayISO()}.csv`, rows, [
      { label: 'Material Code', key: 'code' },
      { label: 'Category', value: r => (MC_CATEGORY_CONFIGS.find(c => c.key === r.categoryKey) || {}).name || r.categoryKey },
      { label: 'Description', key: 'description' },
      { label: 'Material Family', value: r => r.attributes && r.attributes.family ? r.attributes.family.name : '' },
      { label: 'Grade', value: r => r.attributes && r.attributes.grade ? r.attributes.grade.abbreviation : '' },
      { label: 'Size', value: r => r.attributes && r.attributes.size ? r.attributes.size.abbreviation : '' },
      { label: 'Schedule/Class/Thickness', value: r => r.attributes && r.attributes.schedule ? r.attributes.schedule.abbreviation : '' },
      { label: 'Standard', value: r => r.attributes && r.attributes.standard ? r.attributes.standard.abbreviation : '' },
      { label: 'Status', value: r => r.active === false ? 'Inactive' : 'Active' },
      { label: 'Revision', key: 'revision' },
      { label: 'Created', value: r => fmtDate(r.createdAt) },
    ]);
    logActivity('material_code', null, 'exported', null, null, null, `Exported ${rows.length} material code record(s) to CSV`);
  },

  openImport() {
    UI.openModal('Import Material Codes (CSV)', `
      <p class="text-sm text-ink-600 mb-3">Upload a CSV with columns <code class="px-1 py-0.5 bg-ink-100 rounded text-xs">Category, Material Code, Description</code> at minimum. Each row is checked for duplicate codes, missing required fields and a valid category mapping before import — invalid rows are skipped and reported.</p>
      <input type="file" id="mc-import-file" accept=".csv" class="block w-full text-sm text-ink-600 file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:text-sm file:font-medium file:bg-brand-50 file:text-brand-700 hover:file:bg-brand-100" />
      <div id="mc-import-result" class="mt-4 text-sm"></div>
      <div class="flex justify-end gap-2 mt-6 pt-4 border-t border-ink-100">${UI.btn('Close', { id: 'mc-import-close' })}</div>
    `, { width: 'max-w-xl' });
    document.getElementById('mc-import-close').onclick = UI.closeModal;
    document.getElementById('mc-import-file').addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => this.processImport(String(reader.result));
      reader.readAsText(file);
    });
  },

  processImport(text) {
    const db = Store.load();
    const lines = text.split(/\r?\n/).filter(l => l.trim());
    if (lines.length < 2) { UI.toast('CSV file appears to be empty', 'error'); return; }
    const splitRow = row => {
      const out = [];
      let cur = '', inQ = false;
      for (let i = 0; i < row.length; i++) {
        const ch = row[i];
        if (inQ) {
          if (ch === '"') { if (row[i + 1] === '"') { cur += '"'; i++; } else inQ = false; }
          else cur += ch;
        } else {
          if (ch === '"') inQ = true;
          else if (ch === ',') { out.push(cur.trim()); cur = ''; }
          else cur += ch;
        }
      }
      out.push(cur.trim());
      return out;
    };
    const headers = splitRow(lines[0]).map(h => h.toLowerCase());
    const idx = name => headers.findIndex(h => h.includes(name));
    const ci = idx('category'), coi = idx('material code'), di = idx('description');
    let added = 0, dupes = 0, invalidCat = 0, missing = 0;
    for (let i = 1; i < lines.length; i++) {
      const cols = splitRow(lines[i]);
      const catName = (cols[ci] || '').trim();
      const code = (cols[coi] || '').trim().toUpperCase();
      const desc = (cols[di] || '').trim();
      if (!catName || !code) { missing++; continue; }
      const cfg = MC_CATEGORY_CONFIGS.find(c => c.name.toLowerCase() === catName.toLowerCase() || c.key === catName.toLowerCase());
      if (!cfg) { invalidCat++; continue; }
      if (db.material_codes.some(r => r.code === code)) { dupes++; continue; }
      const cat = db.mc_categories.find(c => c.key === cfg.key);
      const rec = {
        id: uid('SKU'), code, description: desc || code, autoDescription: desc || code,
        categoryId: cat ? cat.id : null, categoryKey: cfg.key, attributes: {},
        revision: 1, previousVersionId: null, active: true, usageCount: 0, importedFlag: true,
        createdBy: Auth.currentUser().id, updatedBy: Auth.currentUser().id,
        createdAt: todayISO(), updatedAt: todayISO(),
      };
      db.material_codes.push(rec);
      logActivity('material_code', rec.id, 'imported', null, null, null, `Material code ${code} imported via CSV`);
      added++;
    }
    Store.save();
    document.getElementById('mc-import-result').innerHTML = `
      <div class="p-3 rounded-lg bg-emerald-50 text-emerald-700 mb-2">${added} record(s) imported successfully.</div>
      ${dupes ? `<div class="p-3 rounded-lg bg-amber-50 text-amber-700 mb-2">${dupes} row(s) skipped — duplicate material code already exists.</div>` : ''}
      ${invalidCat ? `<div class="p-3 rounded-lg bg-rose-50 text-rose-700 mb-2">${invalidCat} row(s) skipped — category could not be mapped to a known classification.</div>` : ''}
      ${missing ? `<div class="p-3 rounded-lg bg-rose-50 text-rose-700 mb-2">${missing} row(s) skipped — missing required Category or Material Code value.</div>` : ''}
    `;
    if (added) { UI.toast(`Imported ${added} material code(s)`); this.renderList(); }
  },

  toggleStatus(id) {
    const rec = Store.find('material_codes', id);
    const old = rec.active !== false;
    rec.active = old ? false : true;
    rec.updatedAt = todayISO(); rec.updatedBy = Auth.currentUser().id;
    Store.save();
    logActivity('material_code', rec.id, rec.active ? 'activated' : 'deactivated', 'active', old, rec.active, `Material code ${rec.code} marked ${rec.active ? 'Active' : 'Inactive'}`);
    db_audit(rec.id, rec.active ? 'activated' : 'deactivated', 'active', old, rec.active, `Status changed to ${rec.active ? 'Active' : 'Inactive'}`);
    UI.toast(`Material code ${rec.active ? 'activated' : 'deactivated'}`);
    this.renderList();
  },

  /* ----------------------------- CREATE / EDIT ------------------------------ */
  renderForm(editId) {
    const content = document.getElementById('page-content');
    if (!Auth.can('materialcodes', 'rw')) { content.innerHTML = UI.emptyState('Access restricted', 'You do not have permission to create or edit material codes.'); return; }
    const db = Store.load();
    const editing = editId ? Store.find('material_codes', editId) : null;
    if (editId && !editing) { content.innerHTML = UI.emptyState('Not found', 'This material code record could not be found.'); return; }

    if (!this.state.form || this.state.form.editingId !== (editId || null)) {
      if (editing) {
        const sel = {};
        Object.keys(editing.attributes || {}).forEach(k => sel[k] = editing.attributes[k].id);
        this.state.form = { categoryKey: editing.categoryKey, sel, manualDesc: editing.description, descTouched: editing.description !== editing.autoDescription, editingId: editId };
      } else {
        this.state.form = { categoryKey: '', sel: {}, manualDesc: '', descTouched: false, editingId: null };
      }
    }
    const f = this.state.form;
    const cfg = f.categoryKey ? mcConfig(f.categoryKey) : null;

    content.innerHTML = `
      ${UI.pageHeader(editing ? `Revise Material Code — ${editing.code}` : 'Create Material Code', editing ? 'Editing creates a new revision; the original system-generated values are retained in the audit trail.' : 'Build a system-generated SKU code step-by-step from the configured classification hierarchy.',
        `<a href="#/materialcodes" class="text-sm text-ink-500 hover:text-ink-800 inline-flex items-center gap-1">${UI.icon('chevLeft', 15)} Back to list</a>`)}

      <div class="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div class="lg:col-span-2 space-y-5">
          ${UI.card(`
            ${UI.cardHeader('1. Select Product Category')}
            <div class="grid grid-cols-2 sm:grid-cols-4 gap-2">
              ${MC_CATEGORY_CONFIGS.map(c => `
                <button class="mc-cat-btn text-left p-3 rounded-xl border text-sm font-medium transition ${f.categoryKey === c.key ? 'bg-brand-50 border-brand-400 text-brand-700' : 'bg-white border-ink-200 text-ink-600 hover:border-brand-300'}" data-key="${c.key}" ${editing ? 'disabled' : ''}>
                  <div class="font-mono text-xs text-ink-400 mb-1">${c.abbr}</div>${escapeHtml(c.name)}
                </button>`).join('')}
            </div>
            ${editing ? `<p class="text-xs text-ink-400 mt-2">Category cannot be changed when revising an existing material code.</p>` : ''}
          `)}

          ${cfg ? UI.card(`
            ${UI.cardHeader('2. Classification Hierarchy', `<span class="text-xs text-ink-400">Fields marked <span class="text-rose-500">*</span> are required for ${escapeHtml(cfg.name)}</span>`)}
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-4" id="mc-field-grid">
              ${cfg.fields.map(field => {
                const opts = this.fieldOptions(field, f.sel);
                const disabled = field.dependsOn && !f.sel[field.dependsOn];
                const required = cfg.required.includes(field.key);
                return UI.field(field.label, UI.select(`mc-fld-${field.key}`,
                  [{ value: '', label: disabled ? `Select ${cfg.fields.find(x=>x.key===field.dependsOn).label} first` : `— Select ${field.label} —` }, ...opts.map(o => ({ value: o.id, label: `${o.name}${o.abbreviation ? ' (' + o.abbreviation + ')' : ''}` }))],
                  f.sel[field.key] || '', disabled ? 'disabled' : ''), { required });
              }).join('')}
            </div>
          `) : UI.card(`<div class="text-center py-10 text-ink-400 text-sm">Select a product category above to begin building the material code.</div>`)}

          ${cfg ? UI.card(`
            ${UI.cardHeader('3. Description', `<span class="text-xs text-ink-400">Auto-generated — editable, original retained</span>`)}
            ${UI.field('Material Description', UI.textarea('mc-desc', f.manualDesc, 2), { hint: 'Edit to customize the description shown on documents. The system-generated version is always preserved for reference.' })}
          `) : ''}
        </div>

        <div class="space-y-5">
          ${UI.card(`
            ${UI.cardHeader('Live Code Preview')}
            <div id="mc-preview"></div>
          `)}
          ${cfg ? UI.card(`
            ${UI.cardHeader('Example Codes — ' + cfg.name)}
            <div class="space-y-1.5">${cfg.examples.map(e => `<div class="font-mono text-xs px-2 py-1.5 rounded-lg bg-ink-50 text-ink-600">${escapeHtml(e)}</div>`).join('')}</div>
          `) : ''}
          <div class="flex flex-col gap-2">
            ${UI.btn(editing ? 'Save Revision' : 'Save Material Code', { id: 'mc-save', variant: 'primary', icon: UI.icon('check', 15) })}
            <a href="#/materialcodes" class="text-center text-sm text-ink-500 hover:text-ink-800 py-2">Cancel</a>
          </div>
        </div>
      </div>
    `;

    content.querySelectorAll('.mc-cat-btn').forEach(b => b.addEventListener('click', () => {
      if (editing) return;
      f.categoryKey = b.dataset.key; f.sel = {}; f.manualDesc = ''; f.descTouched = false;
      this.renderForm(editId);
    }));

    if (cfg) {
      cfg.fields.forEach(field => {
        const el = document.getElementById(`mc-fld-${field.key}`);
        if (!el) return;
        el.addEventListener('change', () => {
          f.sel[field.key] = el.value || null;
          if (!el.value) delete f.sel[field.key];
          // clear dependents
          cfg.fields.forEach(other => { if (other.dependsOn === field.key) delete f.sel[other.key]; });
          this.refreshPreview(cfg, f, true);
          this.renderForm(editId);
        });
      });
      const descEl = document.getElementById('mc-desc');
      descEl.addEventListener('input', () => { f.manualDesc = descEl.value; f.descTouched = true; });
      this.refreshPreview(cfg, f, false);
    } else {
      document.getElementById('mc-preview').innerHTML = `<div class="text-sm text-ink-400 text-center py-6">No category selected</div>`;
    }

    document.getElementById('mc-save').onclick = () => this.saveForm(editing);
  },

  buildSelectionRecords(cfg, sel) {
    const db = Store.load();
    const out = {};
    cfg.fields.forEach(field => {
      const id = sel[field.key];
      if (!id) return;
      const rec = db[field.table].find(r => r.id === id);
      if (rec) out[field.key] = rec;
    });
    return out;
  },

  refreshPreview(cfg, f, regenDesc) {
    const selRecs = this.buildSelectionRecords(cfg, f.sel);
    const { code, description } = mcGenerate(cfg, selRecs);
    const missing = cfg.required.filter(k => !f.sel[k]);
    const dupe = code && Store.load().material_codes.find(r => r.code === code && r.id !== (this.state.form.editingId || null));
    f.lastCode = code; f.lastAutoDesc = description;
    if (regenDesc && !f.descTouched) { f.manualDesc = description; const el = document.getElementById('mc-desc'); if (el) el.value = description; }
    const box = document.getElementById('mc-preview');
    if (!box) return;
    box.innerHTML = `
      <div class="font-mono text-base font-semibold text-ink-900 break-all p-3 rounded-lg ${dupe ? 'bg-rose-50 text-rose-700' : 'bg-brand-50 text-brand-700'}">${code || '— Select fields to generate —'}</div>
      ${missing.length ? `<p class="text-xs text-amber-600 mt-2 flex items-center gap-1.5">${UI.icon('alert', 13)} Required: ${missing.map(k => cfg.fields.find(x => x.key === k).label).join(', ')}</p>` : ''}
      ${dupe ? `<div class="mt-2 p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700">
          This material code already exists — <a href="#/materialcodes/${dupe.id}" class="underline font-medium">view existing record (${escapeHtml(dupe.code)})</a>. Saving is disabled until the combination is unique.
        </div>` : ''}
      <div class="mt-3 pt-3 border-t border-ink-100">
        <div class="text-[11px] font-semibold text-ink-400 uppercase mb-1">Live Description Preview</div>
        <div class="text-sm text-ink-600">${escapeHtml(description || '—')}</div>
      </div>`;
  },

  saveForm(editing) {
    const f = this.state.form;
    const cfg = mcConfig(f.categoryKey);
    if (!cfg) { UI.toast('Please select a product category', 'error'); return; }
    const missing = cfg.required.filter(k => !f.sel[k]);
    if (missing.length) { UI.toast('Please complete all required classification fields', 'error'); return; }

    const selRecs = this.buildSelectionRecords(cfg, f.sel);
    const { code, description } = mcGenerate(cfg, selRecs);
    const db = Store.load();
    const dupe = db.material_codes.find(r => r.code === code && r.id !== (editing ? editing.id : null));
    if (dupe) {
      UI.toast('This material code already exists', 'error');
      return;
    }
    const me = Auth.currentUser();
    const cat = db.mc_categories.find(c => c.key === cfg.key);
    const attributes = Object.keys(selRecs).reduce((o, k) => { const v = selRecs[k]; o[k] = { id: v.id, name: v.name, abbreviation: v.abbreviation }; return o; }, {});
    const finalDesc = (f.manualDesc || '').trim() || description;

    if (editing) {
      // create a new revision record, link to previous
      const rec = {
        id: uid('SKU'), code, description: finalDesc, autoDescription: description,
        categoryId: cat.id, categoryKey: cfg.key, attributes,
        revision: (editing.revision || 1) + 1, previousVersionId: editing.id,
        active: true, usageCount: editing.usageCount || 0,
        createdBy: editing.createdBy, updatedBy: me.id,
        createdAt: editing.createdAt, updatedAt: todayISO(),
      };
      editing.active = false;
      editing.supersededBy = rec.id;
      db.material_codes.push(rec);
      Store.save();
      logActivity('material_code', rec.id, 'revised', null, editing.code, rec.code, `Revision ${rec.revision} created from ${editing.code}`);
      db_audit(rec.id, 'revised', 'code', editing.code, rec.code, `New revision ${rec.revision} created — supersedes ${editing.code} (Rev ${editing.revision})`);
      UI.toast(`Revision ${rec.revision} saved as ${rec.code}`);
      this.state.form = null;
      location.hash = `#/materialcodes/${rec.id}`;
    } else {
      const rec = {
        id: uid('SKU'), code, description: finalDesc, autoDescription: description,
        categoryId: cat.id, categoryKey: cfg.key, attributes,
        revision: 1, previousVersionId: null, active: true, usageCount: 0,
        createdBy: me.id, updatedBy: me.id, createdAt: todayISO(), updatedAt: todayISO(),
      };
      db.material_codes.push(rec);
      Store.save();
      logActivity('material_code', rec.id, 'created', null, null, rec.code, `Material code ${rec.code} created`);
      db_audit(rec.id, 'created', null, null, rec.code, `Material code generated: ${rec.code}`);
      UI.toast(`Material code ${rec.code} created`);
      this.state.form = null;
      location.hash = `#/materialcodes/${rec.id}`;
    }
  },

  /* --------------------------------- DETAIL --------------------------------- */
  renderDetail(id) {
    const content = document.getElementById('page-content');
    const db = Store.load();
    const rec = Store.find('material_codes', id);
    if (!rec) { content.innerHTML = UI.emptyState('Not found', 'This material code record could not be found.'); return; }
    const cfg = mcConfig(rec.categoryKey);
    const cat = MC_CATEGORY_CONFIGS.find(c => c.key === rec.categoryKey);
    const canWrite = Auth.can('materialcodes', 'rw');
    const audits = db.material_code_audit_logs.filter(a => a.materialCodeId === rec.id).sort((a, b) => b.timestamp.localeCompare(a.timestamp));
    const versions = [];
    let cur = rec;
    while (cur) { versions.unshift(cur); cur = cur.previousVersionId ? Store.find('material_codes', cur.previousVersionId) : null; }
    let next = db.material_codes.find(r => r.previousVersionId === rec.id);
    while (next) { versions.push(next); next = db.material_codes.find(r => r.previousVersionId === next.id); }

    // usage across modules (linked RFQs / quotations / orders by code match in item descriptions)
    const usedInRfqItems = db.rfq_items.filter(it => it.materialCodeId === rec.id);
    const usedRfqs = [...new Set(usedInRfqItems.map(it => it.rfqId))].map(rid => Store.find('rfqs', rid)).filter(Boolean);

    content.innerHTML = `
      ${UI.pageHeader(rec.code, `${cat ? cat.name : rec.categoryKey} · Revision ${rec.revision}${rec.active === false ? ' · Inactive' : ''}`,
        `<div class="flex gap-2">
          <a href="#/materialcodes" class="text-sm text-ink-500 hover:text-ink-800 inline-flex items-center gap-1 px-3 py-2">${UI.icon('chevLeft', 15)} Back</a>
          ${canWrite ? UI.btn('Revise / Edit', { id: 'mcd-edit', icon: UI.icon('edit', 15) }) : ''}
          ${canWrite ? UI.btn(rec.active === false ? 'Activate' : 'Deactivate', { id: 'mcd-toggle', variant: rec.active === false ? 'primary' : 'danger', icon: UI.icon(rec.active === false ? 'check' : 'x', 15) }) : ''}
        </div>`)}

      <div class="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div class="lg:col-span-2 space-y-5">
          ${UI.card(`
            <div class="flex items-start justify-between gap-3 flex-wrap">
              <div>
                <div class="font-mono text-xl font-bold text-ink-900 break-all">${escapeHtml(rec.code)}</div>
                <div class="text-sm text-ink-600 mt-1">${escapeHtml(rec.description)}</div>
                ${rec.description !== rec.autoDescription ? `<div class="text-xs text-ink-400 mt-1.5">Original system-generated description: <span class="italic">${escapeHtml(rec.autoDescription)}</span></div>` : ''}
              </div>
              ${UI.badge(rec.active === false ? 'Inactive' : 'Active')}
            </div>
            <div class="grid grid-cols-2 sm:grid-cols-3 gap-3 mt-5 pt-5 border-t border-ink-100">
              ${cfg.fields.map(field => {
                const a = rec.attributes && rec.attributes[field.key];
                return `<div><div class="text-[11px] font-semibold text-ink-400 uppercase">${field.label}</div><div class="text-sm text-ink-700 mt-0.5">${a ? `${escapeHtml(a.name)} <span class="font-mono text-ink-400">(${escapeHtml(a.abbreviation)})</span>` : '—'}</div></div>`;
              }).join('')}
            </div>
          `)}

          ${UI.card(`
            ${UI.cardHeader('Revision History', `<span class="text-xs text-ink-400">${versions.length} version(s)</span>`)}
            <div class="space-y-3">
              ${versions.map((v, i) => `
                <div class="flex items-center justify-between p-3 rounded-lg border ${v.id === rec.id ? 'border-brand-300 bg-brand-50/50' : 'border-ink-100'}">
                  <div>
                    <a href="#/materialcodes/${v.id}" class="font-mono text-sm font-semibold ${v.id === rec.id ? 'text-brand-700' : 'text-ink-700 hover:text-brand-600'}">${escapeHtml(v.code)}</a>
                    <span class="ml-2 text-xs text-ink-400">Rev ${v.revision} · ${fmtDate(v.createdAt)}${v.id === rec.id ? ' · Current view' : ''}</span>
                  </div>
                  ${UI.badge(v.active === false ? 'Superseded' : 'Active')}
                </div>`).join('')}
            </div>
          `)}

          ${UI.card(`
            ${UI.cardHeader('Audit Trail', `<span class="text-xs text-ink-400">${audits.length} entries</span>`)}
            ${audits.length ? `<div>${audits.map((a, i) => UI.timelineItem(
              a.action === 'created' ? 'plus' : a.action === 'revised' ? 'edit' : a.action.includes('activ') ? 'check' : 'clipboard',
              a.action === 'created' ? 'emerald' : a.action === 'revised' ? 'brand' : 'amber',
              `<strong>${escapeHtml(a.userName)}</strong> ${escapeHtml(a.action)} this material code${a.field ? ` — <span class="text-ink-400">${escapeHtml(a.field)}</span>` : ''}`,
              escapeHtml(a.note || (a.oldValue || a.newValue ? `${a.oldValue || '—'} → ${a.newValue || '—'}` : '')),
              fmtDate(a.timestamp.slice(0, 10)) + ' · ' + new Date(a.timestamp).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }),
              i === audits.length - 1
            )).join('')}</div>` : `<div class="text-sm text-ink-400 text-center py-6">No audit entries recorded yet.</div>`}
          `)}
        </div>

        <div class="space-y-5">
          ${UI.card(`
            ${UI.cardHeader('Record Info')}
            <div class="space-y-2 text-sm">
              <div class="flex justify-between"><span class="text-ink-400">Category</span><span class="font-medium text-ink-700">${escapeHtml(cat ? cat.name : rec.categoryKey)}</span></div>
              <div class="flex justify-between"><span class="text-ink-400">Revision</span><span class="font-medium text-ink-700">${rec.revision}</span></div>
              <div class="flex justify-between"><span class="text-ink-400">Status</span>${UI.badge(rec.active === false ? 'Inactive' : 'Active')}</div>
              <div class="flex justify-between"><span class="text-ink-400">Created</span><span class="font-medium text-ink-700">${fmtDate(rec.createdAt)}</span></div>
              <div class="flex justify-between"><span class="text-ink-400">Last Updated</span><span class="font-medium text-ink-700">${fmtDate(rec.updatedAt)}</span></div>
              <div class="flex justify-between"><span class="text-ink-400">Times Used</span><span class="font-medium text-ink-700">${rec.usageCount || 0}</span></div>
            </div>
          `)}
          ${UI.card(`
            ${UI.cardHeader('Linked Records', `<span class="text-xs text-ink-400">Usage across the ERP</span>`)}
            ${usedRfqs.length ? `<div class="space-y-1.5">${usedRfqs.map(r => {
              const c = Store.find('customers', r.customerId);
              return `<a href="#/rfqs/${r.id}" class="flex items-center justify-between p-2 rounded-lg hover:bg-ink-50 text-sm"><span class="font-medium text-ink-700">${escapeHtml(r.rfqNumber)}</span><span class="text-ink-400 text-xs">${escapeHtml(c ? c.companyName : '')}</span></a>`;
            }).join('')}</div>` : `<div class="text-sm text-ink-400 text-center py-6">Not yet referenced in any RFQ, quotation or order line item. Linked usage will appear here once this code is selected in a transaction document.</div>`}
          `)}
        </div>
      </div>
    `;

    const editBtn = document.getElementById('mcd-edit');
    if (editBtn) editBtn.onclick = () => { location.hash = `#/materialcodes/edit/${rec.id}`; };
    const toggleBtn = document.getElementById('mcd-toggle');
    if (toggleBtn) toggleBtn.onclick = () => this.toggleStatus(rec.id);
  },

  /* --------------------------- ADMIN SETUP / CONFIG -------------------------- */
  renderSetup() {
    const content = document.getElementById('page-content');
    const isAdmin = Auth.currentUser().role === 'Admin';
    if (!isAdmin) { content.innerHTML = UI.emptyState('Access restricted', 'Only Administrators can configure material code classification rules and abbreviation mappings.'); return; }
    const db = Store.load();
    const groups = {};
    db.mc_abbreviations.forEach(a => { (groups[a.group] = groups[a.group] || []).push(a); });

    content.innerHTML = `
      ${UI.pageHeader('Material Code — Setup & Rules', 'Admin configuration for classification hierarchy, abbreviation mapping and required fields per category (mirrors code_generation_rules / abbreviation_master).',
        `<a href="#/materialcodes" class="text-sm text-ink-500 hover:text-ink-800 inline-flex items-center gap-1">${UI.icon('chevLeft', 15)} Back to list</a>`)}

      ${UI.card(`
        ${UI.cardHeader('Category Code-Generation Rules', `<span class="text-xs text-ink-400">${MC_CATEGORY_CONFIGS.length} categories configured</span>`)}
        <div class="space-y-3">
          ${MC_CATEGORY_CONFIGS.map(c => `
            <div class="p-3.5 rounded-xl border border-ink-100">
              <div class="flex items-center justify-between flex-wrap gap-2">
                <div><span class="font-mono text-xs px-2 py-0.5 rounded bg-ink-100 text-ink-600 mr-2">${c.abbr}</span><span class="font-semibold text-ink-800">${escapeHtml(c.name)}</span></div>
                <span class="text-xs text-ink-400">Code format: ${c.fields.map(f => f.key).join(' → ')}</span>
              </div>
              <div class="flex flex-wrap gap-1.5 mt-2.5">
                ${c.fields.map(f => `<span class="px-2 py-1 rounded-md text-xs ${c.required.includes(f.key) ? 'bg-rose-50 text-rose-600' : 'bg-ink-50 text-ink-500'}">${escapeHtml(f.label)}${c.required.includes(f.key) ? ' (required)' : ' (optional)'}</span>`).join('')}
              </div>
              <div class="mt-2 text-xs text-ink-400">Examples: ${c.examples.map(e => `<span class="font-mono">${escapeHtml(e)}</span>`).join(', ')}</div>
            </div>`).join('')}
        </div>
        <p class="text-xs text-ink-400 mt-3">Hierarchies, required/optional fields and code formats are defined per category and drive the live preview & validation in the Create Material Code wizard. Contact engineering to extend the schema with new categories or fields.</p>
      `)}

      ${UI.card(`
        ${UI.cardHeader('Abbreviation Master', `<span class="text-xs text-ink-400">${db.mc_abbreviations.length} mapped terms</span>`)}
        <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
          ${Object.keys(groups).map(g => `
            <div>
              <div class="text-xs font-semibold text-ink-500 uppercase mb-1.5">${escapeHtml(g)}</div>
              <div class="flex flex-wrap gap-1.5">
                ${groups[g].map(a => `<span class="px-2 py-1 rounded-md bg-ink-50 text-ink-600 text-xs"><span class="font-medium text-ink-800">${escapeHtml(a.abbreviation)}</span> = ${escapeHtml(a.name)}</span>`).join('')}
              </div>
            </div>`).join('')}
        </div>
      `, 'mt-5')}
    `;
  },
};

/* Audit-trail helper specific to material codes (separate from the generic
   activity log so the detail page can show a focused, structured trail). */
function db_audit(materialCodeId, action, field, oldValue, newValue, note) {
  const db = Store.load();
  const u = Auth.currentUser();
  db.material_code_audit_logs.unshift({
    id: uid('MCA'), materialCodeId, action,
    field: field || null,
    oldValue: oldValue !== undefined && oldValue !== null ? String(oldValue) : null,
    newValue: newValue !== undefined && newValue !== null ? String(newValue) : null,
    note: note || null,
    userId: u ? u.id : null, userName: u ? u.name : 'System',
    timestamp: new Date().toISOString(),
  });
  Store.save();
}

/* ---------------------------------------------------------------------------
   Reusable picker — "Select from Material Code Database" — used by RFQ /
   vendor enquiry / estimation / quotation / sales & purchase order / invoice
   line-item forms to auto-fill description while still allowing manual entry.
--------------------------------------------------------------------------- */
const MaterialCodePicker = {
  open(onSelect, opts = {}) {
    const db = Store.load();
    let search = '';
    let category = opts.categoryKey || '';
    const renderRows = () => {
      let rows = db.material_codes.filter(r => r.active !== false);
      if (category) rows = rows.filter(r => r.categoryKey === category);
      if (search.trim()) {
        const terms = search.toLowerCase().trim().split(/\s+/);
        rows = rows.filter(r => {
          const hay = [r.code, r.description, ...Object.values(r.attributes || {}).map(a => `${a.name} ${a.abbreviation}`)].join(' ').toLowerCase();
          return terms.every(t => hay.includes(t));
        });
      }
      return rows.slice(0, 40);
    };
    const body = `
      <div class="flex flex-wrap gap-2 mb-3">
        <div class="relative flex-1 min-w-[220px]">
          <span class="absolute left-2.5 top-1/2 -translate-y-1/2 text-ink-400">${UI.icon('search', 15)}</span>
          <input id="mcp-search" type="text" placeholder='Try "316L 6 inch sch40 pipe", "WNRF 150 304L"…' class="w-full pl-8 pr-3 py-2 text-sm border border-ink-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-400" />
        </div>
        <select id="mcp-category" class="${'px-3 py-2 text-sm border border-ink-200 rounded-lg'}">
          <option value="">All Categories</option>
          ${MC_CATEGORY_CONFIGS.map(c => `<option value="${c.key}" ${category === c.key ? 'selected' : ''}>${escapeHtml(c.name)}</option>`).join('')}
        </select>
      </div>
      <div id="mcp-results" class="space-y-1.5 max-h-[360px] overflow-y-auto"></div>
      <div class="flex items-center justify-between mt-4 pt-4 border-t border-ink-100">
        <span class="text-xs text-ink-400">Can't find a matching code? You may still enter a custom description manually.</span>
        ${UI.btn('Enter Manually Instead', { id: 'mcp-manual', variant: 'secondary' })}
      </div>`;
    // Rendered as an independent overlay (appended to <body>) rather than via UI.openModal,
    // because UI.openModal owns a single shared #modal-root and would clobber a parent
    // modal (e.g. the RFQ/Quotation/Order item form) that is already open when this picker
    // is launched from within it.
    const overlay = document.createElement('div');
    overlay.id = 'mcp-overlay';
    overlay.className = 'fixed inset-0 z-[60] flex items-start lg:items-center justify-center p-3 lg:p-6 overflow-y-auto';
    overlay.innerHTML = `
      <div class="fixed inset-0 bg-ink-950/50 backdrop-blur-[1px]" id="mcp-bg"></div>
      <div class="relative bg-white rounded-2xl shadow-2xl w-full max-w-2xl my-6 animate-[fadeIn_.15s_ease-out]">
        <div class="flex items-center justify-between px-6 py-4 border-b border-ink-100">
          <h3 class="font-semibold text-lg text-ink-900">Select from Material Code Database</h3>
          <button id="mcp-close" class="p-1.5 rounded-lg text-ink-400 hover:bg-ink-100 hover:text-ink-700">${UI.icon('x', 18)}</button>
        </div>
        <div class="px-6 py-5 max-h-[75vh] overflow-y-auto">${body}</div>
      </div>`;
    document.body.appendChild(overlay);
    const close = () => { overlay.remove(); };
    document.getElementById('mcp-close').onclick = close;
    document.getElementById('mcp-bg').onclick = close;
    const draw = () => {
      const rows = renderRows();
      document.getElementById('mcp-results').innerHTML = rows.length ? rows.map(r => `
        <button class="mcp-row w-full text-left p-2.5 rounded-lg border border-ink-100 hover:border-brand-300 hover:bg-brand-50/40 transition flex items-center justify-between gap-3" data-id="${r.id}">
          <div class="min-w-0">
            <div class="font-mono text-sm font-semibold text-brand-700">${escapeHtml(r.code)}</div>
            <div class="text-xs text-ink-500 truncate">${escapeHtml(r.description)}</div>
          </div>
          <span class="shrink-0">${UI.badge((MC_CATEGORY_CONFIGS.find(c => c.key === r.categoryKey) || {}).name || r.categoryKey)}</span>
        </button>`).join('') : `<div class="text-sm text-ink-400 text-center py-8">No matching material codes found. Try different search terms or enter a custom description.</div>`;
      document.querySelectorAll('.mcp-row').forEach(b => b.addEventListener('click', () => {
        const rec = Store.find('material_codes', b.dataset.id);
        rec.usageCount = (rec.usageCount || 0) + 1;
        Store.save();
        close();
        onSelect(rec);
      }));
    };
    document.getElementById('mcp-search').addEventListener('input', e => { search = e.target.value; draw(); });
    document.getElementById('mcp-category').addEventListener('change', e => { category = e.target.value; draw(); });
    document.getElementById('mcp-manual').onclick = () => { close(); if (opts.onManual) opts.onManual(); };
    draw();
  },
};
