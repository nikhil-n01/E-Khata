/* E-Khata - login and register pages */
(function () {
  if (API.auth.current()) { location.replace('dashboard.html'); return; }
  const err = $('#err');
  const show = m => { err.textContent = m; err.classList.remove('hidden'); };

  const login = $('#login-form');
  if (login) {
    $('#toggle').onclick = e => {
      const p = $('#password'); const hidden = p.type === 'password';
      p.type = hidden ? 'text' : 'password'; e.target.textContent = hidden ? 'Hide' : 'Show';
    };
    login.addEventListener('submit', async e => {
      e.preventDefault(); err.classList.add('hidden'); $('#submit').disabled = true;
      try { await API.auth.login($('#username').value, $('#password').value); location.href = 'dashboard.html'; }
      catch (ex) { show(ex.message); $('#submit').disabled = false; }
    });
  }

  const reg = $('#register-form');
  if (reg) {
    reg.addEventListener('submit', async e => {
      e.preventDefault(); err.classList.add('hidden');
      const d = Object.fromEntries(new FormData(reg).entries());
      if (d.password !== d.confirm) { show('The two passwords do not match.'); return; }
      $('#submit').disabled = true;
      try {
        await API.auth.register(d); await API.auth.login(d.username, d.password); location.href = 'dashboard.html';
      } catch (ex) { show(ex.message); $('#submit').disabled = false; }
    });
  }
})();
