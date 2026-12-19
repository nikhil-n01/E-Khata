/* E-Khata - reports page */
window.pageInit = async function (user) {
  let current = { people: [], months: [] };

  function applyPreset() {
    const v = $('#range').value, now = new Date();
    let from = '', to = todayISO();
    if (v === 'month') from = isoDate(new Date(now.getFullYear(), now.getMonth(), 1));
    else if (v === '30' || v === '180') { const d = new Date(); d.setDate(d.getDate() - Number(v)); from = isoDate(d); }
    else if (v === 'year') from = isoDate(new Date(now.getFullYear(), 0, 1));
    else if (v === 'all') { from = ''; to = ''; }
    if (v !== 'custom') { $('#from').value = from; $('#to').value = to; }
    $('#from').disabled = $('#to').disabled = (v !== 'custom');
  }

  async function build() {
    const from = $('#from').value, to = $('#to').value;
    const [customers, txns] = await Promise.all([API.customers.list(), API.transactions.list({ from, to })]);
    const sum = (arr, type) => arr.filter(t => t.type === type).reduce((s, t) => s + t.amount, 0);
    const credit = sum(txns, 'CREDIT'), paid = sum(txns, 'PAYMENT');
    const receivable = customers.filter(c => c.balance > 0).reduce((s, c) => s + c.balance, 0);

    const byMonth = {};
    txns.forEach(t => { const k = monthKey(t.txn_date); (byMonth[k] = byMonth[k] || { a: 0, b: 0 }); t.type === 'CREDIT' ? byMonth[k].a += t.amount : byMonth[k].b += t.amount; });
    const months = Object.keys(byMonth).sort().map(k => ({ key: k, label: monthLabel(k), a: byMonth[k].a, b: byMonth[k].b }));

    const people = customers.map(c => {
      const mine = txns.filter(t => t.customer_id === c.customer_id);
      return { name: c.name, credit: sum(mine, 'CREDIT'), paid: sum(mine, 'PAYMENT'), balance: c.balance, count: mine.length };
    }).filter(p => p.count > 0 || p.balance !== 0).sort((a, b) => b.balance - a.balance);
    const debtors = customers.filter(c => c.balance > 0).sort((a, b) => b.balance - a.balance).slice(0, 10);
    current = { people, months, from, to };

    const period = from || to ? `${from ? fmtDate(from) : 'the start'} to ${to ? fmtDate(to) : 'today'}` : 'All time';
    $('#report').innerHTML = `
      <div class="print-only"><h2>${esc(user.shop_name)} - Report</h2><div>${period}</div></div>
      <section class="strip four">
        <div><div class="k">Credit given</div><div class="v red">${money(credit)}</div></div>
        <div><div class="k">Payments received</div><div class="v green">${money(paid)}</div></div>
        <div><div class="k">Net change in dues</div><div class="v">${money(credit - paid)}</div></div>
        <div><div class="k">Total to receive today</div><div class="v red">${money(receivable)}</div></div>
      </section>
      <section class="panel"><div class="panel-head"><h2>Monthly summary</h2><span class="muted">${esc(period)}</span></div>
        ${months.length ? `<div class="panel-body chart" id="rchart"></div>
        <div class="table-wrap"><table class="ledger"><thead><tr><th>Month</th><th class="right money-first">Credit given</th><th class="right">Payments received</th><th class="right">Net</th></tr></thead><tbody>
        ${months.map(m => `<tr><td>${esc(m.label)}</td><td class="right num money-first cr">${money(m.a)}</td><td class="right num pm">${money(m.b)}</td><td class="right num">${money(m.a - m.b)}</td></tr>`).join('')}
        </tbody></table></div>` : '<div class="empty">No entries in this period.</div>'}</section>
      <div class="grid-2">
        <section class="panel"><div class="panel-head"><h2>Top debtors</h2><span class="muted">Current balance</span></div>
          <div class="table-wrap">${debtors.length ? `<table class="ledger"><thead><tr><th>Customer</th><th class="right money-first">Owes</th></tr></thead><tbody>
          ${debtors.map(c => `<tr><td><a class="cname" href="ledger.html?id=${c.customer_id}">${esc(c.name)}</a></td><td class="right num money-first cr">${money(c.balance)}</td></tr>`).join('')}</tbody></table>` : '<div class="empty">Nobody owes anything.</div>'}</div></section>
        <section class="panel"><div class="panel-head"><h2>Customer activity</h2><span class="muted">In this period</span></div>
          <div class="table-wrap">${people.length ? `<table class="ledger"><thead><tr><th>Customer</th><th class="right money-first">Credit</th><th class="right">Paid</th></tr></thead><tbody>
          ${people.map(p => `<tr><td>${esc(p.name)}</td><td class="right num money-first cr">${money(p.credit)}</td><td class="right num pm">${money(p.paid)}</td></tr>`).join('')}</tbody></table>` : '<div class="empty">No activity.</div>'}</div></section>
      </div>`;
    if (months.length) barChart($('#rchart'), months);
  }

  $('#range').addEventListener('change', () => { applyPreset(); build(); });
  $('#from').addEventListener('input', build); $('#to').addEventListener('input', build);
  $('#print').onclick = () => window.print();
  $('#csv').onclick = () => downloadCSV('report.csv', [
    ['Customer', 'Credit in period', 'Paid in period', 'Current balance'],
    ...current.people.map(p => [p.name, p.credit, p.paid, p.balance])]);
  applyPreset(); build();
};
