/* E-Khata - dashboard page */
window.pageInit = async function (user) {
  const root = $('#dash');
  const [customers, txns] = await Promise.all([API.customers.list(), API.transactions.list()]);

  if (!customers.length) {
    root.innerHTML = `<section class="panel"><div class="empty">
      <h3>Your khata is empty</h3>
      <p>Add your first customer to start recording udharo, or load sample data to see how it works.</p>
      <div class="actions"><button class="btn" id="first">Add customer</button><button class="btn btn-ghost" id="demo">Load sample data</button></div></div></section>`;
    $('#first').onclick = () => customerForm(null, () => location.reload());
    $('#demo').onclick = async () => { await API.seedDemo(); location.reload(); };
    return;
  }

  const owing = customers.filter(c => c.balance > 0).sort((a, b) => b.balance - a.balance);
  const receivable = owing.reduce((s, c) => s + c.balance, 0);
  const thisMonth = monthKey(todayISO());
  const sum = (type, filter) => txns.filter(t => t.type === type && filter(t)).reduce((s, t) => s + t.amount, 0);
  const creditMonth = sum('CREDIT', t => monthKey(t.txn_date) === thisMonth);
  const payMonth = sum('PAYMENT', t => monthKey(t.txn_date) === thisMonth);

  // last 6 months for the chart
  const months = [];
  const d = new Date(); d.setDate(1);
  for (let i = 5; i >= 0; i--) { const x = new Date(d.getFullYear(), d.getMonth() - i, 1); months.push(x.getFullYear() + '-' + pad2(x.getMonth() + 1)); }
  const chartData = months.map(k => ({
    label: monthLabel(k),
    a: sum('CREDIT', t => monthKey(t.txn_date) === k),
    b: sum('PAYMENT', t => monthKey(t.txn_date) === k)
  }));

  root.innerHTML = `
    <section class="hero">
      <div>
        <div class="hero-label">Total to receive</div><br>
        <div class="hero-total">${money(receivable)}</div><br>
        <div class="hero-note">${owing.length ? `from ${owing.length} customer${owing.length > 1 ? 's' : ''} with a pending balance` : 'Everyone is settled. Nothing pending.'}</div>
      </div>
      <div class="actions"><button class="btn btn-credit" id="a-credit">Add credit</button><button class="btn btn-pay" id="a-pay">Add payment</button><button class="btn btn-ghost" id="a-cust">Add customer</button></div>
    </section>
    <section class="strip">
      <div><div class="k">Customers</div><div class="v">${customers.length}</div></div>
      <div><div class="k">Credit given this month</div><div class="v red">${money(creditMonth)}</div></div>
      <div><div class="k">Payments received this month</div><div class="v green">${money(payMonth)}</div></div>
    </section>
    <div class="grid-2">
      <section class="panel"><div class="panel-head"><h2>Who owes the most</h2><a href="customers.html">All customers</a></div>
        <div class="table-wrap">${owing.length ? `<table class="ledger"><thead><tr><th>Customer</th><th class="right">Balance</th></tr></thead><tbody>
          ${owing.slice(0, 5).map(c => `<tr><td><a class="cname" href="ledger.html?id=${c.customer_id}">${esc(c.name)}</a><div class="muted">${esc(c.address || '')}</div></td><td class="right num cr">${money(c.balance)}</td></tr>`).join('')}
        </tbody></table>` : '<div class="empty">No pending balances.</div>'}</div></section>
      <section class="panel"><div class="panel-head"><h2>Recent entries</h2><a href="transactions.html">All entries</a></div>
        <div class="table-wrap">${txns.length ? `<table class="ledger"><thead><tr><th>Date</th><th>Customer</th><th class="right">Amount</th></tr></thead><tbody>
          ${txns.slice(0, 6).map(t => `<tr><td>${fmtDate(t.txn_date)}</td><td>${esc(t.customer_name)}</td><td class="right num ${t.type === 'CREDIT' ? 'cr' : 'pm'}">${t.type === 'CREDIT' ? '+' : '-'} ${money(t.amount)}</td></tr>`).join('')}
        </tbody></table>` : '<div class="empty">No entries yet.</div>'}</div></section>
    </div>
    <section class="panel"><div class="panel-head"><h2>Last 6 months</h2></div><div class="panel-body chart" id="chart"></div></section>`;

  barChart($('#chart'), chartData);
  const refresh = () => location.reload();
  $('#a-credit').onclick = () => txnForm({ type: 'CREDIT' }, refresh);
  $('#a-pay').onclick = () => txnForm({ type: 'PAYMENT' }, refresh);
  $('#a-cust').onclick = () => customerForm(null, refresh);
};
