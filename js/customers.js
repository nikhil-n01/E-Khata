/* E-Khata - customers page */
window.pageInit = async function (user) {
  let all = [];
  const list = $('#list');

  async function load() { all = await API.customers.list(); render(); }

  function render() {
    const q = $('#q').value.trim().toLowerCase(), f = $('#f').value, s = $('#s').value;
    let rows = all.filter(c => !q || [c.name, c.phone, c.address].some(x => (x || '').toLowerCase().includes(q)));
    if (f === 'owe') rows = rows.filter(c => c.balance > 0);
    if (f === 'clear') rows = rows.filter(c => c.balance === 0);
    if (f === 'adv') rows = rows.filter(c => c.balance < 0);
    rows.sort((a, b) => s === 'bal' ? b.balance - a.balance : s === 'new' ? b.customer_id - a.customer_id : a.name.localeCompare(b.name));

    if (!all.length) {
      list.innerHTML = `<div class="empty"><h3>No customers yet</h3><p>Add a customer to start their khata.</p><div class="actions"><button class="btn" id="e-add">Add customer</button><button class="btn btn-ghost" id="e-demo">Load sample data</button></div></div>`;
      $('#e-add').onclick = () => customerForm(null, load);
      $('#e-demo').onclick = async () => { await API.seedDemo(); load(); };
      return;
    }
    if (!rows.length) { list.innerHTML = '<div class="empty"><h3>No match</h3><p>Try a different name or clear the filter.</p></div>'; return; }

    list.innerHTML = `<table class="ledger"><thead><tr><th>Customer</th><th>Phone</th><th>Status</th><th class="right money-first">Balance</th><th class="right"><span class="sr">Actions</span></th></tr></thead><tbody>
      ${rows.map(c => `<tr>
        <td><a class="cname" href="ledger.html?id=${c.customer_id}">${esc(c.name)}</a><div class="muted">${esc(c.address || '')}</div></td>
        <td>${esc(c.phone || '-')}</td><td>${balanceTag(c.balance)}</td>
        <td class="right num money-first ${balanceClass(c.balance)}">${money(Math.abs(c.balance))}</td>
        <td><div class="row-actions">
          <a class="btn btn-sm" href="ledger.html?id=${c.customer_id}">Open khata</a>
          ${c.balance > 0 && c.phone ? `<a class="btn btn-sm btn-ghost" href="${smsLink(c)}">Remind</a>` : ''}
          <button class="btn btn-sm btn-ghost" data-edit="${c.customer_id}">Edit</button>
          <button class="btn btn-sm btn-danger" data-del="${c.customer_id}">Delete</button></div></td></tr>`).join('')}
    </tbody></table>`;
  }

  function smsLink(c) {
    const msg = `Namaste ${c.name}, your pending balance at ${user.shop_name} is ${money(c.balance)}. Please pay when you can. Thank you.`;
    return 'sms:' + encodeURIComponent(c.phone) + '?body=' + encodeURIComponent(msg);
  }

  list.addEventListener('click', async e => {
    const edit = e.target.closest('[data-edit]'), del = e.target.closest('[data-del]');
    if (edit) { customerForm(all.find(c => c.customer_id === Number(edit.dataset.edit)), load); }
    if (del) {
      const c = all.find(x => x.customer_id === Number(del.dataset.del));
      const n = (await API.transactions.list({ customer_id: c.customer_id })).length;
      if (await confirmBox(`Delete ${c.name}${n ? ' and their ' + n + ' entr' + (n > 1 ? 'ies' : 'y') : ''}? This cannot be undone.`)) {
        await API.customers.remove(c.customer_id); toast('Customer deleted'); load();
      }
    }
  });
  ['q', 'f', 's'].forEach(id => $('#' + id).addEventListener('input', render));
  $('#add').onclick = () => customerForm(null, load);
  load();
};
