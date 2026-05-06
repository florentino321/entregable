/* ── alertas.js ── */
async function loadAlertas() {
  const content = document.getElementById('pageContent');
  content.innerHTML = `
    <div class="page-content">
      <div class="card">
        <div class="card-header">
          <span class="card-title">⚠️ Productos con Stock Crítico</span>
          <button class="btn btn-sm btn-outline" id="btnRefreshAlertas">🔄 Actualizar</button>
        </div>
        <div id="alertasBody"><p class="text-muted text-center" style="padding:32px">Cargando...</p></div>
      </div>
    </div>`;

  const cargar = async () => {
    const res = await Api.get('/productos/alertas/stock');
    const el = document.getElementById('alertasBody');
    if (!res.success) {
      el.innerHTML = `<div class="alert alert-danger" style="margin:16px">${res.message}</div>`;
      return;
    }
    if (res.data.length === 0) {
      el.innerHTML = `<div style="padding:48px;text-align:center">
        <div style="font-size:48px;margin-bottom:12px">✅</div>
        <h3 style="color:var(--success)">¡Todo en orden!</h3>
        <p class="text-muted">No hay productos con stock crítico.</p>
      </div>`;
      const badge = document.getElementById('badge-alertas');
      if (badge) badge.classList.add('hidden');
      return;
    }
    const badge = document.getElementById('badge-alertas');
    if (badge) { badge.textContent = res.total; badge.classList.remove('hidden'); }

    el.innerHTML = `
      <table class="table">
        <thead><tr><th>Producto</th><th>Código</th><th>Stock Actual</th><th>Stock Mínimo</th><th>Faltante</th><th>Nivel</th></tr></thead>
        <tbody>${res.data.map(p => {
          const pct = Math.min(100, Math.round((p.stock_actual / p.stock_minimo) * 100));
          const color = pct === 0 ? '#dc2626' : pct <= 30 ? '#d97706' : '#16a34a';
          const label = pct === 0 ? 'Sin stock' : pct <= 30 ? 'Crítico' : 'Bajo';
          const badgeClass = pct === 0 ? 'badge-danger' : pct <= 30 ? 'badge-warning' : 'badge-warning';
          return `
            <tr>
              <td class="fw-bold">${p.nombre_producto}</td>
              <td><span style="font-family:monospace;font-size:12px">${p.codigo_barras || '—'}</span></td>
              <td><span class="badge badge-danger">${p.stock_actual}</span></td>
              <td>${p.stock_minimo}</td>
              <td class="fw-bold text-danger">-${p.faltante}</td>
              <td>
                <div style="display:flex;align-items:center;gap:8px">
                  <div class="stock-bar" style="width:80px"><div class="stock-bar-fill" style="width:${pct}%;background:${color}"></div></div>
                  <span class="badge ${badgeClass}">${label}</span>
                </div>
              </td>
            </tr>`;
        }).join('')}</tbody>
      </table>`;
  };

  document.getElementById('btnRefreshAlertas').addEventListener('click', cargar);
  cargar();
}
