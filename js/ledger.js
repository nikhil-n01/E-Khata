/* E-Khata - single customer khata (ledger page) */
window.pageInit = async function (user) {
  const id = new URLSearchParams(location.search).get('id');
  const root = $('#ledger');
  let c;
  try { c = await API.customers.get(id); } catch (e) { location.replace('customers.html'); return; }
  let rows = [];

  async function load() {
    c = await API.customers.get(id);
    const list = (await API.transactions.list({ customer_id: id })).reverse(); // oldest first
    let bal = 0;
    rows = list.map(t => { bal += t.type === 'CREDIT' ? t.amount : -t.amount; return { ...t, running: bal }; });
    render();
  }

  function render() {
    const credit = rows.filter(t => t.type === 'CREDIT').reduce((s, t) => s + t.amount, 0);
    const paid = rows.filter(t => t.type === 'PAYMENT').reduce((s, t) => s + t.amount, 0);
    const statusText = c.balance > 0 ? 'Customer owes you' : c.balance < 0 ? 'Paid in advance' : 'All settled';
    root.innerHTML = `
      <div class="print-only"><h2>${esc(user.shop_name)}</h2><div>Statement for ${esc(c.name)} &middot; printed ${fmtDate(todayISO())}</div></div>
      <section class="panel">
        <div class="ledger-head">
          <div><h2>${esc(c.name)}</h2>
            <div class="muted">${esc(c.phone || 'No phone')}${c.address ? ' &middot; ' + esc(c.address) : ''}</div>
            <div class="actions no-print" style="margin-top:14px">
              <button class="btn btn-credit" id="l-credit">Add credit</button><button class="btn btn-pay" id="l-pay">Add payment</button>
              <button class="btn btn-ghost" id="l-edit">Edit</button><button class="btn btn-ghost" id="l-print">Print statement</button><button class="btn btn-ghost" id="l-csv">Export CSV</button>
              ${c.balance > 0 && c.phone ? `<a class="btn btn-ghost" href="${smsLink()}">Send reminder</a>` : ''}</div></div>
          <div class="ledger-bal"><div class="k">${statusText}</div><div class="v ${balanceClass(c.balance)}">${money(Math.abs(c.balance))}</div></div>
        </div>
      </section>
      <section class="panel">
        <div class="panel-head"><h2>Khata entries</h2><span class="muted">${rows.length} entr${rows.length === 1 ? 'y' : 'ies'}</span></div>
        <div class="table-wrap">${rows.length ? `<table class="ledger"><thead><tr><th>Date</th><th>Details</th><th class="right money-first">Credit (Udharo)</th><th class="right">Payment</th><th class="right">Balance</th><th class="no-print"></th></tr></thead><tbody>
          ${rows.map(t => `<tr><td>${fmtDate(t.txn_date)}</td><td>${esc(t.note || (t.type === 'CREDIT' ? 'Credit given' : 'Payment received'))}</td>
            <td class="right num money-first cr">${t.type === 'CREDIT' ? money(t.amount) : ''}</td>
            <td class="right num pm">${t.type === 'PAYMENT' ? money(t.amount) : ''}</td>
            <td class="right num ${balanceClass(t.running)}">${money(t.running)}</td>
            <td class="right no-print"><button class="btn btn-sm btn-ghost" data-del="${t.transaction_id}" aria-label="Delete this entry">Delete</button></td></tr>`).join('')}
          </tbody><tfoot><tr><td colspan="2">Total</td><td class="right num money-first cr">${money(credit)}</td><td class="right num pm">${money(paid)}</td><td class="right num ${balanceClass(c.balance)}">${money(c.balance)}</td><td class="no-print"></td></tr></tfoot></table>`
          : '<div class="empty"><h3>No entries yet</h3><p>Record the first credit or payment for this customer.</p></div>'}</div>
      </section>`;
    $('#l-credit').onclick = () => txnForm({ customer_id: c.customer_id, type: 'CREDIT' }, load);
    $('#l-pay').onclick = () => txnForm({ customer_id: c.customer_id, type: 'PAYMENT' }, load);
    $('#l-edit').onclick = () => customerForm(c, load);
    $('#l-print').onclick = () => window.print();
    $('#l-csv').onclick = () => downloadCSV(`khata-${c.name.replace(/\s+/g, '-').toLowerCase()}.csv`,
      [['Date', 'Details', 'Credit', 'Payment', 'Balance'], ...rows.map(t => [t.txn_date, t.note, t.type === 'CREDIT' ? t.amount : '', t.type === 'PAYMENT' ? t.amount : '', t.running])]);
  }

  function smsLink() {
    const msg = `Namaste ${c.name}, your pending balance at ${user.shop_name} is ${money(c.balance)}. Please pay when you can. Thank you.`;
    return 'sms:' + encodeURIComponent(c.phone) + '?body=' + encodeURIComponent(msg);
  }

  root.addEventListener('click', async e => {
    const b = e.target.closest('[data-del]'); if (!b) return;
    if (await confirmBox('Delete this entry? The balance will be recalculated.')) { await API.transactions.remove(b.dataset.del); toast('Entry deleted'); load(); }
  });
  load();
};
