/* E-Khata - data layer
   -------------------------------------------------------------
   Every function here is async and returns plain objects, exactly
   like a fetch() call to a PHP endpoint would. For now the data is
   kept in the browser (localStorage) so the front end works on its own.
   When the PHP backend is ready, replace the body of each function
   with a fetch() to the matching endpoint (see README.md) - the pages
   (dashboard.js, customers.js ...) do not need to change.
   Field names match the ER diagram.
*/
(function () {
  'use strict';
  const DB_KEY = 'ekhata_db_v1';
  const SESSION_KEY = 'ekhata_session';

  const fresh = () => ({ users: [], customers: [], transactions: [], seq: { user: 1, customer: 1, txn: 1 } });
  const read = () => { try { return JSON.parse(localStorage.getItem(DB_KEY)) || fresh(); } catch (e) { return fresh(); } };
  const write = (db) => localStorage.setItem(DB_KEY, JSON.stringify(db));
  const nowISO = () => new Date().toISOString();
  const need = (v, msg) => { if (!String(v == null ? '' : v).trim()) throw new Error(msg); };

  async function hash(text) {
    if (window.crypto && crypto.subtle) {
      const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
      return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
    }
    let h = 5381; for (const ch of text) h = ((h << 5) + h + ch.charCodeAt(0)) >>> 0;
    return 'x' + h.toString(16);
  }

  function currentUser() { try { return JSON.parse(sessionStorage.getItem(SESSION_KEY)); } catch (e) { return null; } }
  function uid() { const u = currentUser(); if (!u) throw new Error('Please log in again.'); return u.user_id; }
  function balanceOf(db, customerId) {
    return db.transactions.filter(t => t.customer_id === customerId)
      .reduce((s, t) => s + (t.type === 'CREDIT' ? t.amount : -t.amount), 0);
  }
  function owned(db, customerId) {
    const c = db.customers.find(x => x.customer_id === Number(customerId) && x.user_id === uid());
    if (!c) throw new Error('Customer not found.');
    return c;
  }

  /* ---------------- Auth  (PHP: auth/register.php, auth/login.php, auth/logout.php) ---------------- */
  const auth = {
    async register(d) {
      need(d.shop_name, 'Enter your shop name.'); need(d.owner_name, 'Enter the owner name.');
      need(d.username, 'Choose a username.');
      if (!/^[a-zA-Z0-9_.]{3,20}$/.test(d.username.trim())) throw new Error('Username must be 3-20 letters, numbers, dots or underscores.');
      if (String(d.password || '').length < 6) throw new Error('Password must be at least 6 characters.');
      if (d.email && !/^\S+@\S+\.\S+$/.test(d.email.trim())) throw new Error('Enter a valid email address.');
      const db = read(); const username = d.username.trim().toLowerCase();
      if (db.users.some(u => u.username === username)) throw new Error('That username is taken. Try another.');
      db.users.push({
        user_id: db.seq.user++, shop_name: d.shop_name.trim(), owner_name: d.owner_name.trim(),
        username, email: (d.email || '').trim(), password_hash: await hash(d.password), created_at: nowISO()
      });
      write(db); return true;
    },
    async login(username, password) {
      const db = read(); const u = db.users.find(x => x.username === String(username).trim().toLowerCase());
      if (!u || u.password_hash !== await hash(password)) throw new Error('Wrong username or password.');
      sessionStorage.setItem(SESSION_KEY, JSON.stringify({ user_id: u.user_id, shop_name: u.shop_name, owner_name: u.owner_name }));
      return u;
    },
    logout() { sessionStorage.removeItem(SESSION_KEY); },
    current: currentUser
  };

  /* ---------------- Customers  (PHP: customers/list.php, create.php, update.php, delete.php) ---------------- */
  function cleanCustomer(d) {
    need(d.name, 'Enter the customer name.');
    const phone = String(d.phone || '').trim();
    if (phone && !/^[0-9+\-\s]{7,15}$/.test(phone)) throw new Error('Phone number looks wrong. Use 7-15 digits.');
    return { name: d.name.trim(), phone, address: String(d.address || '').trim() };
  }
  const customers = {
    async list() {
      const db = read(), id = uid();
      return db.customers.filter(c => c.user_id === id).map(c => ({ ...c, balance: balanceOf(db, c.customer_id) }));
    },
    async get(customerId) {
      const db = read(); const c = owned(db, customerId);
      return { ...c, balance: balanceOf(db, c.customer_id) };
    },
    async create(d) {
      const v = cleanCustomer(d), db = read();
      const c = { customer_id: db.seq.customer++, user_id: uid(), ...v, created_at: nowISO() };
      db.customers.push(c); write(db); return c;
    },
    async update(customerId, d) {
      const v = cleanCustomer(d), db = read(); const c = owned(db, customerId);
      Object.assign(c, v); write(db); return c;
    },
    async remove(customerId) {
      const db = read(); owned(db, customerId);
      db.customers = db.customers.filter(c => c.customer_id !== Number(customerId));
      db.transactions = db.transactions.filter(t => t.customer_id !== Number(customerId));
      write(db); return true;
    }
  };

  /* ---------------- Transactions  (PHP: transactions/list.php, create.php, delete.php) ---------------- */
  const transactions = {
    /* filter: { customer_id, type, from, to, q }  -> newest first */
    async list(f = {}) {
      const db = read(), id = uid();
      const mine = new Map(db.customers.filter(c => c.user_id === id).map(c => [c.customer_id, c]));
      return db.transactions
        .filter(t => mine.has(t.customer_id))
        .filter(t => !f.customer_id || t.customer_id === Number(f.customer_id))
        .filter(t => !f.type || t.type === f.type)
        .filter(t => !f.from || t.txn_date >= f.from)
        .filter(t => !f.to || t.txn_date <= f.to)
        .filter(t => !f.q || (t.note || '').toLowerCase().includes(f.q.toLowerCase()))
        .map(t => ({ ...t, customer_name: mine.get(t.customer_id).name }))
        .sort((a, b) => b.txn_date.localeCompare(a.txn_date) || b.transaction_id - a.transaction_id);
    },
    async create(d) {
      const db = read(); const c = owned(db, d.customer_id);
      if (d.type !== 'CREDIT' && d.type !== 'PAYMENT') throw new Error('Choose credit or payment.');
      const amount = Math.round(Number(d.amount) * 100) / 100;
      if (!(amount > 0)) throw new Error('Amount must be more than zero.');
      if (amount > 10000000) throw new Error('Amount is too large.');
      if (!/^\d{4}-\d{2}-\d{2}$/.test(d.txn_date || '')) throw new Error('Pick a valid date.');
      const t = { transaction_id: db.seq.txn++, customer_id: c.customer_id, type: d.type, amount,
        txn_date: d.txn_date, note: String(d.note || '').trim().slice(0, 200), created_at: nowISO() };
      db.transactions.push(t); write(db); return t;
    },
    async remove(transactionId) {
      const db = read(), id = uid();
      const t = db.transactions.find(x => x.transaction_id === Number(transactionId));
      if (!t) throw new Error('Entry not found.');
      owned(db, t.customer_id);
      db.transactions = db.transactions.filter(x => x !== t); write(db); return true;
    }
  };

  /* ---------------- Sample data for demos ---------------- */
  async function seedDemo() {
    const db = read(), u = uid();
    let seed = 42; const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
    const pad = n => String(n).padStart(2, '0');
    const iso = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
    const people = [
      ['Ram Bahadur Thapa', '9842012345', 'Itahari-4'], ['Sita Devi Karki', '9852098765', 'Itahari-6'],
      ['Hari Prasad Adhikari', '9814456789', 'Tarahara'], ['Gita Rai', '9807123456', 'Itahari-2'],
      ['Bikash Limbu', '9842234567', 'Duhabi'], ['Sunita Shrestha', '9852345678', 'Itahari-8'],
      ['Kamal Magar', '9819876543', 'Inaruwa'], ['Anita Gurung', '9804567890', 'Itahari-5'],
      ['Dipak Chaudhary', '9842567891', 'Itahari-10'], ['Mina Tamang', '9862678912', 'Itahari-3']
    ];
    const creditNotes = ['Rice and dal', 'Monthly groceries', 'Cooking oil and sugar', 'School stationery', 'Snacks and drinks', 'Vegetables', ''];
    const payNotes = ['Cash received', 'Part payment', 'Paid in cash', ''];
    people.forEach(p => {
      const c = { customer_id: db.seq.customer++, user_id: u, name: p[0], phone: p[1], address: p[2], created_at: nowISO() };
      db.customers.push(c);
      const n = 4 + Math.floor(rnd() * 4);
      const agos = Array.from({ length: n }, () => Math.floor(rnd() * 170) + 1).sort((a, b) => b - a);
      let bal = 0;
      agos.forEach(ago => {
        const d = new Date(); d.setDate(d.getDate() - ago);
        let type, amt;
        if (bal < 200 || rnd() < 0.6) { type = 'CREDIT'; amt = Math.round((200 + rnd() * 3200) / 50) * 50; bal += amt; }
        else { type = 'PAYMENT'; amt = Math.min(bal, Math.max(50, Math.round(bal * (0.3 + rnd() * 0.6) / 50) * 50)); bal -= amt; }
        const notes = type === 'CREDIT' ? creditNotes : payNotes;
        db.transactions.push({ transaction_id: db.seq.txn++, customer_id: c.customer_id, type, amount: amt,
          txn_date: iso(d), note: notes[Math.floor(rnd() * notes.length)], created_at: nowISO() });
      });
    });
    write(db); return true;
  }

  window.API = { auth, customers, transactions, seedDemo };
})();
