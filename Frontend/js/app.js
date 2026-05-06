/* ── app.js — Layout principal: autenticación, sidebar, navegación ── */
(function () {
  if (!Api.isLoggedIn()) {
    window.location.href = 'login.html';
    return;
  }

  const usuario = Api.getUser();
  const rol = usuario.nombre_rol;

  /* ─── Render sidebar ─── */
  function renderSidebar() {
    const initials = usuario.nombre_completo.split(' ').map(w => w[0]).join('').substring(0, 2).toUpperCase();
    document.getElementById('sidebarUserName').textContent = usuario.nombre_completo;
    document.getElementById('sidebarUserRole').textContent = rol;
    document.getElementById('sidebarAvatar').textContent = initials;

    const navContainer = document.getElementById('sidebarNav');
    const items = getNavItems();
    navContainer.innerHTML = items.map(item => {
      if (item.type === 'section') return `<p class="nav-section-title">${item.label}</p>`;
      return `
        <div class="nav-item" data-page="${item.page}" id="nav-${item.page}">
          <span class="nav-icon">${item.icon}</span>
          <span>${item.label}</span>
          ${item.badge ? `<span class="nav-badge" id="badge-${item.page}">!</span>` : ''}
        </div>`;
    }).join('');

    navContainer.querySelectorAll('.nav-item[data-page]').forEach(el => {
      el.addEventListener('click', () => navigateTo(el.dataset.page));
    });
  }

  function getNavItems() {
    const all = [
      { type: 'section', label: 'Principal' },
      { icon: '📊', label: 'Dashboard', page: 'dashboard' },
    ];
    if (rol === 'Cajero' || rol === 'Administrador') {
      all.push({ icon: '🛒', label: 'Punto de Venta', page: 'pos' });
    }
    all.push({ type: 'section', label: 'Inventario' });
    all.push({ icon: '💊', label: 'Productos', page: 'productos' });
    if (rol === 'Administrador' || rol === 'Solo Lectura') {
      all.push({ icon: '⚠️', label: 'Alertas de Stock', page: 'alertas', badge: true });
    }
    if (rol === 'Administrador' || rol === 'Solo Lectura') {
      all.push({ type: 'section', label: 'Ventas' });
      all.push({ icon: '🧾', label: 'Historial Ventas', page: 'ventas' });
    }
    if (rol === 'Administrador') {
      all.push({ type: 'section', label: 'Administración' });
      all.push({ icon: '👥', label: 'Usuarios', page: 'usuarios' });
    }
    return all;
  }

  /* ─── Navegación ─── */
  window.navigateTo = function (page) {
    document.querySelectorAll('.nav-item').forEach(el => el.classList.remove('active'));
    const navEl = document.getElementById(`nav-${page}`);
    if (navEl) navEl.classList.add('active');

    const title = {
      dashboard: 'Dashboard',
      pos: 'Punto de Venta',
      productos: 'Gestión de Productos',
      alertas: 'Alertas de Stock',
      ventas: 'Historial de Ventas',
      usuarios: 'Gestión de Usuarios',
    };
    document.getElementById('topbarTitle').textContent = title[page] || '';

    const content = document.getElementById('pageContent');
    content.innerHTML = '<div style="padding:40px;text-align:center;color:#94a3b8;">Cargando...</div>';

    const loaders = {
      dashboard: () => typeof loadDashboard === 'function' && loadDashboard(),
      pos: () => typeof loadPOS === 'function' && loadPOS(),
      productos: () => typeof loadProductos === 'function' && loadProductos(),
      alertas: () => typeof loadAlertas === 'function' && loadAlertas(),
      ventas: () => typeof loadVentas === 'function' && loadVentas(),
      usuarios: () => typeof loadUsuarios === 'function' && loadUsuarios(),
    };

    if (loaders[page]) loaders[page]();
    else content.innerHTML = '<div class="page-content"><p class="text-muted">Módulo no disponible.</p></div>';
  };

  /* ─── Logout ─── */
  document.getElementById('btnLogout').addEventListener('click', () => {
    if (confirm('¿Deseas cerrar sesión?')) {
      Api.clearSession();
      window.location.href = 'login.html';
    }
  });

  /* ─── Init ─── */
  renderSidebar();
  navigateTo('dashboard');
})();
