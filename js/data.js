/* ============================================================================
   STEELTRADE CRM �?" Data Layer
   Client-side data store backed by localStorage. Models a relational schema
   (see /docs/SCHEMA.md) for a B2B steel-pipe trading & export company.
   ========================================================================== */

const DB_KEY = 'steeltrade_crm_v1';

/* ---------------------------------------------------------------------------
   Reference / Lookup data (mirrors DB lookup tables)
--------------------------------------------------------------------------- */
const ROLES = ['Admin', 'Management', 'Sales', 'Purchase', 'Estimation', 'Execution', 'Accounts'];

const PRODUCT_CATEGORIES = [
  'Seamless Pipes', 'Welded Pipes', 'Tubes', 'Flanges', 'Fittings (Buttweld)',
  'Fittings (Forged)', 'Plates & Sheets', 'Fasteners', 'Bars & Rods', 'Valves'
];

const MATERIAL_GRADES = [
  'Stainless Steel 304/304L', 'Stainless Steel 316/316L', 'Carbon Steel A106 Gr B',
  'Carbon Steel A53 Gr B', 'Alloy Steel A335 P11/P22', 'Duplex 2205 (UNS S32205)',
  'Super Duplex 2507 (UNS S32750)', 'Nickel Alloy Inconel 625', 'Nickel Alloy Monel 400',
  'Titanium Gr 2', 'Copper-Nickel 90/10'
];

const STANDARDS = ['ASTM A312', 'ASTM A106', 'ASTM A53', 'ASTM A333', 'ASTM A335', 'ASME B16.5', 'ASME B16.9', 'API 5L', 'EN 10216-5', 'DIN 2462'];

const COUNTRIES = [
  'UAE', 'Saudi Arabia', 'Qatar', 'Oman', 'Kuwait', 'India', 'Singapore', 'USA',
  'United Kingdom', 'Germany', 'South Korea', 'China', 'Egypt', 'Nigeria', 'Brazil'
];

const INDUSTRIES = ['Oil & Gas', 'Petrochemical', 'Power Generation', 'Desalination/Water Treatment', 'Shipbuilding', 'Construction/EPC', 'Fertilizer', 'Pharma', 'Marine'];

const CUSTOMER_TYPES = ['Current', 'Target', 'Not Interested'];
const CUSTOMER_GRADES = ['A', 'B', 'C'];
const CUSTOMER_SOURCES = ['Referral', 'Exhibition', 'Website Enquiry', 'Cold Call', 'LinkedIn', 'Tender Portal', 'Existing Relationship'];
const APPROVAL_STATUSES = ['Not Registered', 'Registration In Progress', 'Approved Vendor', 'Approval Expired'];

const VENDOR_TYPES = ['Manufacturer', 'Stockist', 'Trader', 'Service Provider'];

const RFQ_SOURCES = ['Email', 'Website', 'Tender', 'WhatsApp', 'Call', 'LinkedIn'];
const PRIORITIES = ['Low', 'Medium', 'High', 'Urgent'];
const RFQ_STATUSES = ['Received', 'Under Review', 'Sent to Purchase', 'Vendor Pricing Awaited', 'Estimation Ready', 'Quotation Submitted', 'Follow-Up', 'Won', 'Lost'];
const UNITS = ['MT', 'Pcs', 'Meters', 'Kg', 'Sets', 'Nos'];

const QUOTATION_STATUSES = ['Draft', 'Submitted', 'Revised', 'Under Negotiation', 'Won', 'Lost'];
const INCOTERMS = ['EXW', 'FOB', 'CFR', 'CIF', 'DAP', 'DDP', 'FCA'];
const CURRENCIES = ['USD', 'EUR', 'AED', 'INR', 'GBP', 'SAR'];

const FOLLOWUP_TYPES = ['Buying Follow-up', 'Budget Follow-up', 'Technical Follow-up', 'Payment Follow-up', 'Dormant Customer Follow-up'];
const FOLLOWUP_MODES = ['Email', 'Call', 'WhatsApp', 'Meeting'];
const FOLLOWUP_STATUSES = ['Pending', 'Completed', 'Rescheduled', 'Closed'];

const LOST_REASONS = ['High Price', 'Delivery Issue', 'Technical Mismatch', 'Customer Cancelled', 'Bought Locally', 'Competitor Won', 'No Response', 'Approval Issue', 'Payment Terms Issue', 'Other'];

const SO_STATUSES = ['PO Received', 'Under Procurement', 'Under Production', 'Ready for Inspection', 'Ready for Dispatch', 'Shipped', 'Delivered', 'Closed'];

const PAYMENT_STATUSES = ['Pending', 'Part Received', 'Received', 'Overdue'];
const VENDOR_PAYMENT_STATUSES = ['Pending', 'Part Paid', 'Paid', 'Overdue'];

const EXEC_DOC_TYPES = ['Invoice', 'Packing List', 'COO', 'MTC', 'BL/AWB', 'Delivery Confirmation'];

const PERMISSIONS_MATRIX = {
  Admin:        { all: true },
  Management:   { dashboards: 'rw', customers: 'rw', vendors: 'rw', rfqs: 'rw', estimation: 'rw', quotations: 'rw', followups: 'rw', orders: 'rw', execution: 'rw', payments: 'rw', reports: 'rw', settings: 'r', materialcodes: 'rw' },
  Sales:        { dashboards: 'r', customers: 'rw', vendors: 'r',  rfqs: 'rw', estimation: 'r',  quotations: 'rw', followups: 'rw', orders: 'r',  execution: 'r',  payments: 'r',  reports: 'r', settings: '-', materialcodes: 'r' },
  Purchase:     { dashboards: 'r', customers: 'r',  vendors: 'rw', rfqs: 'r',  estimation: 'r',  quotations: '-',  followups: '-',  orders: 'r',  execution: 'r',  payments: 'r',  reports: 'r', settings: '-', materialcodes: 'r' },
  Estimation:   { dashboards: 'r', customers: 'r',  vendors: 'r',  rfqs: 'r',  estimation: 'rw', quotations: 'r',  followups: '-',  orders: '-',  execution: '-',  payments: '-',  reports: 'r', settings: '-', materialcodes: 'rw' },
  Execution:    { dashboards: 'r', customers: 'r',  vendors: 'r',  rfqs: 'r',  estimation: '-',  quotations: 'r',  followups: '-',  orders: 'rw', execution: 'rw', payments: 'r',  reports: 'r', settings: '-', materialcodes: 'r' },
  Accounts:     { dashboards: 'r', customers: 'r',  vendors: 'r',  rfqs: '-',  estimation: '-',  quotations: 'r',  followups: 'r',  orders: 'r',  execution: 'r',  payments: 'rw', reports: 'r', settings: '-', materialcodes: 'r' },
};

/* ---------------------------------------------------------------------------
   Material Code Database �?" master data configuration
   This drives the SKU code-generation engine. Each category defines an
   ordered list of classification fields (each backed by a master table),
   the abbreviation-based code format, and a description template. Admins
   can view/extend the abbreviation master & required-field rules from
   Settings �?' Material Code Setup (mirrors `code_generation_rules` /
   `abbreviation_master` relational tables).
--------------------------------------------------------------------------- */
const MC_ABBREVIATIONS = [
  // Material families
  { term: 'Stainless Steel', abbr: 'SS', group: 'Material Family' },
  { term: 'Carbon Steel', abbr: 'CS', group: 'Material Family' },
  { term: 'Alloy Steel', abbr: 'AS', group: 'Material Family' },
  { term: 'Duplex Stainless Steel', abbr: 'DSS', group: 'Material Family' },
  { term: 'Super Duplex Stainless Steel', abbr: 'SDSS', group: 'Material Family' },
  { term: 'Low Temperature Carbon Steel', abbr: 'LTCS', group: 'Material Family' },
  // Pipe / tube manufacturing forms
  { term: 'Seamless', abbr: 'SMLS', group: 'Product Form' },
  { term: 'Welded', abbr: 'WLD', group: 'Product Form' },
  { term: 'ERW', abbr: 'ERW', group: 'Product Form' },
  // Fitting types
  { term: 'Elbow 90° Long Radius', abbr: 'ELB90LR', group: 'Fitting Type' },
  { term: 'Elbow 45° Long Radius', abbr: 'ELB45LR', group: 'Fitting Type' },
  { term: 'Equal Tee', abbr: 'TEE', group: 'Fitting Type' },
  { term: 'Concentric Reducer', abbr: 'REDCON', group: 'Fitting Type' },
  { term: 'Eccentric Reducer', abbr: 'REDECC', group: 'Fitting Type' },
  { term: 'Cap', abbr: 'CAP', group: 'Fitting Type' },
  { term: 'Coupling', abbr: 'CPLG', group: 'Fitting Type' },
  { term: 'Union', abbr: 'UNION', group: 'Fitting Type' },
  { term: 'Plug', abbr: 'PLUG', group: 'Fitting Type' },
  { term: 'Hex Nipple', abbr: 'NIPPLE', group: 'Fitting Type' },
  // Connection / weld types
  { term: 'Butt Weld', abbr: 'BW', group: 'End Connection' },
  { term: 'Socket Weld', abbr: 'SW', group: 'End Connection' },
  { term: 'Threaded (NPT)', abbr: 'THD', group: 'End Connection' },
  // Flange types
  { term: 'Weld Neck', abbr: 'WN', group: 'Flange Type' },
  { term: 'Slip-On', abbr: 'SO', group: 'Flange Type' },
  { term: 'Blind', abbr: 'BLND', group: 'Flange Type' },
  { term: 'Socket Weld Flange', abbr: 'SWF', group: 'Flange Type' },
  { term: 'Threaded Flange', abbr: 'THDF', group: 'Flange Type' },
  { term: 'Lap Joint', abbr: 'LJ', group: 'Flange Type' },
  // Face types
  { term: 'Raised Face', abbr: 'RF', group: 'Face Type' },
  { term: 'Flat Face', abbr: 'FF', group: 'Face Type' },
  { term: 'Ring Type Joint', abbr: 'RTJ', group: 'Face Type' },
  // Fastener types
  { term: 'Stud Bolt', abbr: 'SB', group: 'Fastener Type' },
  { term: 'Hex Head Bolt', abbr: 'HHB', group: 'Fastener Type' },
  { term: 'Hex Nut', abbr: 'NUT', group: 'Fastener Type' },
  { term: 'Flat Washer', abbr: 'WSHR', group: 'Fastener Type' },
];

const MC_CATEGORY_CONFIGS = [
  {
    key: 'pipes', name: 'Pipes', abbr: 'PIPE',
    fields: [
      { key: 'form',     label: 'Pipe Type (Manufacturing)', table: 'mc_types',     group: 'Product Form' },
      { key: 'family',   label: 'Material Family',           table: 'mc_families' },
      { key: 'grade',    label: 'Grade',                     table: 'mc_grades',    dependsOn: 'family' },
      { key: 'size',     label: 'Size (NPS)',                table: 'mc_sizes' },
      { key: 'schedule', label: 'Schedule',                  table: 'mc_schedules', group: 'Schedule' },
      { key: 'standard', label: 'Standard',                  table: 'mc_standards' },
    ],
    required: ['form', 'family', 'grade', 'size', 'schedule'],
    codeParts: c => [c.abbreviation, c.form && c.form.abbreviation, c.family && c.family.abbreviation, c.grade && c.grade.abbreviation, c.size && c.size.abbreviation, c.schedule && c.schedule.abbreviation],
    describe: c => `${c.form ? c.form.name : ''} ${c.family ? c.family.name : ''} Pipe, ${c.standard ? c.standard.abbreviation + ' ' : ''}${c.grade ? c.grade.abbreviation : ''}, Size ${c.size ? c.size.name : ''}, Schedule ${c.schedule ? c.schedule.abbreviation : ''}`.replace(/\s+/g, ' ').trim(),
    examples: ['PIPE-SMLS-SS-TP304L-6IN-SCH40S', 'PIPE-WLD-CS-A106GRB-12IN-STD'],
  },
  {
    key: 'tubes', name: 'Tubes', abbr: 'TUBE',
    fields: [
      { key: 'form',     label: 'Tube Type (Manufacturing)', table: 'mc_types',     group: 'Product Form' },
      { key: 'family',   label: 'Material Family',           table: 'mc_families' },
      { key: 'grade',    label: 'Grade',                     table: 'mc_grades',    dependsOn: 'family' },
      { key: 'size',     label: 'Outside Diameter (OD)',     table: 'mc_sizes' },
      { key: 'schedule', label: 'Wall Thickness',            table: 'mc_schedules', group: 'Thickness' },
      { key: 'standard', label: 'Standard',                  table: 'mc_standards' },
    ],
    required: ['form', 'family', 'grade', 'size', 'schedule'],
    codeParts: c => [c.abbreviation, c.form && c.form.abbreviation, c.family && c.family.abbreviation, c.grade && c.grade.abbreviation, c.size && c.size.abbreviation, c.schedule && c.schedule.abbreviation],
    describe: c => `${c.form ? c.form.name : ''} ${c.family ? c.family.name : ''} Tube, ${c.standard ? c.standard.abbreviation + ' ' : ''}${c.grade ? c.grade.abbreviation : ''}, OD ${c.size ? c.size.name : ''}, Wall Thickness ${c.schedule ? c.schedule.abbreviation : ''}`.replace(/\s+/g, ' ').trim(),
    examples: ['TUBE-SMLS-SS-TP316L-25MMOD-2.0MMWT'],
  },
  {
    key: 'bw_fittings', name: 'Buttweld Fittings', abbr: 'BW',
    fields: [
      { key: 'fitting',  label: 'Fitting Type',     table: 'mc_types',     group: 'Fitting Type' },
      { key: 'form',     label: 'Manufacturing',    table: 'mc_types',     group: 'Product Form' },
      { key: 'family',   label: 'Material Family',  table: 'mc_families' },
      { key: 'grade',    label: 'Grade',            table: 'mc_grades',    dependsOn: 'family' },
      { key: 'size',     label: 'Size (NPS)',       table: 'mc_sizes' },
      { key: 'schedule', label: 'Schedule',         table: 'mc_schedules', group: 'Schedule' },
      { key: 'standard', label: 'Standard',         table: 'mc_standards' },
    ],
    required: ['fitting', 'family', 'grade', 'size', 'schedule'],
    codeParts: c => [c.abbreviation, c.form && c.form.abbreviation, c.fitting && c.fitting.abbreviation, c.family && c.family.abbreviation, c.grade && c.grade.abbreviation, c.size && c.size.abbreviation, c.schedule && c.schedule.abbreviation],
    describe: c => `Buttweld ${c.fitting ? c.fitting.name : ''}${c.form ? ' (' + c.form.name + ')' : ''}, ${c.family ? c.family.name : ''} ${c.grade ? c.grade.abbreviation : ''}, Size ${c.size ? c.size.name : ''}, Schedule ${c.schedule ? c.schedule.abbreviation : ''}, ${c.standard ? c.standard.abbreviation : ''}`.replace(/\s+/g, ' ').trim(),
    examples: ['BW-SMLS-ELBOW90LR-SS-TP316L-6IN-SCH40S'],
  },
  {
    key: 'sw_fittings', name: 'Forged / Socket-Weld Fittings', abbr: 'SW',
    fields: [
      { key: 'fitting',  label: 'Fitting Type',      table: 'mc_types',     group: 'Fitting Type' },
      { key: 'conn',     label: 'End Connection',    table: 'mc_attributes', group: 'End Connection' },
      { key: 'family',   label: 'Material Family',   table: 'mc_families' },
      { key: 'grade',    label: 'Grade',             table: 'mc_grades',    dependsOn: 'family' },
      { key: 'size',     label: 'Size (NPS)',        table: 'mc_sizes' },
      { key: 'schedule', label: 'Pressure Class',    table: 'mc_schedules', group: 'Class' },
      { key: 'standard', label: 'Standard',          table: 'mc_standards' },
    ],
    required: ['fitting', 'conn', 'family', 'grade', 'size', 'schedule'],
    codeParts: c => [c.conn && c.conn.abbreviation, c.fitting && c.fitting.abbreviation, c.family && c.family.abbreviation, c.grade && c.grade.abbreviation, c.size && c.size.abbreviation, c.schedule && c.schedule.abbreviation],
    describe: c => `Forged ${c.fitting ? c.fitting.name : ''}, ${c.conn ? c.conn.name : ''} End, ${c.family ? c.family.name : ''} ${c.grade ? c.grade.abbreviation : ''}, Size ${c.size ? c.size.name : ''}, Class ${c.schedule ? c.schedule.abbreviation : ''}, ${c.standard ? c.standard.abbreviation : ''}`.replace(/\s+/g, ' ').trim(),
    examples: ['SW-ELB90LR-SS-F316L-1IN-3000LB-B16.11'],
  },
  {
    key: 'flanges', name: 'Flanges', abbr: 'FLG',
    fields: [
      { key: 'ftype',    label: 'Flange Type',     table: 'mc_types',      group: 'Flange Type' },
      { key: 'face',     label: 'Face Type',       table: 'mc_attributes', group: 'Face Type' },
      { key: 'family',   label: 'Material Family', table: 'mc_families' },
      { key: 'grade',    label: 'Grade',           table: 'mc_grades',     dependsOn: 'family' },
      { key: 'schedule', label: 'Pressure Class',  table: 'mc_schedules',  group: 'Class' },
      { key: 'size',     label: 'Size (NPS)',      table: 'mc_sizes' },
      { key: 'standard', label: 'Standard',        table: 'mc_standards' },
    ],
    required: ['ftype', 'face', 'family', 'grade', 'schedule', 'size'],
    codeParts: c => [c.abbreviation, (c.ftype && c.face) ? (c.ftype.abbreviation + c.face.abbreviation) : (c.ftype ? c.ftype.abbreviation : ''), c.family && c.family.abbreviation, c.grade && c.grade.abbreviation, c.schedule && c.schedule.abbreviation, c.size && c.size.abbreviation, c.standard && c.standard.abbreviation],
    describe: c => `${c.ftype ? c.ftype.name : ''} Flange, ${c.face ? c.face.name : ''}, ${c.family ? c.family.name : ''} ${c.grade ? c.grade.abbreviation : ''}, Class ${c.schedule ? c.schedule.abbreviation : ''}, Size ${c.size ? c.size.name : ''}, ${c.standard ? c.standard.abbreviation : ''}`.replace(/\s+/g, ' ').trim(),
    examples: ['FLG-WNRF-SS-F304L-150-6IN-ASMEB16.5'],
  },
  {
    key: 'plates', name: 'Plates & Sheets', abbr: 'PL',
    fields: [
      { key: 'family',   label: 'Material Family', table: 'mc_families' },
      { key: 'grade',    label: 'Grade',           table: 'mc_grades',    dependsOn: 'family' },
      { key: 'schedule', label: 'Thickness',       table: 'mc_schedules', group: 'Thickness' },
      { key: 'size',     label: 'Size / Sheet Dimension', table: 'mc_sizes' },
      { key: 'standard', label: 'Standard',        table: 'mc_standards' },
    ],
    required: ['family', 'grade', 'schedule', 'standard'],
    codeParts: c => [c.abbreviation, c.family && c.family.abbreviation, c.grade && c.grade.abbreviation, c.schedule && c.schedule.abbreviation, c.size && c.size.abbreviation, c.standard && c.standard.abbreviation],
    describe: c => `${c.family ? c.family.name : ''} Plate, ${c.standard ? c.standard.abbreviation + ' ' : ''}${c.grade ? c.grade.abbreviation : ''}, Thickness ${c.schedule ? c.schedule.abbreviation : ''}${c.size ? ', Size ' + c.size.name : ''}`.replace(/\s+/g, ' ').trim(),
    examples: ['PL-SS-A240TP304L-10MM-2500X1250-ASTMA240'],
  },
  {
    key: 'fasteners', name: 'Fasteners', abbr: 'FAST',
    fields: [
      { key: 'ftype',    label: 'Fastener Type',   table: 'mc_types',     group: 'Fastener Type' },
      { key: 'family',   label: 'Material Family', table: 'mc_families' },
      { key: 'grade',    label: 'Grade',           table: 'mc_grades',    dependsOn: 'family' },
      { key: 'size',     label: 'Size x Length',   table: 'mc_sizes' },
      { key: 'standard', label: 'Standard',        table: 'mc_standards' },
    ],
    required: ['ftype', 'family', 'grade', 'size', 'standard'],
    codeParts: c => [c.abbreviation, c.ftype && c.ftype.abbreviation, c.family && c.family.abbreviation, c.grade && c.grade.abbreviation, c.size && c.size.abbreviation, c.standard && c.standard.abbreviation],
    describe: c => `${c.ftype ? c.ftype.name : ''}, ${c.family ? c.family.name : ''} Grade ${c.grade ? c.grade.abbreviation : ''}, Size ${c.size ? c.size.name : ''}, ${c.standard ? c.standard.abbreviation : ''}`.replace(/\s+/g, ' ').trim(),
    examples: ['FAST-SB-AS-B7-M24X150-A193'],
  },
];
function mcConfig(key) { return MC_CATEGORY_CONFIGS.find(c => c.key === key); }
// Generate {code, description} from a category config + a map of selected master records
function mcGenerate(cfg, sel) {
  const ctx = Object.assign({ abbr: cfg.abbr, abbreviation: cfg.abbr }, sel);
  const code = cfg.codeParts(ctx).filter(Boolean).join('-').toUpperCase().replace(/[^A-Z0-9.\-\/]/g, '');
  const description = cfg.describe(ctx);
  return { code, description };
}

/* ---------------------------------------------------------------------------
   Utility helpers
--------------------------------------------------------------------------- */
function uid(prefix) {
  return prefix + '-' + Math.random().toString(36).slice(2, 7).toUpperCase() + Date.now().toString(36).slice(-4).toUpperCase();
}
function todayISO(offsetDays = 0) {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return d.toISOString().slice(0, 10);
}
function fmtDate(iso) {
  if (!iso) return '�?"';
  const d = new Date(iso);
  if (isNaN(d)) return iso;
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}
function fmtMoney(val, ccy = 'USD') {
  if (val === undefined || val === null || isNaN(val)) return '�?"';
  const symbols = { USD: '$', EUR: '�,�', AED: 'AED ', INR: '�,�', GBP: '£', SAR: 'SAR ' };
  return (symbols[ccy] || ccy + ' ') + Number(val).toLocaleString('en-US', { maximumFractionDigits: 2 });
}
function daysBetween(a, b) {
  return Math.round((new Date(b) - new Date(a)) / 86400000);
}
function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
function pickN(arr, n) {
  const copy = [...arr];
  const out = [];
  for (let i = 0; i < n && copy.length; i++) out.push(copy.splice(Math.floor(Math.random() * copy.length), 1)[0]);
  return out;
}
function rand(min, max) { return Math.floor(Math.random() * (max - min + 1)) + min; }
function escapeHtml(s) {
  if (s === undefined || s === null) return '';
  return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

/* ---------------------------------------------------------------------------
   Store �?" thin persistence wrapper around localStorage
--------------------------------------------------------------------------- */
const Store = {
  data: null,
  load() {
    if (this.data) return this.data;
    const raw = localStorage.getItem(DB_KEY);
    if (raw) {
      try { this.data = JSON.parse(raw); return this.data; } catch (e) { /* fallthrough to seed */ }
    }
    this.data = seedDatabase();
    this.save();
    return this.data;
  },
  save() {
    localStorage.setItem(DB_KEY, JSON.stringify(this.data));
  },
  reset() {
    localStorage.removeItem(DB_KEY);
    this.data = null;
    return this.load();
  },
  // Generic helpers
  table(name) { return this.load()[name]; },
  find(table, id) { return this.table(table).find(r => r.id === id); },
  upsert(table, record) {
    const t = this.table(table);
    const idx = t.findIndex(r => r.id === record.id);
    if (idx >= 0) t[idx] = record; else t.push(record);
    this.save();
    return record;
  },
  remove(table, id) {
    const t = this.table(table);
    const idx = t.findIndex(r => r.id === id);
    if (idx >= 0) { t.splice(idx, 1); this.save(); return true; }
    return false;
  },
};

/* ---------------------------------------------------------------------------
   Activity log + notifications
--------------------------------------------------------------------------- */
function logActivity(entityType, entityId, action, field, oldValue, newValue, note) {
  const db = Store.load();
  const user = Auth.currentUser();
  db.activity_logs.unshift({
    id: uid('LOG'),
    entityType, entityId, action,
    field: field || null,
    oldValue: oldValue !== undefined ? String(oldValue) : null,
    newValue: newValue !== undefined ? String(newValue) : null,
    note: note || null,
    userId: user ? user.id : null,
    userName: user ? user.name : 'System',
    timestamp: new Date().toISOString(),
  });
  if (db.activity_logs.length > 800) db.activity_logs.length = 800;
  Store.save();
}
function notify(userId, title, message, link, type = 'info') {
  const db = Store.load();
  db.notifications.unshift({
    id: uid('NTF'), userId, title, message, link, type,
    read: false, timestamp: new Date().toISOString(),
  });
  Store.save();
}

/* ---------------------------------------------------------------------------
   Auth �?" simple session-based auth using localStorage
--------------------------------------------------------------------------- */
const SESSION_KEY = 'steeltrade_crm_session';
const Auth = {
  currentUser() {
    const id = sessionStorage.getItem(SESSION_KEY) || localStorage.getItem(SESSION_KEY);
    if (!id) return null;
    return Store.table('users').find(u => u.id === id) || null;
  },
  login(email, password, remember) {
    const user = Store.table('users').find(u => u.email.toLowerCase() === email.toLowerCase() && u.password === password && u.active);
    if (!user) return null;
    if (remember) localStorage.setItem(SESSION_KEY, user.id);
    sessionStorage.setItem(SESSION_KEY, user.id);
    user.lastLogin = new Date().toISOString();
    Store.save();
    logActivity('user', user.id, 'login', null, null, null, `${user.name} logged in`);
    return user;
  },
  logout() {
    const u = this.currentUser();
    if (u) logActivity('user', u.id, 'logout', null, null, null, `${u.name} logged out`);
    sessionStorage.removeItem(SESSION_KEY);
    localStorage.removeItem(SESSION_KEY);
  },
  can(module, level = 'r') {
    const u = this.currentUser();
    if (!u) return false;
    const perm = PERMISSIONS_MATRIX[u.role];
    if (!perm) return false;
    if (perm.all) return true;
    const p = perm[module];
    if (!p || p === '-') return false;
    if (level === 'r') return p === 'r' || p === 'rw';
    return p === 'rw';
  },
};

/* ---------------------------------------------------------------------------
   Seed Material Code Database master tables + realistic SKU records
--------------------------------------------------------------------------- */
function seedMaterialCodeMasters(db) {
  const admin = db.users.find(u => u.role === 'Admin');
  const by = admin ? admin.id : null;
  const created = todayISO(-rand(150, 500));
  const mk = (table, fields) => {
    const r = Object.assign({ id: uid('MC'), active: true, parentId: null, group: null, description: '',
      createdBy: by, updatedBy: by, createdAt: created, updatedAt: created }, fields);
    db[table].push(r);
    return r;
  };

  MC_CATEGORY_CONFIGS.forEach(cfg => mk('mc_categories', { name: cfg.name, abbreviation: cfg.abbr, key: cfg.key, description: `${cfg.name} classification hierarchy & SKU code generation rules.` }));
  MC_ABBREVIATIONS.forEach(a => mk('mc_abbreviations', { name: a.term, abbreviation: a.abbreviation, group: a.group }));

  const forms = {};
  [['Seamless', 'SMLS'], ['Welded', 'WLD'], ['ERW', 'ERW']].forEach(([n, a]) => forms[a] = mk('mc_types', { name: n, abbreviation: a, group: 'Product Form' }));

  const fittings = {};
  [['Elbow 90° Long Radius', 'ELB90LR'], ['Elbow 45° Long Radius', 'ELB45LR'], ['Equal Tee', 'TEE'],
   ['Concentric Reducer', 'REDCON'], ['Eccentric Reducer', 'REDECC'], ['Cap', 'CAP'],
   ['Coupling', 'CPLG'], ['Union', 'UNION'], ['Plug', 'PLUG'], ['Hex Nipple', 'NIPPLE']]
    .forEach(([n, a]) => fittings[a] = mk('mc_types', { name: n, abbreviation: a, group: 'Fitting Type' }));

  const ftypes = {};
  [['Weld Neck', 'WN'], ['Slip-On', 'SO'], ['Blind', 'BLND'], ['Socket Weld Flange', 'SWF'], ['Threaded Flange', 'THDF'], ['Lap Joint', 'LJ']]
    .forEach(([n, a]) => ftypes[a] = mk('mc_types', { name: n, abbreviation: a, group: 'Flange Type' }));

  const fasttypes = {};
  [['Stud Bolt', 'SB'], ['Hex Head Bolt', 'HHB'], ['Hex Nut', 'NUT'], ['Flat Washer', 'WSHR']]
    .forEach(([n, a]) => fasttypes[a] = mk('mc_types', { name: n, abbreviation: a, group: 'Fastener Type' }));

  const fam = {};
  [['Stainless Steel', 'SS'], ['Carbon Steel', 'CS'], ['Alloy Steel', 'AS'],
   ['Duplex Stainless Steel', 'DSS'], ['Super Duplex Stainless Steel', 'SDSS'], ['Low Temperature Carbon Steel', 'LTCS']]
    .forEach(([n, a]) => fam[a] = mk('mc_families', { name: n, abbreviation: a }));

  const grade = (familyAbbr, name, abbr) => mk('mc_grades', { name, abbreviation: abbr, parentId: fam[familyAbbr].id });
  const g = {
    TP304: grade('SS', 'TP304', 'TP304'), TP304L: grade('SS', 'TP304L', 'TP304L'),
    TP316: grade('SS', 'TP316', 'TP316'), TP316L: grade('SS', 'TP316L', 'TP316L'),
    TP321: grade('SS', 'TP321', 'TP321'),
    F304L: grade('SS', 'F304L (Forged Stainless)', 'F304L'), F316L: grade('SS', 'F316L (Forged Stainless)', 'F316L'),
    A106GRB: grade('CS', 'A106 Grade B', 'A106GRB'), A53GRB: grade('CS', 'A53 Grade B', 'A53GRB'),
    A105: grade('CS', 'A105 (Forged Carbon Steel)', 'A105'), WCB: grade('CS', 'A216 WCB (Cast Carbon Steel)', 'WCB'),
    P11: grade('AS', 'A335 Grade P11', 'P11'), P22: grade('AS', 'A335 Grade P22', 'P22'),
    B7: grade('AS', 'ASTM A193 Grade B7', 'B7'), B16: grade('AS', 'ASTM A193 Grade B16', 'B16'),
    S31803: grade('DSS', 'UNS S31803 (Duplex 2205)', 'S31803'),
    S32750: grade('SDSS', 'UNS S32750 (Super Duplex 2507)', 'S32750'),
    A333GR6: grade('LTCS', 'A333 Grade 6', 'A333GR6'),
  };

  const sz = {};
  ['1/2IN', '3/4IN', '1IN', '1-1/2IN', '2IN', '3IN', '4IN', '6IN', '8IN', '10IN', '12IN', '16IN', '20IN', '24IN']
    .forEach(s => sz['NPS-' + s] = mk('mc_sizes', { name: 'NPS ' + s.replace('IN', '"'), abbreviation: s, group: 'NPS' }));
  ['25', '38', '50', '63.5'].forEach(s => sz['OD-' + s] = mk('mc_sizes', { name: 'OD ' + s + ' mm', abbreviation: s + 'MMOD', group: 'Outside Diameter' }));
  ['2500x1250', '3000x1500', '6000x2000'].forEach(s => sz['PL-' + s] = mk('mc_sizes', { name: s.replace('x', ' x ') + ' mm sheet', abbreviation: s.toUpperCase().replace('X', 'X') + 'MM', group: 'Sheet Size' }));
  ['M16x100', 'M20x120', 'M24x150', 'M30x180'].forEach(s => sz['FAST-' + s] = mk('mc_sizes', { name: s, abbreviation: s.toUpperCase(), group: 'Fastener Size' }));

  const sch = {};
  ['SCH10S', 'SCH40S', 'SCH80S', 'STD', 'XS', 'SCH40', 'SCH80', 'SCH160'].forEach(s => sch['SCH-' + s] = mk('mc_schedules', { name: 'Schedule ' + s.replace('SCH', ''), abbreviation: s, group: 'Schedule' }));
  ['1.5', '2.0', '3.0'].forEach(s => sch['WT-' + s] = mk('mc_schedules', { name: 'Wall Thickness ' + s + ' mm', abbreviation: s + 'MMWT', group: 'Thickness' }));
  ['6', '8', '10', '12', '16', '20', '25'].forEach(s => sch['THK-' + s] = mk('mc_schedules', { name: 'Thickness ' + s + ' mm', abbreviation: s + 'MM', group: 'Thickness' }));
  ['150', '300', '600', '900', '1500', '2500'].forEach(s => sch['CLS-' + s] = mk('mc_schedules', { name: 'Pressure Class ' + s + '#', abbreviation: s, group: 'Class' }));
  ['3000', '6000', '9000'].forEach(s => sch['SWCLS-' + s] = mk('mc_schedules', { name: 'Class ' + s + '# (Socket Weld/Threaded)', abbreviation: s + 'LB', group: 'Class' }));

  const std = {};
  [['ASTM A312', 'A312'], ['ASTM A106', 'A106'], ['ASTM A53', 'A53'], ['ASTM A333', 'A333'], ['ASTM A335', 'A335'], ['ASTM A790', 'A790'],
   ['ASME B16.9', 'B16.9'], ['ASME B16.11', 'B16.11'], ['ASME B16.5', 'B16.5'], ['ASME B16.47', 'B16.47'], ['MSS SP-43', 'SP43'],
   ['ASTM A240', 'A240'], ['ASME SA-516', 'SA516'], ['ASTM A193', 'A193'], ['ASTM A194', 'A194'], ['API 5L', 'API5L']]
    .forEach(([n, a]) => std[a] = mk('mc_standards', { name: n, abbreviation: a }));

  const conn = {};
  [['Butt Weld', 'BW'], ['Socket Weld', 'SW'], ['Threaded (NPT)', 'THD']].forEach(([n, a]) => conn[a] = mk('mc_attributes', { name: n, abbreviation: a, group: 'End Connection' }));
  const face = {};
  [['Raised Face', 'RF'], ['Flat Face', 'FF'], ['Ring Type Joint', 'RTJ']].forEach(([n, a]) => face[a] = mk('mc_attributes', { name: n, abbreviation: a, group: 'Face Type' }));

  /* ---- Generate realistic material_codes records per category using the engine ---- */
  const seedSet = [
    // Pipes
    { cat: 'pipes', sel: { form: forms.SMLS, family: fam.SS, grade: g.TP304L, size: sz['NPS-6IN'], schedule: sch['SCH-SCH40S'], standard: std.A312 } },
    { cat: 'pipes', sel: { form: forms.SMLS, family: fam.SS, grade: g.TP316L, size: sz['NPS-8IN'], schedule: sch['SCH-SCH40S'], standard: std.A312 } },
    { cat: 'pipes', sel: { form: forms.SMLS, family: fam.SS, grade: g.TP316L, size: sz['NPS-4IN'], schedule: sch['SCH-SCH80S'], standard: std.A312 } },
    { cat: 'pipes', sel: { form: forms.WLD,  family: fam.CS, grade: g.A106GRB, size: sz['NPS-12IN'], schedule: sch['SCH-STD'], standard: std.A106 } },
    { cat: 'pipes', sel: { form: forms.SMLS, family: fam.CS, grade: g.A106GRB, size: sz['NPS-2IN'], schedule: sch['SCH-SCH40'], standard: std.A106 } },
    { cat: 'pipes', sel: { form: forms.WLD,  family: fam.CS, grade: g.A106GRB, size: sz['NPS-16IN'], schedule: sch['SCH-STD'], standard: std.API5L } },
    { cat: 'pipes', sel: { form: forms.SMLS, family: fam.AS, grade: g.P11, size: sz['NPS-10IN'], schedule: sch['SCH-SCH80'], standard: std.A335 } },
    { cat: 'pipes', sel: { form: forms.SMLS, family: fam.DSS, grade: g.S31803, size: sz['NPS-6IN'], schedule: sch['SCH-SCH40S'], standard: std.A790 } },
    { cat: 'pipes', sel: { form: forms.SMLS, family: fam.SDSS, grade: g.S32750, size: sz['NPS-8IN'], schedule: sch['SCH-SCH80S'], standard: std.A790 } },
    { cat: 'pipes', sel: { form: forms.SMLS, family: fam.LTCS, grade: g.A333GR6, size: sz['NPS-3IN'], schedule: sch['SCH-SCH80'], standard: std.A333 } },
    // Tubes
    { cat: 'tubes', sel: { form: forms.SMLS, family: fam.SS, grade: g.TP316L, size: sz['OD-25'], schedule: sch['WT-2.0'], standard: std.A213 || std.A312 } },
    { cat: 'tubes', sel: { form: forms.SMLS, family: fam.SS, grade: g.TP304L, size: sz['OD-38'], schedule: sch['WT-1.5'], standard: std.A312 } },
    { cat: 'tubes', sel: { form: forms.WLD,  family: fam.CS, grade: g.A106GRB, size: sz['OD-50'], schedule: sch['WT-3.0'], standard: std.A53 } },
    // Buttweld fittings
    { cat: 'bw_fittings', sel: { fitting: fittings.ELB90LR, form: forms.SMLS, family: fam.SS, grade: g.TP316L, size: sz['NPS-6IN'], schedule: sch['SCH-SCH40S'], standard: std['B16.9'] } },
    { cat: 'bw_fittings', sel: { fitting: fittings.TEE, form: forms.SMLS, family: fam.SS, grade: g.TP304L, size: sz['NPS-4IN'], schedule: sch['SCH-SCH40S'], standard: std['B16.9'] } },
    { cat: 'bw_fittings', sel: { fitting: fittings.REDCON, form: forms.SMLS, family: fam.CS, grade: g.A106GRB, size: sz['NPS-8IN'], schedule: sch['SCH-STD'], standard: std['B16.9'] } },
    { cat: 'bw_fittings', sel: { fitting: fittings.ELB45LR, form: forms.SMLS, family: fam.SS, grade: g.TP316L, size: sz['NPS-2IN'], schedule: sch['SCH-SCH80S'], standard: std['B16.9'] } },
    { cat: 'bw_fittings', sel: { fitting: fittings.CAP, form: forms.SMLS, family: fam.CS, grade: g.A106GRB, size: sz['NPS-12IN'], schedule: sch['SCH-STD'], standard: std['B16.9'] } },
    // Forged / Socket-weld fittings
    { cat: 'sw_fittings', sel: { fitting: fittings.ELB90LR, conn: conn.SW, family: fam.SS, grade: g.F316L, size: sz['NPS-1IN'], schedule: sch['SWCLS-3000'], standard: std['B16.11'] } },
    { cat: 'sw_fittings', sel: { fitting: fittings.TEE, conn: conn.SW, family: fam.SS, grade: g.F304L, size: sz['NPS-3/4IN'], schedule: sch['SWCLS-3000'], standard: std['B16.11'] } },
    { cat: 'sw_fittings', sel: { fitting: fittings.UNION, conn: conn.THD, family: fam.CS, grade: g.A105, size: sz['NPS-1/2IN'], schedule: sch['SWCLS-6000'], standard: std['B16.11'] } },
    { cat: 'sw_fittings', sel: { fitting: fittings.CPLG, conn: conn.SW, family: fam.SS, grade: g.F316L, size: sz['NPS-2IN'], schedule: sch['SWCLS-3000'], standard: std['B16.11'] } },
    { cat: 'sw_fittings', sel: { fitting: fittings.NIPPLE, conn: conn.THD, family: fam.CS, grade: g.A105, size: sz['NPS-1IN'], schedule: sch['SWCLS-6000'], standard: std['B16.11'] } },
    // Flanges
    { cat: 'flanges', sel: { ftype: ftypes.WN, face: face.RF, family: fam.SS, grade: g.F304L, schedule: sch['CLS-150'], size: sz['NPS-6IN'], standard: std['B16.5'] } },
    { cat: 'flanges', sel: { ftype: ftypes.SO, face: face.RF, family: fam.CS, grade: g.A105, schedule: sch['CLS-300'], size: sz['NPS-8IN'], standard: std['B16.5'] } },
    { cat: 'flanges', sel: { ftype: ftypes.BLND, face: face.RF, family: fam.SS, grade: g.F316L, schedule: sch['CLS-150'], size: sz['NPS-4IN'], standard: std['B16.5'] } },
    { cat: 'flanges', sel: { ftype: ftypes.WN, face: face.RTJ, family: fam.AS, grade: g.B16, schedule: sch['CLS-900'], size: sz['NPS-3IN'], standard: std['B16.5'] } },
    { cat: 'flanges', sel: { ftype: ftypes.SWF, face: face.RF, family: fam.SS, grade: g.F316L, schedule: sch['CLS-300'], size: sz['NPS-2IN'], standard: std['B16.5'] } },
    { cat: 'flanges', sel: { ftype: ftypes.LJ, face: face.RF, family: fam.CS, grade: g.A105, schedule: sch['CLS-150'], size: sz['NPS-12IN'], standard: std['B16.47'] } },
    // Plates & Sheets
    { cat: 'plates', sel: { family: fam.SS, grade: g.TP304L, schedule: sch['THK-10'], size: sz['PL-2500x1250'], standard: std.A240 } },
    { cat: 'plates', sel: { family: fam.SS, grade: g.TP316L, schedule: sch['THK-12'], size: sz['PL-3000x1500'], standard: std.A240 } },
    { cat: 'plates', sel: { family: fam.CS, grade: g.WCB, schedule: sch['THK-20'], size: sz['PL-6000x2000'], standard: std.SA516 } },
    // Fasteners
    { cat: 'fasteners', sel: { ftype: fasttypes.SB, family: fam.AS, grade: g.B7, size: sz['FAST-M16x100'], standard: std.A193 } },
    { cat: 'fasteners', sel: { ftype: fasttypes.SB, family: fam.SS, grade: g.TP316, size: sz['FAST-M20x120'], standard: std.A193 } },
    { cat: 'fasteners', sel: { ftype: fasttypes.NUT, family: fam.AS, grade: g.B16, size: sz['FAST-M24x150'], standard: std.A194 } },
    { cat: 'fasteners', sel: { ftype: fasttypes.HHB, family: fam.SS, grade: g.TP304, size: sz['FAST-M30x180'], standard: std.A193 } },
  ];

  const seenCodes = new Set();
  seedSet.forEach((entry, idx) => {
    const cfg = mcConfig(entry.cat);
    const cat = db.mc_categories.find(c => c.key === entry.cat);
    const { code, description } = mcGenerate(cfg, entry.sel);
    if (seenCodes.has(code)) return; // skip accidental dup combos in seed list
    seenCodes.add(code);
    const rec = {
      id: uid('SKU'), code, description, autoDescription: description,
      categoryId: cat.id, categoryKey: cfg.key,
      attributes: Object.keys(entry.sel).reduce((o, k) => { const v = entry.sel[k]; if (v) o[k] = { id: v.id, name: v.name, abbreviation: v.abbreviation }; return o; }, {}),
      revision: 1, previousVersionId: null,
      active: Math.random() > 0.06,
      usageCount: 0,
      createdBy: by, updatedBy: by,
      createdAt: todayISO(-rand(5, 300)), updatedAt: todayISO(-rand(0, 5)),
    };
    db.material_codes.push(rec);
    db.material_code_audit_logs.push({
      id: uid('MCA'), materialCodeId: rec.id, action: 'created', field: null, oldValue: null, newValue: code,
      note: `Material code ${code} generated and saved.`, userId: by, userName: admin ? admin.name : 'System', timestamp: rec.createdAt + 'T09:00:00.000Z',
    });
  });
}

/* ---------------------------------------------------------------------------
   Seed database
--------------------------------------------------------------------------- */
function seedDatabase() {
  const db = {
    users: [], customers: [], customer_contacts: [], vendors: [], vendor_contacts: [],
    rfqs: [], rfq_items: [], vendor_enquiries: [], vendor_quotes: [],
    estimations: [], quotations: [], follow_ups: [], lost_records: [],
    sales_orders: [], purchase_orders: [], execution_tasks: [], documents: [],
    invoices: [], vendor_invoices: [], payments: [], vendor_payments: [],
    activity_logs: [], notifications: [], saved_filters: [],
    // Material Code Database (SKU master) �?" relational master tables
    mc_categories: [], mc_types: [], mc_families: [], mc_grades: [],
    mc_sizes: [], mc_schedules: [], mc_standards: [], mc_attributes: [],
    mc_abbreviations: [], material_codes: [], material_code_audit_logs: [],
  };

  /* ---- Users ---- */
  const userSeed = [
    ['Aisha Khan', 'admin@steeltrade.com', 'Admin'],
    ['Rajesh Mehta', 'management@steeltrade.com', 'Management'],
    ['Sara Al Farsi', 'sales1@steeltrade.com', 'Sales'],
    ['David Fernandes', 'sales2@steeltrade.com', 'Sales'],
    ['Mohammed Iqbal', 'purchase@steeltrade.com', 'Purchase'],
    ['Lina Petrova', 'estimation@steeltrade.com', 'Estimation'],
    ['Carlos Mendes', 'execution@steeltrade.com', 'Execution'],
    ['Neha Sharma', 'accounts@steeltrade.com', 'Accounts'],
  ];
  userSeed.forEach(([name, email, role], i) => {
    db.users.push({
      id: uid('USR'), name, email, role, password: 'password123',
      active: true, phone: '+971-50-' + rand(1000000, 9999999),
      avatarColor: ['#1d4ed8','#0f766e','#b45309','#7c3aed','#be123c','#0369a1','#15803d','#a21caf'][i % 8],
      lastLogin: null, createdAt: todayISO(-rand(60, 400)),
    });
  });
  const salesUsers = db.users.filter(u => u.role === 'Sales');
  const purchaseUser = db.users.find(u => u.role === 'Purchase');
  const estimationUser = db.users.find(u => u.role === 'Estimation');
  const execUser = db.users.find(u => u.role === 'Execution');
  const acctUser = db.users.find(u => u.role === 'Accounts');

  /* ---- Customers ---- */
  const customerNames = [
    'Gulf Energy Fabrication LLC', 'Al Noor Petrochemical Industries', 'Continental Shipyards Pte Ltd',
    'Desert Oasis Water Projects', 'Atlas Refinery Services', 'Pinnacle Marine Engineering',
    'Saudi Process Plants Co.', 'Orion Power Generation', 'Nile Delta Fertilizers',
    'Kuwait Gulf Construction', 'Doha Process Solutions', 'Hindustan Pipeline Corp',
    'EuroTech Energy Systems', 'Qatar LNG Contractors', 'Red Sea EPC Group',
    'Sapphire Petrochem Trading', 'Anchor Bay Shipbuilders', 'Apex Industrial Equipment',
    'Falcon Oilfield Services', 'Meridian Desalination Co.'
  ];
  customerNames.forEach((name, i) => {
    const type = pick(CUSTOMER_TYPES);
    const lastRfq = type !== 'Not Interested' ? todayISO(-rand(2, 220)) : null;
    const lastQuote = lastRfq && Math.random() > 0.3 ? todayISO(-rand(1, 200)) : null;
    const lastOrder = lastQuote && Math.random() > 0.5 ? todayISO(-rand(1, 180)) : null;
    const cust = {
      id: uid('CUS'), code: 'C' + String(1000 + i),
      companyName: name,
      website: 'www.' + name.toLowerCase().replace(/[^a-z]+/g, '') + '.com',
      country: pick(COUNTRIES), city: pick(['Dubai','Abu Dhabi','Riyadh','Doha','Muscat','Mumbai','Singapore','Houston','London','Cairo','Lagos','Sao Paulo','Seoul','Jeddah','Kuwait City']),
      industry: pick(INDUSTRIES),
      customerType: type,
      grade: pick(CUSTOMER_GRADES),
      source: pick(CUSTOMER_SOURCES),
      productsOfInterest: pickN(PRODUCT_CATEGORIES, rand(1, 4)),
      approvalStatus: pick(APPROVAL_STATUSES),
      notes: 'Key account in ' + pick(INDUSTRIES) + ' segment. Prefers ' + pick(INCOTERMS) + ' terms.',
      assignedTo: pick(salesUsers).id,
      lastRfqDate: lastRfq, lastQuotationDate: lastQuote, lastOrderDate: lastOrder,
      totalQuotationValue: lastQuote ? rand(20000, 1200000) : 0,
      totalOrderValue: lastOrder ? rand(10000, 900000) : 0,
      createdAt: todayISO(-rand(100, 600)), createdBy: pick(salesUsers).id,
    };
    db.customers.push(cust);
    // contacts
    const numContacts = rand(1, 3);
    for (let c = 0; c < numContacts; c++) {
      db.customer_contacts.push({
        id: uid('CCT'), customerId: cust.id,
        name: pick(['Ahmed','Fatima','John','Wei','Priya','Hassan','Elena','Rafael','Yuki','Omar']) + ' ' + pick(['Al Mansoori','Rahman','Smith','Chen','Sharma','Said','Petrov','Costa','Tanaka','Hassan']),
        designation: pick(['Procurement Manager','Project Engineer','Buyer','Technical Director','Supply Chain Head','QA/QC Manager']),
        email: 'contact' + c + '@' + name.toLowerCase().replace(/[^a-z]+/g, '') + '.com',
        phone: '+' + rand(1, 99) + '-' + rand(100000000, 999999999),
        whatsapp: '+' + rand(1, 99) + '-' + rand(100000000, 999999999),
        isPrimary: c === 0,
      });
    }
  });

  /* ---- Vendors ---- */
  const vendorNames = [
    'Shanghai Steel Manufacturing Co.', 'EuroPipe Mills GmbH', 'Texas Alloy Works',
    'Mumbai Forge & Fittings Pvt Ltd', 'Busan Steel Tubes Corp', 'Milano Flange Industries',
    'Gulf Stockist Trading FZE', 'Istanbul Pipe & Profile A.S.', 'Osaka Special Metals',
    'Vizag Seamless Tubes Ltd', 'Antwerp Alloy Distributors', 'Riyadh Steel Stockyard',
    'Birmingham Fasteners Group', 'Jiangsu Nickel Alloy Co.', 'Houston Inspection Services Inc.'
  ];
  vendorNames.forEach((name, i) => {
    const v = {
      id: uid('VEN'), code: 'V' + String(2000 + i),
      vendorName: name,
      website: 'www.' + name.toLowerCase().replace(/[^a-z]+/g, '') + '.com',
      country: pick(COUNTRIES.concat(['China','South Korea','Italy','Turkey','Japan','Belgium','Germany'])),
      vendorType: pick(VENDOR_TYPES),
      productCategories: pickN(PRODUCT_CATEGORIES, rand(1, 4)),
      materialGrades: pickN(MATERIAL_GRADES, rand(1, 4)),
      approvedBrands: pickN(['Tenaris','Vallourec','Sandvik','JFE Steel','Tata Steel','ArcelorMittal','Salzgitter','Nippon Steel'], rand(1, 3)),
      paymentTerms: pick(['100% Advance','30% Advance / 70% Against Documents','LC at Sight','Net 30 Days','Net 60 Days']),
      deliveryRating: rand(2, 5), priceRating: rand(2, 5), qualityRating: rand(2, 5),
      notes: 'Reliable for ' + pick(PRODUCT_CATEGORIES).toLowerCase() + '. Typical lead time ' + rand(2, 12) + ' weeks.',
      createdAt: todayISO(-rand(100, 700)),
    };
    db.vendors.push(v);
    const numC = rand(1, 2);
    for (let c = 0; c < numC; c++) {
      db.vendor_contacts.push({
        id: uid('VCT'), vendorId: v.id,
        name: pick(['Li Wei','Hans Mueller','Robert Johnson','Aman Gupta','Kenji Sato','Marco Rossi','Mehmet Yilmaz']) + ' ',
        designation: pick(['Export Sales Manager','Regional Sales Head','Account Manager','Director Sales']),
        email: 'sales' + c + '@' + name.toLowerCase().replace(/[^a-z]+/g, '') + '.com',
        phone: '+' + rand(1, 99) + '-' + rand(100000000, 999999999),
        isPrimary: c === 0,
      });
    }
  });

  /* ---- RFQs, items, vendor enquiries/quotes, estimation, quotations, follow-ups, lost, orders... ---- */
  let rfqCounter = 1001;
  let quoCounter = 5001;
  let soCounter = 9001;
  let invCounter = 41001;

  for (let i = 0; i < 38; i++) {
    const customer = pick(db.customers.filter(c => c.customerType !== 'Not Interested'));
    const contacts = db.customer_contacts.filter(c => c.customerId === customer.id);
    const contact = contacts.length ? pick(contacts) : null;
    const receivedDate = todayISO(-rand(3, 150));
    const dueDate = todayISO(daysBetween('1970-01-01', receivedDate) - 19723 + rand(7, 25));
    const status = pick(RFQ_STATUSES);
    const salesPerson = pick(salesUsers);
    const rfq = {
      id: uid('RFQ'), rfqNumber: 'RFQ-' + (rfqCounter++),
      customerId: customer.id, contactId: contact ? contact.id : null,
      receivedDate, dueDate,
      source: pick(RFQ_SOURCES), productCategory: pick(PRODUCT_CATEGORIES),
      priority: pick(PRIORITIES), status,
      assignedSales: salesPerson.id, assignedPurchase: purchaseUser.id, assignedEstimation: estimationUser.id,
      attachments: Math.random() > 0.4 ? [{ name: 'RFQ_Specification_' + rfqCounter + '.pdf', size: rand(80, 900) + ' KB', uploadedAt: receivedDate }] : [],
      notes: 'Customer requires MTC 3.1 certification and third-party inspection (' + pick(['SGS','Bureau Veritas','TUV','Lloyds Register']) + ').',
      createdAt: receivedDate, createdBy: salesPerson.id,
    };
    db.rfqs.push(rfq);

    const numItems = rand(1, 4);
    const items = [];
    for (let n = 0; n < numItems; n++) {
      const item = {
        id: uid('RIT'), rfqId: rfq.id,
        product: pick(PRODUCT_CATEGORIES),
        size: pick(['1/2"','3/4"','1"','2"','4"','6"','8"','10"','12"','DN50','DN100','DN150']),
        schedule: pick(['SCH 40','SCH 80','SCH 160','STD','XS','XXS','10mm thk','12mm thk']),
        grade: pick(MATERIAL_GRADES),
        standard: pick(STANDARDS),
        quantity: rand(5, 500),
        unit: pick(UNITS),
        endConnection: pick(['Buttweld','Threaded','Socket Weld','Flanged','Grooved']),
        pressureClass: pick(['150#','300#','600#','900#','PN16','PN40','�?"']),
        specialRequirements: Math.random() > 0.6 ? pick(['NACE MR0175 compliance required','100% RT required','PMI testing mandatory','Hydrotest certificate needed']) : '',
        requiredDelivery: todayISO(rand(30, 120)),
      };
      items.push(item);
      db.rfq_items.push(item);
    }

    // Vendor enquiries for items beyond "Received"
    let estimation = null, quotation = null;
    if (['Sent to Purchase','Vendor Pricing Awaited','Estimation Ready','Quotation Submitted','Follow-Up','Won','Lost'].includes(status)) {
      items.forEach(item => {
        const chosenVendors = pickN(db.vendors, rand(2, 3));
        chosenVendors.forEach((vendor, vi) => {
          const sentDate = todayISO(-rand(1, 60));
          const responded = Math.random() > 0.25;
          const respondDate = responded ? todayISO(daysBetween('1970-01-01', sentDate) - 19723 + rand(1, 10)) : null;
          const enquiry = {
            id: uid('VEQ'), rfqItemId: item.id, rfqId: rfq.id, vendorId: vendor.id,
            sentDate, respondedDate: respondDate,
            status: responded ? 'Responded' : (Math.random() > 0.5 ? 'Pending' : 'No Response'),
            selected: false,
          };
          db.vendor_enquiries.push(enquiry);
          if (responded) {
            const unitPrice = rand(15, 850);
            const q = {
              id: uid('VQT'), enquiryId: enquiry.id, vendorId: vendor.id, rfqItemId: item.id,
              quotedPrice: unitPrice, currency: pick(['USD','EUR','AED']),
              leadTimeWeeks: rand(2, 16),
              freight: rand(200, 4000), packing: rand(50, 500), inspection: rand(100, 1200),
              validity: todayISO(rand(15, 60)),
              remarks: pick(['Price firm for 30 days','Subject to mill confirmation','Includes export packing','FOB origin port']),
              attached: Math.random() > 0.5,
            };
            db.vendor_quotes.push(q);
          }
        });
      });
      // mark a selected vendor for the first item with quotes
      const firstItemQuotes = db.vendor_quotes.filter(q => q.rfqItemId === items[0].id);
      if (firstItemQuotes.length) {
        const best = firstItemQuotes.reduce((a, b) => (a.quotedPrice < b.quotedPrice ? a : b));
        const enq = db.vendor_enquiries.find(e => e.id === best.enquiryId);
        if (enq) enq.selected = true;
      }
    }

    if (['Estimation Ready','Quotation Submitted','Follow-Up','Won','Lost'].includes(status)) {
      const vendorCost = rand(8000, 180000);
      const freight = rand(500, 8000), packing = rand(100, 1500), inspection = rand(200, 3000),
            documentation = rand(100, 800), bank = rand(50, 600), misc = rand(50, 1000);
      const totalCost = vendorCost + freight + packing + inspection + documentation + bank + misc;
      const marginPct = rand(8, 28);
      const sellingPrice = Math.round(totalCost * (1 + marginPct / 100));
      const grossProfit = sellingPrice - totalCost;
      estimation = {
        id: uid('EST'), rfqId: rfq.id, version: 1,
        vendorCost, freight, packing, inspection, documentation, bankCharges: bank, misc,
        currency: 'USD', conversionRate: 1,
        marginType: 'percentage', marginValue: marginPct,
        totalCost, sellingPrice, grossProfit,
        grossMarginPct: +(grossProfit / sellingPrice * 100).toFixed(2),
        approvalRequired: marginPct < 12,
        approvalStatus: marginPct < 12 ? pick(['Pending','Approved']) : 'Not Required',
        preparedBy: estimationUser.id, createdAt: todayISO(-rand(2, 50)),
      };
      db.estimations.push(estimation);
    }

    if (['Quotation Submitted','Follow-Up','Won','Lost'].includes(status)) {
      const qDate = todayISO(-rand(1, 45));
      const qStatus = status === 'Won' ? 'Won' : status === 'Lost' ? 'Lost' : pick(['Submitted','Revised','Under Negotiation']);
      quotation = {
        id: uid('QUO'), quotationNumber: 'QTN-' + (quoCounter++),
        customerId: customer.id, rfqId: rfq.id, estimationId: estimation ? estimation.id : null,
        quotationDate: qDate, validity: todayISO(daysBetween('1970-01-01', qDate) - 19723 + 30),
        currency: pick(CURRENCIES), incoterm: pick(INCOTERMS),
        paymentTerms: pick(['30% Advance / 70% Against B/L copy','100% Advance Payment','LC at Sight 90 days','Net 45 Days from Invoice']),
        deliveryTerms: rand(4, 16) + ' weeks from order confirmation & advance receipt',
        inspectionTerms: pick(['Third-party inspection by SGS/BV at supplier works','Mill TC (EN 10204 3.1) only','Client inspection on request']),
        packingTerms: 'Seaworthy export packing in wooden cases / bundles with weatherproof wrapping',
        warranty: '12 months from date of delivery against manufacturing defects',
        specialNotes: '',
        status: qStatus, version: rand(1, 1) + (Math.random() > 0.7 ? 1 : 0),
        value: estimation ? estimation.sellingPrice : rand(15000, 250000),
        createdBy: salesPerson.id, createdAt: qDate,
      };
      db.quotations.push(quotation);

      // Follow-ups
      const numF = rand(1, 3);
      for (let f = 0; f < numF; f++) {
        const dueOffset = rand(-10, 20);
        const fStatus = dueOffset < -2 ? pick(['Pending','Completed']) : pick(['Pending','Completed','Rescheduled']);
        db.follow_ups.push({
          id: uid('FUP'), customerId: customer.id, rfqId: rfq.id, quotationId: quotation.id,
          type: pick(FOLLOWUP_TYPES), dueDate: todayISO(dueOffset),
          assignedTo: salesPerson.id, mode: pick(FOLLOWUP_MODES),
          status: fStatus,
          notes: pick(['Customer reviewing internally, will revert next week.','Awaiting budget approval from their finance team.','Discussed technical clarifications on wall thickness.','Requested revised pricing with extended payment terms.','Following up after long silence �?" confirm if still interested.']),
          nextAction: pick(['Send reminder email','Call procurement manager','Schedule technical call','Share revised quotation','Close out �?" no further interest']),
          createdAt: qDate,
        });
      }

      if (qStatus === 'Lost' || (status === 'Lost')) {
        const reason = pick(LOST_REASONS);
        db.lost_records.push({
          id: uid('LST'), rfqId: rfq.id, quotationId: quotation.id, customerId: customer.id,
          salesPersonId: salesPerson.id, productCategory: rfq.productCategory,
          reason, competitorName: Math.random() > 0.4 ? pick(['Apex Steel Trading','Continental Metals FZE','Orient Pipes Co.','Stark Alloy Supply','Nordic Steel Partners']) : '',
          competitorPrice: Math.random() > 0.5 ? rand(10000, 240000) : null,
          ourPrice: quotation.value,
          remarks: pick(['Customer found cheaper local stock.','Lead time was not acceptable for project schedule.','Material certification requirements could not be met.','Customer postponed the project indefinitely.']),
          recordedAt: todayISO(-rand(1, 30)),
        });
      }

      if (qStatus === 'Won' || status === 'Won') {
        const poDate = todayISO(daysBetween('1970-01-01', qDate) - 19723 + rand(2, 20));
        const orderValue = quotation.value;
        const soStatus = pick(SO_STATUSES);
        const so = {
          id: uid('SO'), soNumber: 'SO-' + (soCounter++),
          customerId: customer.id, quotationId: quotation.id, rfqId: rfq.id,
          customerPO: 'PO-' + rand(100000, 999999), poDate,
          orderValue, currency: quotation.currency,
          deliveryDate: todayISO(daysBetween('1970-01-01', poDate) - 19723 + rand(30, 100)),
          paymentTerms: quotation.paymentTerms,
          status: soStatus,
          poAttached: true,
          createdAt: poDate, createdBy: salesPerson.id,
        };
        db.sales_orders.push(so);

        // purchase order(s)
        const vendorForOrder = pick(db.vendors);
        db.purchase_orders.push({
          id: uid('PO'), poNumber: 'VPO-' + rand(70000, 79999), salesOrderId: so.id,
          vendorId: vendorForOrder.id, poDate: todayISO(daysBetween('1970-01-01', poDate) - 19723 + rand(1, 10)),
          value: Math.round(orderValue * (rand(55, 80) / 100)), currency: 'USD',
          status: pick(['Issued','Acknowledged','In Production','Dispatched','Received']),
        });

        // execution checklist
        const execSteps = ['Vendor PO Issued','Material Readiness Confirmed','Pre-shipment Inspection','Export Packing Completed','Dispatch / Shipment Booked','Shipping Documents Prepared','Delivery Confirmation Received'];
        const completedUpto = SO_STATUSES.indexOf(soStatus);
        execSteps.forEach((step, si) => {
          db.execution_tasks.push({
            id: uid('EXT'), salesOrderId: so.id, task: step,
            status: si <= completedUpto ? 'Completed' : (si === completedUpto + 1 ? 'In Progress' : 'Pending'),
            dueDate: todayISO(rand(-10, 40)),
            assignedTo: execUser.id,
            completedAt: si <= completedUpto ? todayISO(-rand(1, 30)) : null,
          });
        });
        // documents
        if (completedUpto >= 2) {
          pickN(EXEC_DOC_TYPES, rand(2, EXEC_DOC_TYPES.length)).forEach(dt => {
            db.documents.push({ id: uid('DOC'), salesOrderId: so.id, type: dt, name: dt.replace(/[^A-Za-z]/g, '_') + '_' + so.soNumber + '.pdf', uploadedAt: todayISO(-rand(1, 25)), uploadedBy: execUser.id });
          });
        }

        // Customer invoice / payment
        if (Math.random() > 0.25) {
          const invDate = todayISO(daysBetween('1970-01-01', poDate) - 19723 + rand(20, 70));
          const invValue = orderValue;
          const received = Math.random() > 0.4 ? Math.round(invValue * (rand(0, 100) / 100)) : 0;
          const dueDateInv = todayISO(daysBetween('1970-01-01', invDate) - 19723 + 30);
          const overdue = new Date(dueDateInv) < new Date() && received < invValue;
          const pStatus = received === 0 ? (overdue ? 'Overdue' : 'Pending') : received >= invValue ? 'Received' : (overdue ? 'Overdue' : 'Part Received');
          db.invoices.push({
            id: uid('INV'), invoiceNumber: 'INV-' + (invCounter++), salesOrderId: so.id, customerId: customer.id,
            invoiceDate: invDate, invoiceValue: invValue, dueDate: dueDateInv,
            amountReceived: received, balance: invValue - received, status: pStatus, currency: quotation.currency,
          });
          if (received > 0) {
            db.payments.push({ id: uid('PMT'), invoiceId: 'INV-' + (invCounter - 1), amount: received, date: todayISO(-rand(1, 20)), mode: pick(['Bank Transfer','LC Negotiation','Cheque']), recordedBy: acctUser.id });
          }
        }
        // vendor invoice / payment
        if (Math.random() > 0.3) {
          const vpo = db.purchase_orders[db.purchase_orders.length - 1];
          const vInvDate = todayISO(-rand(5, 60));
          const vInvValue = vpo.value;
          const paid = Math.random() > 0.4 ? Math.round(vInvValue * (rand(0, 100) / 100)) : 0;
          const vDue = todayISO(daysBetween('1970-01-01', vInvDate) - 19723 + 30);
          const vOverdue = new Date(vDue) < new Date() && paid < vInvValue;
          const vStatus = paid === 0 ? (vOverdue ? 'Overdue' : 'Pending') : paid >= vInvValue ? 'Paid' : (vOverdue ? 'Overdue' : 'Part Paid');
          db.vendor_invoices.push({
            id: uid('VINV'), invoiceNumber: 'VI-' + rand(80000, 89999), vendorId: vendorForOrder.id, purchaseOrderId: vpo.id,
            invoiceDate: vInvDate, amountPayable: vInvValue, dueDate: vDue, paidAmount: paid, balance: vInvValue - paid,
            status: vStatus, currency: 'USD',
          });
        }
      }
    }
  }

  /* ---- Material Code Database (SKU master) ---- */
  seedMaterialCodeMasters(db);

  /* ---- Notifications (sample for first sales user) ---- */
  if (salesUsers[0]) {
    notify_seed(db, salesUsers[0].id, 'New RFQ assigned', 'RFQ-' + (rfqCounter - 3) + ' has been assigned to you', '#/rfqs');
    notify_seed(db, salesUsers[0].id, 'Follow-up due today', 'You have a follow-up due today for an active quotation', '#/followups');
  }
  notify_seed(db, db.users[1].id, 'Estimation pending approval', 'An estimation with margin below threshold needs your approval', '#/estimation');
  notify_seed(db, acctUser.id, 'Invoice overdue', 'A customer invoice has crossed its due date', '#/payments');

  return db;
}
function notify_seed(db, userId, title, message, link) {
  db.notifications.push({ id: uid('NTF'), userId, title, message, link, type: 'info', read: false, timestamp: new Date(Date.now() - rand(1, 48) * 3600000).toISOString() });
}
