/* E-Khata - transactions page */
window.pageInit = async function (user) {
  const list = $('#list');
  let rows = [];

  const customers = (await API.customers.list()).sort((a, b) => a.name.localeCompare(b.name));
  $('#fc').innerHTML = '<option value="">All customers</option>' + customers.map(c => `<option value="${c.customer_id}">${esc(c.name)}</option>`).join('');
  const pre = new URLSearchParams(location.search).get('customer'); if (pre) $('#fc').value = pre;

  const filters = () => ({ customer_id: $('#fc').value, type: $('#ft').value, from: $('#ff').value, to: $('#fto').value, q: $('#fq').value.trim() });

  async function load() {
    rows = await API.transactions.list(filters());
    if (!rows.length) {
      list.innerHTML = '<div class="empty"><h3>No entries found</h3><p>Change the filters, or add a credit or payment.</p></div>'; return;
    }
    const credit = rows.filter(t => t.type === 'CREDIT').reduce((s, t) => s + t.amount, 0);
    const paid = rows.filter(t => t.type === 'PAYMENT').reduce((s, t) => s + t.amount, 0);
    list.innerHTML = `<table class="ledger"><thead><tr><th>Date</th><th>Customer</th><th>Details</th><th class="right money-first">Credit (Udharo)</th><th class="right">Payment</th><th></th></tr></thead><tbody>
      ${rows.map(t => `<tr><td>${fmtDate(t.txn_date)}</td>
        <td><a class="cname" href="ledger.html?id=${t.customer_id}">${esc(t.customer_name)}</a></td>
        <td>${esc(t.note || '-')}</td>
        <td class="right num money-first cr">${t.type === 'CREDIT' ? money(t.amount) : ''}</td>
        <td class="right num pm">${t.type === 'PAYMENT' ? money(t.amount) : ''}</td>
        <td class="right"><button class="btn btn-sm btn-ghost" data-del="${t.transaction_id}" aria-label="Delete this entry">Delete</button></td></tr>`).join('')}
      </tbody><tfoot><tr><td colspan="3">${rows.length} entr${rows.length === 1 ? 'y' : 'ies'} &middot; Net ${money(credit - paid)}</td>
        <td class="right num money-first cr">${money(credit)}</td><td class="right num pm">${money(paid)}</td><td></td></tr></tfoot></table>`;
  }

  list.addEventListener('click', async e => {
    const b = e.target.closest('[data-del]'); if (!b) return;
    if (await confirmBox('Delete this entry? The customer\'s balance will be recalculated.')) { await API.transactions.remove(b.dataset.del); toast('Entry deleted'); load(); }
  });
  ['fc', 'ft', 'ff', 'fto', 'fq'].forEach(id => $('#' + id).addEventListener('input', load));
  $('#clear').onclick = () => { ['fc', 'ft', 'ff', 'fto', 'fq'].forEach(id => $('#' + id).value = ''); load(); };
  $('#add-credit').onclick = () => txnForm({ type: 'CREDIT', customer_id: $('#fc').value }, load);
  $('#add-pay').onclick = () => txnForm({ type: 'PAYMENT', customer_id: $('#fc').value }, load);
  $('#csv').onclick = () => downloadCSV('transactions.csv',
    [['Date', 'Customer', 'Type', 'Amount', 'Note'], ...rows.map(t => [t.txn_date, t.customer_name, t.type, t.amount, t.note])]);
  load();
};
