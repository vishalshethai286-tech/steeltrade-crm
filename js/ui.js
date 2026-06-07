/* ============================================================================
   SteelTrade CRM — Reusable UI component library (vanilla JS + Tailwind)
   ========================================================================== */

const UI = {};

/* ---------------------------------------------------------------------------
   Status badge color maps
--------------------------------------------------------------------------- */
UI.badgeColors = {
  // generic
  'Active': 'bg-emerald-50 text-emerald-700 border-emerald-200',
  'Inactive': 'bg-ink-100 text-ink-500 border-ink-200',
  // RFQ
  'Received': 'bg-sky-50 text-sky-700 border-sky-200',
  'Under Review': 'bg-amber-50 text-amber-700 border-amber-200',
  'Sent to Purchase': 'bg-violet-50 text-violet-700 border-violet-200',
  'Vendor Pricing Awaited': 'bg-orange-50 text-orange-700 border-orange-200',
  'Estimation Ready': 'bg-cyan-50 text-cyan-700 border-cyan-200',
  'Quotation Submitted': 'bg-indigo-50 text-indigo-700 border-indigo-200',
  'Follow-Up': 'bg-amber-50 text-amber-700 border-amber-200',
  'Won': 'bg-emerald-50 text-emerald-700 border-emerald-200',
  'Lost': 'bg-rose-50 text-rose-700 border-rose-200',
  // quotations
  'Draft': 'bg-ink-100 text-ink-600 border-ink-200',
  'Submitted': 'bg-indigo-50 text-indigo-700 border-indigo-200',
  'Revised': 'bg-amber-50 text-amber-700 border-amber-200',
  'Under Negotiation': 'bg-orange-50 text-orange-700 border-orange-200',
  // priority
  'Low': 'bg-ink-100 text-ink-600 border-ink-200',
  'Medium': 'bg-sky-50 text-sky-700 border-sky-200',
  'High': 'bg-orange-50 text-orange-700 border-orange-200',
  'Urgent': 'bg-rose-50 text-rose-700 border-rose-200',
  // follow-up / payment
  'Pending': 'bg-amber-50 text-amber-700 border-amber-200',
  'Completed': 'bg-emerald-50 text-emerald-700 border-emerald-200',
  'Rescheduled': 'bg-sky-50 text-sky-700 border-sky-200',
  'Closed': 'bg-ink-100 text-ink-500 border-ink-200',
  'Part Received': 'bg-amber-50 text-amber-700 border-amber-200',
  'Received': 'bg-emerald-50 text-emerald-700 border-emerald-200',
  'Overdue': 'bg-rose-50 text-rose-700 border-rose-200',
  'Part Paid': 'bg-amber-50 text-amber-700 border-amber-200',
  'Paid': 'bg-emerald-50 text-emerald-700 border-emerald-200',
  // sales order
  'PO Received': 'bg-sky-50 text-sky-700 border-sky-200',
  'Under Procurement': 'bg-violet-50 text-violet-700 border-violet-200',
  'Under Production': 'bg-orange-50 text-orange-700 border-orange-200',
  'Ready for Inspection': 'bg-amber-50 text-amber-700 border-amber-200',
  'Ready for Dispatch': 'bg-cyan-50 text-cyan-700 border-cyan-200',
  'Shipped': 'bg-indigo-50 text-indigo-700 border-indigo-200',
  'Delivered': 'bg-emerald-50 text-emerald-700 border-emerald-200',
  // grades
  'A': 'bg-emerald-50 text-emerald-700 border-emerald-200',
  'B': 'bg-amber-50 text-amber-700 border-amber-200',
  'C': 'bg-ink-100 text-ink-600 border-ink-200',
  // exec task
  'In Progress': 'bg-sky-50 text-sky-700 border-sky-200',
};
UI.badge = (text, extra = '') => {
  const cls = UI.badgeColors[text] || 'bg-ink-100 text-ink-600 border-ink-200';
  return `<span class="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium border ${cls} ${extra} whitespace-nowrap">${escapeHtml(text)}</span>`;
};
UI.ratingStars = (n) => {
  let out = '<span class="inline-flex items-center gap-0.5">';
  for (let i = 1; i <= 5; i++) {
    out += `<svg width="13" height="13" viewBox="0 0 24 24" fill="${i <= n ? '#f59e0b' : '#e2e5ea'}" stroke="none"><path d="M12 2l2.9 6.6L22 9.3l-5 4.8L18.2 21 12 17.6 5.8 21 7 14.1l-5-4.8 7.1-.7z"/></svg>`;
  }
  return out + '</span>';
};

/* ---------------------------------------------------------------------------
   Page chrome helpers
--------------------------------------------------------------------------- */
UI.pageHeader = (title, subtitle, actionsHtml = '') => `
  <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-6">
    <div>
      <h1 class="text-xl lg:text-2xl font-bold text-ink-900 tracking-tight">${title}</h1>
      ${subtitle ? `<p class="text-sm text-ink-500 mt-0.5">${subtitle}</p>` : ''}
    </div>
    ${actionsHtml ? `<div class="flex items-center gap-2 flex-wrap">${actionsHtml}</div>` : ''}
  </div>`;

UI.btn = (label, opts = {}) => {
  const variants = {
    primary: 'bg-brand-600 hover:bg-brand-700 text-white shadow-sm shadow-brand-700/20',
    secondary: 'bg-white hover:bg-ink-50 text-ink-700 border border-ink-200',
    danger: 'bg-rose-600 hover:bg-rose-700 text-white',
    ghost: 'text-ink-600 hover:bg-ink-100',
  };
  const v = variants[opts.variant || 'secondary'];
  const sz = opts.sm ? 'px-3 py-1.5 text-xs' : 'px-3.5 py-2 text-sm';
  return `<button ${opts.id ? `id="${opts.id}"` : ''} ${opts.attrs || ''} class="inline-flex items-center gap-1.5 ${sz} font-medium rounded-lg transition ${v} ${opts.cls || ''}">${opts.icon || ''}${escapeHtml(label)}</button>`;
};

UI.icon = (name, size = 16) => {
  const icons = {
    plus: '<path d="M12 5v14M5 12h14"/>',
    edit: '<path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.12 2.12 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>',
    trash: '<path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2m3 0-1 14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2L4 6"/>',
    eye: '<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>',
    download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="M7 10l5 5 5-5M12 15V3"/>',
    upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="M17 8l-5-5-5 5M12 3v12"/>',
    filter: '<path d="M22 3H2l8 9.46V19l4 2v-8.54L22 3z"/>',
    chevDown: '<path d="m6 9 6 6 6-6"/>',
    chevLeft: '<path d="m15 18-6-6 6-6"/>',
    chevRight: '<path d="m9 18 6-6-6-6"/>',
    x: '<path d="M18 6 6 18M6 6l12 12"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    arrowRight: '<path d="M5 12h14M12 5l7 7-7 7"/>',
    print: '<path d="M6 9V2h12v7M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/>',
    mail: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-10 6L2 7"/>',
    refresh: '<path d="M3 12a9 9 0 0 1 15-6.7L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-15 6.7L3 16"/><path d="M3 21v-5h5"/>',
    building: '<path d="M3 21h18M5 21V8l7-5 7 5v13M9 21v-6h6v6"/>',
    user: '<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
    file: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/>',
    bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
    calendar: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
    clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
    alert: '<path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><path d="M12 9v4M12 17h.01"/>',
    truck: '<path d="M1 3h15v13H1z"/><path d="M16 8h4l3 3v5h-7V8z"/><circle cx="5.5" cy="18.5" r="2.5"/><circle cx="18.5" cy="18.5" r="2.5"/>',
    dollar: '<path d="M12 1v22M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/>',
    chart: '<path d="M3 3v18h18"/><path d="M18 17V9M13 17V5M8 17v-3"/>',
    search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/>',
    target: '<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/>',
    sparkle: '<path d="M12 3v4M12 17v4M3 12h4M17 12h4M5.6 5.6l2.8 2.8M15.6 15.6l2.8 2.8M18.4 5.6l-2.8 2.8M8.4 15.6l-2.8 2.8"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>',
    package: '<path d="m7.5 4.27 9 5.15"/><path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"/><path d="m3.3 7 8.7 5 8.7-5M12 22V12"/>',
    clipboard: '<rect x="8" y="2" width="8" height="4" rx="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/>',
    grid: '<rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/>',
  };
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="shrink-0">${icons[name] || ''}</svg>`;
};

/* ---------------------------------------------------------------------------
   KPI Card
--------------------------------------------------------------------------- */
UI.kpiCard = ({ label, value, sub, icon, color = 'brand', trend }) => `
  <div class="bg-white rounded-xl border border-ink-200 p-4 lg:p-5 flex items-start justify-between gap-3 hover:shadow-md transition-shadow">
    <div class="min-w-0">
      <div class="text-xs font-medium text-ink-500 uppercase tracking-wide truncate">${label}</div>
      <div class="text-2xl font-bold text-ink-900 mt-1.5 truncate">${value}</div>
      ${sub ? `<div class="text-xs text-ink-400 mt-1">${sub}</div>` : ''}
      ${trend !== undefined ? `<div class="text-xs mt-1.5 font-medium ${trend >= 0 ? 'text-emerald-600' : 'text-rose-600'}">${trend >= 0 ? '▲' : '▼'} ${Math.abs(trend)}% vs last month</div>` : ''}
    </div>
    <div class="w-10 h-10 rounded-lg bg-${color}-50 text-${color}-600 flex items-center justify-center shrink-0">${UI.icon(icon, 20)}</div>
  </div>`;

/* ---------------------------------------------------------------------------
   Card / panel wrapper
--------------------------------------------------------------------------- */
UI.card = (innerHtml, cls = '') => `<div class="bg-white rounded-xl border border-ink-200 ${cls}">${innerHtml}</div>`;
UI.cardHeader = (title, actionsHtml = '') => `
  <div class="px-5 py-4 border-b border-ink-100 flex items-center justify-between gap-3">
    <h3 class="font-semibold text-ink-900 text-sm">${title}</h3>
    ${actionsHtml}
  </div>`;

/* ---------------------------------------------------------------------------
   Empty state
--------------------------------------------------------------------------- */
UI.emptyState = (title, msg, actionHtml = '') => `
  <div class="flex flex-col items-center justify-center text-center py-14 px-6">
    <div class="w-14 h-14 rounded-full bg-ink-100 text-ink-400 flex items-center justify-center mb-3">${UI.icon('search', 24)}</div>
    <div class="font-semibold text-ink-700">${title}</div>
    <div class="text-sm text-ink-400 mt-1 max-w-sm">${msg}</div>
    ${actionHtml ? `<div class="mt-4">${actionHtml}</div>` : ''}
  </div>`;

/* ---------------------------------------------------------------------------
   Table
--------------------------------------------------------------------------- */
// columns: [{ key, label, render?(row), sortable? }]
UI.table = (columns, rows, opts = {}) => {
  if (!rows.length) {
    return UI.emptyState(opts.emptyTitle || 'No records found', opts.emptyMsg || 'Try adjusting your filters or add a new record to get started.', opts.emptyAction || '');
  }
  const head = columns.map(c => `<th class="px-4 py-3 text-left text-[11px] font-semibold text-ink-500 uppercase tracking-wide whitespace-nowrap ${c.cls || ''}">${c.label}</th>`).join('');
  const body = rows.map((row, ri) => {
    const cells = columns.map(c => `<td class="px-4 py-3 text-sm text-ink-700 ${c.cellCls || ''}">${c.render ? c.render(row, ri) : escapeHtml(row[c.key] ?? '—')}</td>`).join('');
    return `<tr class="border-t border-ink-100 hover:bg-ink-50/70 transition-colors ${opts.rowCls ? opts.rowCls(row) : ''}" ${opts.rowAttrs ? opts.rowAttrs(row) : ''}>${cells}</tr>`;
  }).join('');
  return `<div class="overflow-x-auto"><table class="w-full border-collapse min-w-[640px]">
    <thead class="bg-ink-50/80 sticky top-0"><tr>${head}</tr></thead>
    <tbody>${body}</tbody>
  </table></div>`;
};

UI.pagination = (page, totalPages, onPrefix) => {
  if (totalPages <= 1) return '';
  let pages = '';
  for (let i = 1; i <= totalPages; i++) {
    if (i === 1 || i === totalPages || Math.abs(i - page) <= 1) {
      pages += `<button data-page="${i}" class="${onPrefix}-page-btn min-w-[32px] h-8 px-2 rounded-md text-sm font-medium ${i === page ? 'bg-brand-600 text-white' : 'text-ink-600 hover:bg-ink-100'}">${i}</button>`;
    } else if (Math.abs(i - page) === 2) {
      pages += `<span class="px-1 text-ink-400">…</span>`;
    }
  }
  return `<div class="flex items-center justify-between px-4 py-3 border-t border-ink-100">
    <button data-page="${Math.max(1, page - 1)}" class="${onPrefix}-page-btn flex items-center gap-1 px-2.5 py-1.5 text-sm text-ink-600 hover:bg-ink-100 rounded-md disabled:opacity-40" ${page === 1 ? 'disabled' : ''}>${UI.icon('chevLeft', 15)} Prev</button>
    <div class="flex items-center gap-1">${pages}</div>
    <button data-page="${Math.min(totalPages, page + 1)}" class="${onPrefix}-page-btn flex items-center gap-1 px-2.5 py-1.5 text-sm text-ink-600 hover:bg-ink-100 rounded-md disabled:opacity-40" ${page === totalPages ? 'disabled' : ''}>Next ${UI.icon('chevRight', 15)}</button>
  </div>`;
};

/* ---------------------------------------------------------------------------
   Form field helpers
--------------------------------------------------------------------------- */
UI.field = (label, inputHtml, opts = {}) => `
  <div class="${opts.span ? 'sm:col-span-' + opts.span : ''}">
    <label class="block text-xs font-medium text-ink-600 mb-1">${label}${opts.required ? ' <span class="text-rose-500">*</span>' : ''}</label>
    ${inputHtml}
    ${opts.hint ? `<p class="text-[11px] text-ink-400 mt-1">${opts.hint}</p>` : ''}
  </div>`;
const inputCls = "w-full px-3 py-2 text-sm border border-ink-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-400 focus:border-brand-400 bg-white";
UI.input = (id, type = 'text', value = '', extra = '') => `<input id="${id}" type="${type}" value="${escapeHtml(value)}" class="${inputCls}" ${extra} />`;
UI.textarea = (id, value = '', rows = 3, extra = '') => `<textarea id="${id}" rows="${rows}" class="${inputCls}" ${extra}>${escapeHtml(value)}</textarea>`;
UI.select = (id, options, selected = '', extra = '') => `<select id="${id}" class="${inputCls}" ${extra}>${options.map(o => {
  const v = typeof o === 'object' ? o.value : o;
  const l = typeof o === 'object' ? o.label : o;
  return `<option value="${escapeHtml(v)}" ${String(v) === String(selected) ? 'selected' : ''}>${escapeHtml(l)}</option>`;
}).join('')}</select>`;
UI.checkboxGroup = (name, options, selectedArr = []) => `<div class="flex flex-wrap gap-2">${options.map(o => `
  <label class="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs cursor-pointer transition ${selectedArr.includes(o) ? 'bg-brand-50 border-brand-300 text-brand-700' : 'bg-white border-ink-200 text-ink-600 hover:border-ink-300'}">
    <input type="checkbox" name="${name}" value="${escapeHtml(o)}" ${selectedArr.includes(o) ? 'checked' : ''} class="rounded border-ink-300 text-brand-600 focus:ring-brand-400" onchange="this.parentElement.classList.toggle('bg-brand-50');this.parentElement.classList.toggle('border-brand-300');this.parentElement.classList.toggle('text-brand-700')" />
    ${escapeHtml(o)}
  </label>`).join('')}</div>`;

/* ---------------------------------------------------------------------------
   Modal
--------------------------------------------------------------------------- */
UI.openModal = (title, bodyHtml, opts = {}) => {
  const root = document.getElementById('modal-root');
  const width = opts.width || 'max-w-2xl';
  root.innerHTML = `
    <div class="fixed inset-0 z-50 flex items-start lg:items-center justify-center p-3 lg:p-6 overflow-y-auto" id="modal-backdrop">
      <div class="fixed inset-0 bg-ink-950/50 backdrop-blur-[1px]" id="modal-bg"></div>
      <div class="relative bg-white rounded-2xl shadow-2xl w-full ${width} my-6 animate-[fadeIn_.15s_ease-out]">
        <div class="flex items-center justify-between px-6 py-4 border-b border-ink-100">
          <h3 class="font-semibold text-lg text-ink-900">${title}</h3>
          <button id="modal-close" class="p-1.5 rounded-lg text-ink-400 hover:bg-ink-100 hover:text-ink-700">${UI.icon('x', 18)}</button>
        </div>
        <div class="px-6 py-5 max-h-[75vh] overflow-y-auto">${bodyHtml}</div>
      </div>
    </div>`;
  const close = () => { root.innerHTML = ''; if (opts.onClose) opts.onClose(); };
  document.getElementById('modal-close').onclick = close;
  document.getElementById('modal-bg').onclick = close;
  UI._closeModal = close;
  return close;
};
UI.closeModal = () => { if (UI._closeModal) UI._closeModal(); document.getElementById('modal-root').innerHTML = ''; };

UI.confirm = (title, message, onConfirm, opts = {}) => {
  UI.openModal(title, `
    <p class="text-sm text-ink-600">${message}</p>
    <div class="flex justify-end gap-2 mt-6">
      ${UI.btn('Cancel', { id: 'confirm-cancel', variant: 'secondary' })}
      ${UI.btn(opts.confirmLabel || 'Confirm', { id: 'confirm-ok', variant: opts.danger ? 'danger' : 'primary' })}
    </div>`, { width: 'max-w-md' });
  document.getElementById('confirm-cancel').onclick = UI.closeModal;
  document.getElementById('confirm-ok').onclick = () => { UI.closeModal(); onConfirm(); };
};

/* ---------------------------------------------------------------------------
   Toasts
--------------------------------------------------------------------------- */
UI.toast = (message, type = 'success') => {
  const root = document.getElementById('toast-root');
  const colors = { success: 'bg-emerald-600', error: 'bg-rose-600', info: 'bg-ink-800' };
  const el = document.createElement('div');
  el.className = `${colors[type]} text-white text-sm font-medium px-4 py-2.5 rounded-lg shadow-lg flex items-center gap-2 animate-[fadeIn_.2s_ease-out]`;
  el.innerHTML = `${UI.icon(type === 'success' ? 'check' : type === 'error' ? 'alert' : 'sparkle', 16)}<span>${escapeHtml(message)}</span>`;
  root.appendChild(el);
  setTimeout(() => { el.style.opacity = '0'; el.style.transition = 'opacity .3s'; setTimeout(() => el.remove(), 300); }, 3000);
};

/* ---------------------------------------------------------------------------
   Avatar
--------------------------------------------------------------------------- */
UI.avatar = (name, color = '#3b6ff2', size = 32) => {
  const initials = (name || '?').split(' ').map(w => w[0]).slice(0, 2).join('').toUpperCase();
  return `<div style="width:${size}px;height:${size}px;background:${color};font-size:${size * 0.38}px" class="rounded-full text-white flex items-center justify-center font-semibold shrink-0">${initials}</div>`;
};

/* ---------------------------------------------------------------------------
   CSV export helper
--------------------------------------------------------------------------- */
UI.exportCSV = (filename, rows, columns) => {
  const head = columns.map(c => '"' + c.label.replace(/"/g, '""') + '"').join(',');
  const lines = rows.map(r => columns.map(c => {
    let v = c.value ? c.value(r) : (r[c.key] ?? '');
    return '"' + String(v).replace(/"/g, '""') + '"';
  }).join(','));
  const csv = [head, ...lines].join('\r\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); document.body.removeChild(a);
  URL.revokeObjectURL(url);
  UI.toast(`Exported ${rows.length} record(s) to ${filename}`);
};

/* ---------------------------------------------------------------------------
   Timeline item
--------------------------------------------------------------------------- */
UI.timelineItem = (icon, color, title, sub, date, isLast = false) => `
  <div class="flex gap-3">
    <div class="flex flex-col items-center">
      <div class="w-8 h-8 rounded-full bg-${color}-50 text-${color}-600 flex items-center justify-center shrink-0">${UI.icon(icon, 15)}</div>
      ${!isLast ? '<div class="w-px flex-1 bg-ink-200 my-1"></div>' : ''}
    </div>
    <div class="pb-5 min-w-0">
      <div class="text-sm font-medium text-ink-800">${title}</div>
      <div class="text-xs text-ink-500 mt-0.5">${sub}</div>
      <div class="text-[11px] text-ink-400 mt-1">${date}</div>
    </div>
  </div>`;

/* ---------------------------------------------------------------------------
   Filter bar — generic helper to render search + select filters
--------------------------------------------------------------------------- */
UI.filterBar = (id, fields) => `
  <div id="${id}" class="bg-white border border-ink-200 rounded-xl p-3 mb-4 flex flex-wrap items-end gap-3">
    ${fields.map(f => {
      if (f.type === 'search') {
        return `<div class="flex-1 min-w-[200px]"><label class="block text-[11px] font-medium text-ink-500 mb-1">${f.label}</label>
          <div class="relative">${UI.icon('search', 15)}<span class="absolute left-2.5 top-1/2 -translate-y-1/2 text-ink-400">${UI.icon('search', 15)}</span>
          <input id="${f.id}" type="text" placeholder="${f.placeholder || ''}" value="${escapeHtml(f.value || '')}" class="w-full pl-8 pr-3 py-2 text-sm border border-ink-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-400 focus:border-brand-400" /></div></div>`;
      }
      if (f.type === 'select') {
        return `<div class="min-w-[150px]"><label class="block text-[11px] font-medium text-ink-500 mb-1">${f.label}</label>
          ${UI.select(f.id, [{ value: '', label: f.allLabel || 'All' }, ...f.options], f.value || '')}</div>`;
      }
      return '';
    }).join('')}
  </div>`;
