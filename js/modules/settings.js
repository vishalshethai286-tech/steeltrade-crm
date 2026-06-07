/* ============================================================================
   Settings Module — users & roles, permissions matrix, lookups, system reset
   ========================================================================== */
const Settings = {
  state: { tab: 'users' },

  TABS: [
    { key: 'users', label: 'Users & Roles' },
    { key: 'permissions', label: 'Permissions Matrix' },
    { key: 'lookups', label: 'Lookup Data' },
    { key: 'materialcodes', label: 'Material Code Setup' },
    { key: 'system', label: 'System' },
  ],

  render() {
    const content = document.getElementById('page-content');
    const s = this.state;
    const me = Auth.currentUser();
    const isAdmin = me.role === 'Admin';

    content.innerHTML = `
      ${UI.pageHeader('Settings', 'Manage users, roles, permissions and system configuration')}
      <div class="flex flex-wrap gap-2 mb-5">
        ${this.TABS.map(t => `
          <button class="set-tab-btn px-4 py-2 rounded-lg text-sm font-medium border ${s.tab===t.key ? 'bg-brand-600 text-white border-brand-600' : 'bg-white text-ink-600 border-ink-200 hover:border-brand-300'}" data-tab="${t.key}">${t.label}</button>
        `).join('')}
      </div>
      <div id="settings-area"></div>
    `;
    content.querySelectorAll('.set-tab-btn').forEach(b => b.addEventListener('click', () => { s.tab = b.dataset.tab; this.render(); }));

    const area = document.getElementById('settings-area');
    if (s.tab === 'users') this.usersTab(area, isAdmin);
    else if (s.tab === 'permissions') this.permissionsTab(area);
    else if (s.tab === 'lookups') this.lookupsTab(area);
    else if (s.tab === 'materialcodes') this.materialCodesTab(area);
    else if (s.tab === 'system') this.systemTab(area, isAdmin);
  },

  usersTab(area, isAdmin) {
    const db = Store.load();
    area.innerHTML = `
      <div class="flex justify-end mb-3">${isAdmin ? UI.btn('Add User', { id: 'btn-add-user', variant: 'primary', icon: UI.icon('plus', 15) }) : ''}</div>
      ${UI.card(`
        ${UI.table([
          { key: 'user', label: 'User', render: r => `<div class="flex items-center gap-2.5">${UI.avatar(r.name, r.avatarColor, 32)}<div><div class="font-medium text-ink-800">${escapeHtml(r.name)}</div><div class="text-xs text-ink-400">${escapeHtml(r.email)}</div></div></div>` },
          { key: 'role', label: 'Role', render: r => UI.badge(r.role) },
          { key: 'department', label: 'Department', render: r => escapeHtml(r.department || '—') },
          { key: 'status', label: 'Status', render: r => UI.badge(r.active === false ? 'Inactive' : 'Active') },
          { key: 'actions', label: '', cellCls: 'text-right', render: r => isAdmin ? `
            <div class="flex items-center justify-end gap-1">
              <button class="user-edit p-1.5 rounded-md text-ink-400 hover:text-brand-600 hover:bg-brand-50" data-id="${r.id}" title="Edit">${UI.icon('edit',15)}</button>
              <button class="user-toggle p-1.5 rounded-md text-ink-400 hover:text-amber-600 hover:bg-amber-50" data-id="${r.id}" title="${r.active === false ? 'Activate' : 'Deactivate'}">${UI.icon(r.active === false ? 'check' : 'x',15)}</button>
            </div>` : '' },
        ], db.users, { emptyTitle: 'No users found', emptyMsg: '' })}
      `)}
    `;
    const addBtn = document.getElementById('btn-add-user');
    if (addBtn) addBtn.onclick = () => this.openUserForm();
    area.querySelectorAll('.user-edit').forEach(b => b.addEventListener('click', () => this.openUserForm(b.dataset.id)));
    area.querySelectorAll('.user-toggle').forEach(b => b.addEventListener('click', () => this.toggleUser(b.dataset.id)));
  },

  openUserForm(id) {
    const db = Store.load();
    const user = id ? Store.find('users', id) : null;
    UI.openModal(user ? 'Edit User' : 'Add User', `
      <form id="user-form" class="grid grid-cols-1 sm:grid-cols-2 gap-4">
        ${UI.field('Full Name', UI.input('uf-name', 'text', user ? user.name : ''), { required: true })}
        ${UI.field('Email', UI.input('uf-email', 'email', user ? user.email : ''), { required: true })}
        ${UI.field('Role', UI.select('uf-role', ROLES, user ? user.role : 'Sales'))}
        ${UI.field('Department', UI.input('uf-dept', 'text', user ? user.department : ''))}
      </form>
      <div class="flex justify-end gap-2 mt-6 pt-4 border-t border-ink-100">${UI.btn('Cancel', { id: 'uf-cancel' })}${UI.btn(user ? 'Save Changes' : 'Add User', { id: 'uf-save', variant: 'primary' })}</div>
    `, { width: 'max-w-xl' });
    document.getElementById('uf-cancel').onclick = UI.closeModal;
    document.getElementById('uf-save').onclick = () => {
      const name = document.getElementById('uf-name').value.trim();
      const email = document.getElementById('uf-email').value.trim();
      if (!name || !email) { UI.toast('Please fill all required fields', 'error'); return; }
      if (user) {
        const old = { ...user };
        user.name = name; user.email = email; user.role = document.getElementById('uf-role').value; user.department = document.getElementById('uf-dept').value.trim();
        Store.save();
        logActivity('user', user.id, 'updated', null, null, null, `User ${name} updated`);
        UI.toast('User updated');
      } else {
        const colors = ['#3b6ff2','#10b981','#f59e0b','#ec4899','#8b5cf6','#14b8a6','#ef4444'];
        const u = { id: uid('USR'), name, email, role: document.getElementById('uf-role').value, department: document.getElementById('uf-dept').value.trim(), password: 'password123', active: true, avatarColor: colors[rand(0, colors.length-1)], createdAt: todayISO() };
        db.users.push(u);
        Store.save();
        logActivity('user', u.id, 'created', null, null, null, `User ${name} added with role ${u.role}`);
        UI.toast('User added — default password: password123');
      }
      UI.closeModal();
      this.render();
    };
  },

  toggleUser(id) {
    const user = Store.find('users', id);
    user.active = user.active === false ? true : false;
    Store.save();
    logActivity('user', user.id, user.active ? 'activated' : 'deactivated', 'active', !user.active, user.active);
    UI.toast(`User ${user.active ? 'activated' : 'deactivated'}`);
    this.render();
  },

  permissionsTab(area) {
    const modules = ['dashboards','customers','vendors','rfqs','estimation','quotations','followups','orders','execution','payments','reports','settings'];
    area.innerHTML = `
      ${UI.card(`
        <div class="overflow-x-auto">
          <table class="w-full text-sm">
            <thead><tr class="border-b border-ink-200">
              <th class="text-left py-2 pr-4 font-semibold text-ink-500 text-xs uppercase">Role</th>
              ${modules.map(m => `<th class="text-center py-2 px-2 font-semibold text-ink-500 text-xs uppercase">${m}</th>`).join('')}
            </tr></thead>
            <tbody>
              ${ROLES.map(role => `<tr class="border-b border-ink-50">
                <td class="py-2.5 pr-4 font-medium text-ink-700">${UI.badge(role)}</td>
                ${modules.map(m => {
                  const perm = PERMISSIONS_MATRIX[role].all ? 'rw' : (PERMISSIONS_MATRIX[role][m] || '-');
                  const cls = perm === 'rw' ? 'bg-emerald-100 text-emerald-700' : perm === 'r' ? 'bg-amber-100 text-amber-700' : 'bg-ink-100 text-ink-400';
                  const label = perm === 'rw' ? 'Read/Write' : perm === 'r' ? 'Read Only' : 'No Access';
                  return `<td class="text-center py-2.5 px-2"><span class="inline-block px-2 py-0.5 rounded text-xs font-medium ${cls}" title="${label}">${perm === '-' ? '—' : perm.toUpperCase()}</span></td>`;
                }).join('')}
              </tr>`).join('')}
            </tbody>
          </table>
        </div>
        <div class="flex items-center gap-4 mt-4 pt-4 border-t border-ink-100 text-xs text-ink-500">
          <span class="flex items-center gap-1.5"><span class="w-3 h-3 rounded bg-emerald-100 inline-block"></span> Read/Write (RW)</span>
          <span class="flex items-center gap-1.5"><span class="w-3 h-3 rounded bg-amber-100 inline-block"></span> Read Only (R)</span>
          <span class="flex items-center gap-1.5"><span class="w-3 h-3 rounded bg-ink-100 inline-block"></span> No Access</span>
        </div>
      `)}
      <p class="text-xs text-ink-400 mt-3">Permissions are defined per role and govern access across all modules. Contact an Administrator to request a change to the permission matrix.</p>
    `;
  },

  lookupsTab(area) {
    const groups = [
      { label: 'Product Categories', items: PRODUCT_CATEGORIES },
      { label: 'Material Grades', items: MATERIAL_GRADES },
      { label: 'Standards', items: STANDARDS },
      { label: 'Lost Reasons', items: LOST_REASONS },
      { label: 'Incoterms', items: INCOTERMS },
      { label: 'Currencies', items: CURRENCIES },
    ];
    area.innerHTML = `
      <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
        ${groups.map(g => UI.card(`
          ${UI.cardHeader(g.label, `<span class="text-xs text-ink-400">${g.items.length} items</span>`)}
          <div class="flex flex-wrap gap-1.5">${g.items.map(i => `<span class="px-2 py-1 rounded-md bg-ink-50 text-ink-600 text-xs">${escapeHtml(i)}</span>`).join('')}</div>
        `)).join('')}
      </div>
      <p class="text-xs text-ink-400 mt-3">Lookup values are used throughout the CRM for consistent classification of customers, vendors, products and enquiries. These are managed centrally to ensure data quality.</p>
    `;
  },

  materialCodesTab(area) {
    area.innerHTML = `
      <div class="p-5 rounded-xl border border-brand-200 bg-brand-50/50 flex items-center justify-between flex-wrap gap-3">
        <div>
          <div class="font-semibold text-ink-800">Material Code Database — Classification Rules & Abbreviation Master</div>
          <p class="text-sm text-ink-500 mt-1 max-w-2xl">Manage the SKU classification hierarchy, code-generation formats, required/optional fields per category and the abbreviation mapping that powers auto-generated material codes (e.g. SS = Stainless Steel, SMLS = Seamless, WNRF = Weld Neck Raised Face).</p>
        </div>
        ${UI.btn('Open Material Code Setup', { id: 'btn-mc-setup', variant: 'primary', icon: UI.icon('settings', 15) })}
      </div>
      <p class="text-xs text-ink-400 mt-3">Only Administrators can edit classification hierarchies, code formats and abbreviation mappings — other roles can view and use material codes across RFQs, quotations and orders per the permissions matrix.</p>
    `;
    document.getElementById('btn-mc-setup').onclick = () => { location.hash = '#/materialcodes/setup'; };
  },

  systemTab(area, isAdmin) {
    const db = Store.load();
    const stats = [
      ['Customers', db.customers.length], ['Vendors', db.vendors.length], ['RFQs', db.rfqs.length],
      ['Quotations', db.quotations.length], ['Sales Orders', db.sales_orders.length],
      ['Activity Log Entries', db.activity_logs.length], ['Notifications', db.notifications.length],
    ];
    area.innerHTML = `
      <div class="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-5">
        ${stats.map(([label, value]) => Customers.miniStat(label, value, true)).join('')}
      </div>
      ${UI.card(`
        ${UI.cardHeader('Data Management')}
        <p class="text-sm text-ink-500 mb-4">This CRM stores all data locally in your browser (localStorage), structured to mirror a relational database schema. Use the options below to manage your local dataset.</p>
        <div class="flex flex-wrap gap-2">
          ${UI.btn('Export Full Backup (JSON)', { id: 'btn-backup', icon: UI.icon('download', 15) })}
          ${isAdmin ? UI.btn('Reset & Reseed Demo Data', { id: 'btn-reseed', variant: 'danger', icon: UI.icon('refresh', 15) }) : ''}
        </div>
      `)}
      <div class="mt-4">
        ${UI.card(`
          ${UI.cardHeader('About this CRM')}
          <div class="text-sm text-ink-500 space-y-1.5">
            <div><span class="font-medium text-ink-700">Application:</span> SteelTrade CRM — B2B Trading & Export Management Platform</div>
            <div><span class="font-medium text-ink-700">Modules:</span> Customers, Vendors, RFQs, Estimation, Quotations, Follow-ups, Sales Orders, Execution, Payments, Reports</div>
            <div><span class="font-medium text-ink-700">Architecture:</span> Client-side SPA with relational data model persisted to browser storage; designed for straightforward migration to a server-backed database (PostgreSQL/Prisma) when available.</div>
          </div>
        `)}
      </div>
    `;
    document.getElementById('btn-backup').onclick = () => {
      const blob = new Blob([JSON.stringify(db, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = `crm_backup_${todayISO()}.json`; a.click();
      URL.revokeObjectURL(url);
      UI.toast('Backup downloaded');
    };
    const reseedBtn = document.getElementById('btn-reseed');
    if (reseedBtn) reseedBtn.onclick = () => {
      UI.confirm('Reset & Reseed Demo Data', 'This will permanently erase all current data and replace it with freshly generated demo data. This action cannot be undone. Continue?', () => {
        Store.reset();
        UI.toast('Demo data reseeded — reloading…');
        setTimeout(() => location.reload(), 800);
      }, { confirmLabel: 'Reset Data', danger: true });
    };
  },
};
