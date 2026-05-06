/* ── dashboard.js ── */
async function loadDashboard() {
  const content = document.getElementById('pageContent');
  content.innerHTML = `
    <div class="page-content">
      <div class="stats-grid" id="statsGrid">
        ${[1,2,3,4].map(i => `
          <div class="stat-card">
            <div class="stat-icon blue" style="background:#f1f5f9;"></div>
            <div><div class="stat-value" style="background:#e2e8f0;width:80px;height:28px;border-radius:6px;"></div><div class="stat-label" style="background:#e2e8f0;width:110px;height:13px;border-radius:4px;margin-top:6px;"></div></div>
          </div>`).join('')}
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:20px;">
        <div class="card">
          <div class="card-header"><span class="card-title">🏆 Top Productos del Mes</span></div>
          <div class="card-body" id="topProductos"><p class="text-muted text-center">Cargando...</p></div>
        </div>
        <div class="card">
          <div class="card-header"><span class="card-title">⚠️ Stock Crítico</span></div>
          <div class="card-body" id="stockCritico"><p class="text-muted text-center">Cargando...</p></div>
        </div>
      </div>
    </div>`;

  // Cargar resumen de ventas
  const resumen = await Api.get('/ventas/reportes/resumen');
  if (resumen.success) {
    const { hoy, semana, mes, top_productos } = resumen.data;
    document.getElementById('statsGrid').innerHTML = `
      <div class="stat-card">
        <div class="stat-icon blue">📊</div>
        <div><div class="stat-value">S/ ${parseFloat(hoy.ingresos_hoy).toFixed(2)}</div><div class="stat-label">Ingresos de hoy</div></div>
      </div>
      <div class="stat-card">
        <div class="stat-icon green">🛒</div>
        <div><div class="stat-value">${hoy.total_ventas}</div><div class="stat-label">Ventas de hoy</div></div>
      </div>
      <div class="stat-card">
        <div class="stat-icon yellow">📅</div>
        <div><div class="stat-value">S/ ${parseFloat(mes.ingresos).toFixed(2)}</div><div class="stat-label">Ingresos del mes</div></div>
      </div>
      <div class="stat-card">
        <div class="stat-icon red">🧾</div>
        <div><div class="stat-value">${mes.total_ventas}</div><div class="stat-label">Ventas del mes</div></div>
      </div>`;

    const topEl = document.getElementById('topProductos');
    if (top_productos.length === 0) {
      topEl.innerHTML = '<p class="text-muted text-center">Sin ventas este mes.</p>';
    } else {
      topEl.innerHTML = `<table class="table">
        <thead><tr><th>#</th><th>Producto</th><th>Vendido</th><th>Total</th></tr></thead>
        <tbody>${top_productos.map((p, i) => `
          <tr>
            <td><span class="badge badge-primary">${i+1}</span></td>
            <td>${p.nombre_producto}</td>
            <td>${p.total_vendido} und.</td>
            <td class="fw-bold text-primary-c">S/ ${parseFloat(p.ingreso_total).toFixed(2)}</td>
          </tr>`).join('')}
        </tbody></table>`;
    }
  } else {
    document.getElementById('statsGrid').innerHTML = `<div class="alert alert-warning" style="grid-column:1/-1">${resumen.message}</div>`;
  }

  // Cargar alertas de stock
  const alertas = await Api.get('/productos/alertas/stock');
  const critEl = document.getElementById('stockCritico');
  if (alertas.success && alertas.data.length > 0) {
    // Actualizar badge del nav
    const badge = document.getElementById('badge-alertas');
    if (badge) { badge.textContent = alertas.total; badge.classList.remove('hidden'); }

    critEl.innerHTML = alertas.data.slice(0, 5).map(p => {
      const pct = Math.min(100, Math.round((p.stock_actual / p.stock_minimo) * 100));
      const color = pct <= 30 ? '#dc2626' : pct <= 70 ? '#d97706' : '#16a34a';
      return `
        <div class="stock-alert-item">
          <span class="stock-alert-icon">⚠️</span>
          <div class="stock-alert-info">
            <div class="stock-alert-name">${p.nombre_producto}</div>
            <div class="stock-alert-detail">Stock: <strong>${p.stock_actual}</strong> / Mín: ${p.stock_minimo}</div>
          </div>
          <div class="stock-bar-wrap">
            <div class="stock-bar"><div class="stock-bar-fill" style="width:${pct}%;background:${color};"></div></div>
          </div>
        </div>`;
    }).join('');
  } else {
    critEl.innerHTML = '<p class="text-center" style="color:var(--success);font-weight:600;">✅ Todo el stock en niveles normales</p>';
  }
}
