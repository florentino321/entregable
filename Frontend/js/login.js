/* ── login.js ── */
(function () {
  // Si ya hay sesión activa, redirigir
  if (Api.isLoggedIn()) {
    window.location.href = 'index.html';
    return;
  }

  const form = document.getElementById('formLogin');
  const alert = document.getElementById('loginAlert');
  const btnText = document.getElementById('btnLoginText');
  const btnSpinner = document.getElementById('btnLoginSpinner');
  const btnLogin = document.getElementById('btnLogin');
  const togglePass = document.getElementById('btnTogglePass');
  const passwordInput = document.getElementById('password');

  // Mostrar/ocultar contraseña
  togglePass.addEventListener('click', () => {
    const isPass = passwordInput.type === 'password';
    passwordInput.type = isPass ? 'text' : 'password';
    togglePass.textContent = isPass ? '🙈' : '👁';
  });

  function showAlert(msg, type = 'danger') {
    alert.className = `alert alert-${type}`;
    alert.textContent = msg;
    alert.classList.remove('hidden');
  }

  function setLoading(loading) {
    btnLogin.disabled = loading;
    btnText.classList.toggle('hidden', loading);
    btnSpinner.classList.toggle('hidden', !loading);
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    alert.classList.add('hidden');

    const nombre_usuario = document.getElementById('nombre_usuario').value.trim();
    const password = document.getElementById('password').value;

    if (!nombre_usuario || !password) {
      showAlert('Por favor ingresa usuario y contraseña.');
      return;
    }

    setLoading(true);
    const res = await Api.post('/auth/login', { nombre_usuario, password });
    setLoading(false);

    if (res.success) {
      Api.saveSession(res.token, res.usuario);
      showAlert(`¡Bienvenido, ${res.usuario.nombre_completo}! Redirigiendo...`, 'success');
      setTimeout(() => { window.location.href = 'index.html'; }, 900);
    } else {
      showAlert(res.message || 'Credenciales incorrectas.');
    }
  });
})();
