/* ============================================================================
   SteelTrade CRM — App shell: auth, navigation, router
   ========================================================================== */

const NAV_ITEMS = [
  { key: 'dashboard',  label: 'Dashboard',   icon: 'grid',      module: 'dashboards', render: (p) => Dashboard.render(p) },
  { key: 'customers',  label: 'Customers',   icon: 'building',  module: 'customers',  render: (p) => Customers.render(p) },
  { key: 'vendors',    label: 'Vendors',     icon: 'truck',     module: 'vendors',    render: (p) => Vendors.render(p) },
  { key: 'rfqs',       label: 'RFQs',        icon: 'file',      module: 'rfqs',       render: (p) => RFQs.render(p) },
  { key: 'materialcodes', label: 'Material Codes', icon: 'clipboard', module: 'materialcodes', render: (p) => MaterialCodes.render(p) },
  { key: 'estimation', label: 'Estimation',  icon: 'dollar',    module: 'estimation', render: (p) => Estimation.render(p) },
  { key: 'quotations', label: 'Quotations',  icon: 'clipboard', module: 'quotations', render: (p) => Quotations.render(p) },
  { key: 'followups',  label: 'Follow-Ups',  icon: 'bell',      module: 'followups',  render: (p) => FollowUps.render(p) },
  { key: 'orders',     label: 'Orders',      icon: 'package',   module: 'orders',     render: (p) => Orders.render(p) },
  { key: 'execution',  label: 'Execution',   icon: 'truck',     module: 'execution',  render: (p) => Execution.render(p) },
  { key: 'payments',   label: 'Payments',    icon: 'dollar',    module: 'payments',   render: (p) => Payments.render(p) },
  { key: 'reports',    label: 'Reports',     icon: 'chart',     module: 'reports',    render: (p) => Reports.render(p) },
  { key: 'settings',   label: 'Settings',    icon: 'settings',  module: 'settings',   render: (p) => Settings.render(p) },
];

const App = {
  init() {
    Store.load();
    this.renderDemoAccounts();
    this.bindLogin();
    const user = Auth.currentUser();
    if (user) this.boot(user); else this.showLogin();
  },

  renderDemoAccounts() {
    const wrap = document.getElementById('demo-accounts');
    const users = Store.table('users');
    wrap.innerHTML = users.map(u => `
      <button data-email="${u.email}" class="demo-acc text-left px-2.5 py-1.5 rounded-lg border border-ink-200 hover:border-brand-300 hover:bg-brand-50 transition">
        <div class="font-medium text-ink-700">${u.role}</div>
        <div class="text-ink-400 truncate">${u.email}</div>
      </button>`).join('');
    wrap.querySelectorAll('.demo-acc').forEach(btn => {
      btn.onclick = () => {
        document.getElementById('login-email').value = btn.dataset.email;
        document.getElementById('login-password').value = 'password123';
      };
    });
  },

  bindLogin() {
    document.getElementById('login-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const email = document.getElementById('login-email').value.trim();
      const pwd = document.getElementById('login-password').value;
      const remember = document.getElementById('login-remember').checked;
      const user = Auth.login(email, pwd, remember);
      const errEl = document.getElementById('login-error');
      if (!user) { errEl.classList.remove('hidden'); return; }
      errEl.classList.add('hidden');
      this.boot(user);
    });
  },

  showLogin() {
    document.getElementById('login-screen').classList.remove('hidden');
    document.getElementById('app-shell').classList.add('hidden');
  },

  boot(user) {
    document.getElementById('login-screen').classList.add('hidden');
    document.getElementById('app-shell').classList.remove('hidden');
    this.renderSidebar(user);
    this.bindHeader(user);
    window.addEventListener('hashchange', () => this.route());
    if (!location.hash) location.hash = '#/dashboard';
    this.route();
  },

  renderSidebar(user) {
    const nav = document.getElementById('sidebar-nav');
    nav.innerHTML = NAV_ITEMS.filter(item => Auth.can(item.module, 'r')).map(item => `
      <a href="#/${item.key}" data-key="${item.key}" class="nav-link">${UI.icon(item.icon, 18)}<span>${item.label}</span></a>
    `).join('');

    const userBox = document.getElementById('sidebar-user');
    userBox.innerHTML = `${UI.avatar(user.name, user.avatarColor)}
      <div class="min-w-0 flex-1">
        <div class="text-sm font-medium text-white truncate">${escapeHtml(user.name)}</div>
        <div class="text-[11px] text-ink-400 truncate">${escapeHtml(user.role)}</div>
      </div>
      ${UI.icon('settings', 15)}`;
    userBox.onclick = () => { location.hash = '#/settings/profile'; };

    document.getElementById('role-badge').textContent = user.role;
    document.getElementById('role-badge').classList.remove('hidden');

    // mobile sidebar toggle
    const sidebar = document.getElementById('sidebar');
    const overlay = document.getElementById('sidebar-overlay');
    document.getElementById('btn-toggle-sidebar').onclick = () => {
      sidebar.classList.toggle('-translate-x-full');
      overlay.classList.toggle('hidden');
    };
    overlay.onclick = () => { sidebar.classList.add('-translate-x-full'); overlay.classList.add('hidden'); };
  },

  bindHeader(user) {
    document.getElementById('btn-logout').classList.remove('hidden');
    document.getElementById('btn-logout').onclick = () => {
      Auth.logout();
      location.hash = '';
      location.reload();
    };

    // Notifications
    const dot = document.getElementById('notif-dot');
    const dropdown = document.getElementById('notif-dropdown');
    const list = document.getElementById('notif-list');
    const renderNotifs = () => {
      const notifs = Store.table('notifications').filter(n => n.userId === user.id || n.userId === null).slice(0, 20);
      const unread = notifs.filter(n => !n.read).length;
      dot.classList.toggle('hidden', unread === 0);
      list.innerHTML = notifs.length ? notifs.map(n => `
        <a href="${n.link || '#'}" data-id="${n.id}" class="notif-item block px-4 py-3 hover:bg-ink-50 ${!n.read ? 'bg-brand-50/40' : ''}">
          <div class="flex items-start gap-2.5">
            <div class="w-2 h-2 rounded-full mt-1.5 shrink-0 ${!n.read ? 'bg-brand-500' : 'bg-transparent'}"></div>
            <div class="min-w-0">
              <div class="text-sm font-medium text-ink-800 truncate">${escapeHtml(n.title)}</div>
              <div class="text-xs text-ink-500 mt-0.5 line-clamp-2">${escapeHtml(n.message)}</div>
              <div class="text-[11px] text-ink-400 mt-1">${new Date(n.timestamp).toLocaleString('en-GB', { day:'2-digit', month:'short', hour:'2-digit', minute:'2-digit' })}</div>
            </div>
          </div>
        </a>`).join('') : `<div class="px-4 py-8 text-center text-sm text-ink-400">No notifications</div>`;
      list.querySelectorAll('.notif-item').forEach(el => el.addEventListener('click', () => {
        const n = Store.find('notifications', el.dataset.id);
        if (n) { n.read = true; Store.save(); }
      }));
    };
    renderNotifs();
    document.getElementById('btn-notifications').onclick = (e) => {
      e.stopPropagation();
      dropdown.classList.toggle('hidden');
      renderNotifs();
    };
    document.getElementById('btn-mark-all-read').onclick = (e) => {
      e.preventDefault(); e.stopPropagation();
      Store.table('notifications').forEach(n => { if (n.userId === user.id || n.userId === null) n.read = true; });
      Store.save(); renderNotifs();
    };
    document.addEventListener('click', (e) => {
      if (!dropdown.contains(e.target) && e.target.id !== 'btn-notifications') dropdown.classList.add('hidden');
    });

    // Global search
    const searchInput = document.getElementById('global-search');
    const resultsBox = document.getElementById('global-search-results');
    searchInput.addEventListener('input', () => this.globalSearch(searchInput.value, resultsBox));
    searchInput.addEventListener('focus', () => { if (searchInput.value) resultsBox.classList.remove('hidden'); });
    document.addEventListener('click', (e) => {
      if (!resultsBox.contains(e.target) && e.target !== searchInput) resultsBox.classList.add('hidden');
    });
  },

  globalSearch(q, box) {
    q = q.trim().toLowerCase();
    if (!q || q.length < 2) { box.classList.add('hidden'); box.innerHTML = ''; return; }
    const db = Store.load();
    const results = [];
    db.customers.filter(c => c.companyName.toLowerCase().includes(q) || c.code.toLowerCase().includes(q)).slice(0, 4)
      .forEach(c => results.push({ type: 'Customer', icon: 'building', label: c.companyName, sub: c.country, link: `#/customers/${c.id}` }));
    db.vendors.filter(v => v.vendorName.toLowerCase().includes(q) || v.code.toLowerCase().includes(q)).slice(0, 4)
      .forEach(v => results.push({ type: 'Vendor', icon: 'truck', label: v.vendorName, sub: v.country, link: `#/vendors/${v.id}` }));
    db.rfqs.filter(r => r.rfqNumber.toLowerCase().includes(q)).slice(0, 4)
      .forEach(r => { const c = Store.find('customers', r.customerId); results.push({ type: 'RFQ', icon: 'file', label: r.rfqNumber, sub: c ? c.companyName : '', link: `#/rfqs/${r.id}` }); });
    db.quotations.filter(qq => qq.quotationNumber.toLowerCase().includes(q)).slice(0, 4)
      .forEach(qq => { const c = Store.find('customers', qq.customerId); results.push({ type: 'Quotation', icon: 'clipboard', label: qq.quotationNumber, sub: c ? c.companyName : '', link: `#/quotations/${qq.id}` }); });
    db.sales_orders.filter(s => s.soNumber.toLowerCase().includes(q) || s.customerPO.toLowerCase().includes(q)).slice(0, 4)
      .forEach(s => { const c = Store.find('customers', s.customerId); results.push({ type: 'Sales Order', icon: 'package', label: s.soNumber, sub: c ? c.companyName : '', link: `#/orders/${s.id}` }); });

    if (!results.length) {
      box.innerHTML = `<div class="px-4 py-6 text-center text-sm text-ink-400">No results for "${escapeHtml(q)}"</div>`;
    } else {
      box.innerHTML = results.map(r => `
        <a href="${r.link}" class="flex items-center gap-3 px-4 py-2.5 hover:bg-ink-50 border-b border-ink-50 last:border-0">
          <div class="w-8 h-8 rounded-lg bg-brand-50 text-brand-600 flex items-center justify-center shrink-0">${UI.icon(r.icon, 15)}</div>
          <div class="min-w-0">
            <div class="text-sm font-medium text-ink-800 truncate">${escapeHtml(r.label)}</div>
            <div class="text-xs text-ink-400 truncate">${escapeHtml(r.type)} · ${escapeHtml(r.sub)}</div>
          </div>
        </a>`).join('');
    }
    box.classList.remove('hidden');
    box.querySelectorAll('a').forEach(a => a.addEventListener('click', () => { box.classList.add('hidden'); document.getElementById('global-search').value = ''; }));
  },

  route() {
    const hash = location.hash.replace(/^#\//, '');
    const parts = hash.split('/').filter(Boolean);
    const key = parts[0] || 'dashboard';
    const item = NAV_ITEMS.find(n => n.key === key);
    const content = document.getElementById('page-content');

    // sidebar active state
    document.querySelectorAll('.nav-link').forEach(a => a.classList.toggle('active', a.dataset.key === key));
    // collapse mobile sidebar on nav
    document.getElementById('sidebar').classList.add('-translate-x-full');
    document.getElementById('sidebar-overlay').classList.add('hidden');

    if (!item) {
      content.innerHTML = UI.emptyState('Page not found', 'The page you are looking for does not exist.');
      return;
    }
    if (!Auth.can(item.module, 'r')) {
      content.innerHTML = UI.emptyState('Access restricted', 'You do not have permission to view this module. Contact your administrator if you believe this is an error.');
      return;
    }
    window.scrollTo(0, 0);
    try {
      item.render(parts.slice(1));
    } catch (err) {
      console.error(err);
      content.innerHTML = UI.emptyState('Something went wrong', 'An error occurred while rendering this page: ' + escapeHtml(err.message));
    }
  },
};

document.addEventListener('DOMContentLoaded', () => App.init());
