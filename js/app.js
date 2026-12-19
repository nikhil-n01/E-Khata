/* E-Khata - shared helpers, page shell, modals, charts */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = n => 'Rs. ' + Number(n).toLocaleString('en-IN', { maximumFractionDigits: 2 });
const pad2 = n => String(n).padStart(2, '0');
const isoDate = d => d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
const todayISO = () => isoDate(new Date());
const fmtDate = s => new Date(s + 'T00:00:00').toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
const monthKey = s => s.slice(0, 7);
const monthLabel = k => new Date(k + '-01T00:00:00').toLocaleDateString('en-GB', { month: 'short', year: '2-digit' });

const ICONS = {
  grid: '<path d="M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6"/><path d="M16 4.6a3.5 3.5 0 0 1 0 6.8M18 14.4c2.2.7 3.5 2.6 3.5 5.6"/>',
  swap: '<path d="M4 8h14M14 4l4 4-4 4M20 16H6M10 12l-4 4 4 4"/>',
  chart: '<path d="M4 20V4M4 20h16"/><path d="M8 16v-5M12 16V8M16 16v-3"/>',
  out: '<path d="M10 4H5v16h5M15 8l4 4-4 4M19 12H9"/>',
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  plus: '<path d="M12 5v14M5 12h14"/>'
};
const icon = n => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[n]}</svg>`;

/* ---------- Toasts ---------- */
function toast(msg, type = 'ok') {
  let box = $('#toasts'); if (!box) { box = document.createElement('div'); box.id = 'toasts'; document.body.appendChild(box); }
  const t = document.createElement('div'); t.className = 'toast ' + type; t.setAttribute('role', 'status'); t.textContent = msg;
  box.appendChild(t); setTimeout(() => t.remove(), 3800);
}

/* ---------- Modals ---------- */
function openModal(title, bodyHTML, footHTML = '') {
  const back = document.createElement('div'); back.className = 'backdrop';
  back.innerHTML = `<div class="modal" role="dialog" aria-modal="true" aria-label="${esc(title)}">
    <div class="modal-head"><h2>${esc(title)}</h2></div>
    <div class="modal-body">${bodyHTML}</div><div class="modal-foot">${footHTML}</div></div>`;
  document.body.appendChild(back);
  const close = () => { back.remove(); document.removeEventListener('keydown', onKey); };
  const onKey = e => { if (e.key === 'Escape') close(); };
  document.addEventListener('keydown', onKey);
  back.addEventListener('mousedown', e => { if (e.target === back) close(); });
  return { el: back, close };
}

function fieldHTML(f) {
  const v = f.value == null ? '' : f.value;
  const req = f.required ? ' required' : '';
  let input;
  if (f.type === 'select') input = `<select name="${f.name}"${req}>${f.options.map(o => `<option value="${esc(o.value)}"${String(o.value) === String(v) ? ' selected' : ''}>${esc(o.label)}</option>`).join('')}</select>`;
  else if (f.type === 'textarea') input = `<textarea name="${f.name}" rows="2" maxlength="200" placeholder="${esc(f.placeholder || '')}">${esc(v)}</textarea>`;
  else input = `<input name="${f.name}" type="${f.type || 'text'}" value="${esc(v)}" placeholder="${esc(f.placeholder || '')}"${req}${f.step ? ` step="${f.step}"` : ''}${f.min != null ? ` min="${f.min}"` : ''}${f.max ? ` max="${f.max}"` : ''}${f.inputmode ? ` inputmode="${f.inputmode}"` : ''}>`;
  return `<div class="field"><label>${esc(f.label)}</label>${input}${f.hint ? `<span class="hint">${esc(f.hint)}</span>` : ''}</div>`;
}

function formModal({ title, fields, submitText = 'Save', onSubmit }) {
  const m = openModal(title, `<form id="mf" novalidate><div class="form-error hidden" id="mf-err"></div>${fields.map(fieldHTML).join('')}</form>`,
    `<button type="button" class="btn btn-ghost" id="mf-cancel">Cancel</button><button type="submit" class="btn" form="mf" id="mf-ok">${esc(submitText)}</button>`);
  const form = $('#mf', m.el), err = $('#mf-err', m.el), ok = $('#mf-ok', m.el);
  $('#mf-cancel', m.el).onclick = m.close;
  const first = form.querySelector('input,select,textarea'); if (first) first.focus();
  form.addEventListener('submit', async e => {
    e.preventDefault(); err.classList.add('hidden'); ok.disabled = true;
    try { await onSubmit(Object.fromEntries(new FormData(form).entries())); m.close(); }
    catch (ex) { err.textContent = ex.message; err.classList.remove('hidden'); ok.disabled = false; }
  });
  return m;
}

function confirmBox(message, okText = 'Delete') {
  return new Promise(res => {
    const m = openModal('Please confirm', `<p>${esc(message)}</p>`,
      `<button class="btn btn-ghost" id="c-no">Cancel</button><button class="btn btn-credit" id="c-yes">${esc(okText)}</button>`);
    $('#c-no', m.el).onclick = () => { m.close(); res(false); };
    $('#c-yes', m.el).onclick = () => { m.close(); res(true); };
    $('#c-no', m.el).focus();
  });
}

/* ---------- Shared forms ---------- */
function customerForm(existing, onDone) {
  const e = existing || {};
  formModal({
    title: existing ? 'Edit customer' : 'Add customer', submitText: existing ? 'Save changes' : 'Add customer',
    fields: [
      { name: 'name', label: 'Full name', value: e.name, required: true, placeholder: 'e.g. Ram Bahadur Thapa' },
      { name: 'phone', label: 'Phone number', type: 'tel', value: e.phone, placeholder: '98XXXXXXXX', inputmode: 'tel', hint: 'Optional. Needed to send reminders.' },
      { name: 'address', label: 'Address', value: e.address, placeholder: 'e.g. Itahari-4' }
    ],
    onSubmit: async v => {
      const c = existing ? await API.customers.update(e.customer_id, v) : await API.customers.create(v);
      toast(existing ? 'Customer updated' : 'Customer added'); if (onDone) await onDone(c);
    }
  });
}

async function txnForm({ customer_id = '', type = 'CREDIT' } = {}, onDone) {
  const list = (await API.customers.list()).sort((a, b) => a.name.localeCompare(b.name));
  if (!list.length) { toast('Add a customer first.', 'err'); return; }
  formModal({
    title: type === 'PAYMENT' ? 'Record payment received' : 'Record credit given', submitText: 'Save entry',
    fields: [
      { name: 'customer_id', label: 'Customer', type: 'select', value: customer_id, required: true,
        options: [{ value: '', label: 'Select a customer' }, ...list.map(c => ({ value: c.customer_id, label: c.name + (c.address ? ' - ' + c.address : '') }))] },
      { name: 'type', label: 'Entry type', type: 'select', value: type, options: [{ value: 'CREDIT', label: 'Credit given (Udharo)' }, { value: 'PAYMENT', label: 'Payment received' }] },
      { name: 'amount', label: 'Amount (Rs.)', type: 'number', step: '0.01', min: 0, required: true, inputmode: 'decimal', placeholder: '0' },
      { name: 'txn_date', label: 'Date', type: 'date', value: todayISO(), required: true },
      { name: 'note', label: 'Note', type: 'textarea', placeholder: 'e.g. Rice and dal (optional)' }
    ],
    onSubmit: async v => {
      if (!v.customer_id) throw new Error('Select a customer.');
      await API.transactions.create(v);
      toast(v.type === 'CREDIT' ? 'Credit recorded' : 'Payment recorded'); if (onDone) await onDone();
    }
  });
}

/* ---------- Page shell ---------- */
const NAV = [
  { key: 'dashboard', href: 'dashboard.html', label: 'Dashboard', icon: 'grid' },
  { key: 'customers', href: 'customers.html', label: 'Customers', icon: 'users' },
  { key: 'transactions', href: 'transactions.html', label: 'Transactions', icon: 'swap' },
  { key: 'reports', href: 'reports.html', label: 'Reports', icon: 'chart' }
];

function buildShell(page, user) {
  $('#sidebar').innerHTML = `
    <a class="brand" href="dashboard.html"><span class="brand-mark"></span><span><span class="brand-name">E-Khata</span><br><span class="brand-sub">Digital udharo ledger</span></span></a>
    <nav class="nav" aria-label="Main">${NAV.map(n => `<a href="${n.href}" class="${n.key === page ? 'active' : ''}"${n.key === page ? ' aria-current="page"' : ''}>${icon(n.icon)}${n.label}</a>`).join('')}</nav>
    <div class="sidebar-foot"><div class="shop">${esc(user.shop_name)}</div><div class="owner">${esc(user.owner_name)}</div>
      <button class="logout" id="logout">${icon('out')} Log out</button></div>`;
  $('#topbar').innerHTML = `<button class="menu-btn" id="menu" aria-label="Open menu">${icon('menu')}</button>
    <h1>${esc(document.body.dataset.title || '')}</h1>
    <span class="date">${new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</span>`;
  $('#logout').onclick = () => { API.auth.logout(); location.href = 'index.html'; };
  $('#menu').onclick = () => $('#sidebar').classList.toggle('open');
  document.addEventListener('click', e => { if (!e.target.closest('#sidebar') && !e.target.closest('#menu')) $('#sidebar').classList.remove('open'); });
}

document.addEventListener('DOMContentLoaded', async () => {
  const page = document.body.dataset.page; if (!page) return;
  const user = API.auth.current();
  if (!user) { location.replace('index.html'); return; }
  buildShell(page, user);
  if (typeof window.pageInit === 'function') {
    try { await window.pageInit(user); } catch (e) { toast(e.message, 'err'); console.error(e); }
  }
});

/* ---------- Helpers ---------- */
function balanceTag(b) {
  if (b > 0) return '<span class="tag tag-owe">Owes</span>';
  if (b < 0) return '<span class="tag tag-adv">Advance</span>';
  return '<span class="tag tag-clear">Settled</span>';
}
function balanceClass(b) { return b > 0 ? 'cr' : b < 0 ? '' : 'pm'; }

function downloadCSV(filename, rows) {
  const csv = rows.map(r => r.map(c => '"' + String(c == null ? '' : c).replace(/"/g, '""') + '"').join(',')).join('\r\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' }));
  a.download = filename; document.body.appendChild(a); a.click(); a.remove();
}

/* Grouped bar chart (SVG, no library). data: [{label, a, b}] */
function barChart(el, data, names = ['Credit given', 'Payments received']) {
  const W = 720, H = 260, L = 56, R = 12, T = 14, B = 34;
  const max = Math.max(1, ...data.map(d => Math.max(d.a, d.b)));
  const step = Math.pow(10, Math.floor(Math.log10(max))); let top = Math.ceil(max / step) * step;
  if (top / step < 2) top = step * 2;
  const iw = W - L - R, ih = H - T - B, gw = iw / data.length, bw = Math.min(34, gw / 3);
  const y = v => T + ih - (v / top) * ih;
  let s = `<div class="legend"><span><i style="background:#c8352b"></i>${names[0]}</span><span><i style="background:#1f7a4d"></i>${names[1]}</span></div>
  <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Monthly ${names[0]} and ${names[1]}">`;
  for (let i = 0; i <= 4; i++) {
    const v = top / 4 * i, yy = y(v);
    s += `<line x1="${L}" x2="${W - R}" y1="${yy}" y2="${yy}" stroke="#d3dfe7"/><text x="${L - 8}" y="${yy + 4}" text-anchor="end" font-size="11" fill="#5f7185">${v >= 1000 ? Math.round(v / 1000) + 'k' : Math.round(v)}</text>`;
  }
  data.forEach((d, i) => {
    const cx = L + gw * i + gw / 2;
    s += `<rect x="${cx - bw - 2}" y="${y(d.a)}" width="${bw}" height="${T + ih - y(d.a)}" fill="#c8352b"><title>${esc(d.label)}: ${names[0]} ${money(d.a)}</title></rect>
          <rect x="${cx + 2}" y="${y(d.b)}" width="${bw}" height="${T + ih - y(d.b)}" fill="#1f7a4d"><title>${esc(d.label)}: ${names[1]} ${money(d.b)}</title></rect>
          <text x="${cx}" y="${H - 12}" text-anchor="middle" font-size="12" fill="#12263f">${esc(d.label)}</text>`;
  });
  el.innerHTML = s + '</svg>';
}
