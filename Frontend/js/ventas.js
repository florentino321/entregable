/* ── ventas.js ── */
async function loadVentas() {
  const content = document.getElementById('pageContent');
  content.innerHTML = `
    <div class="page-content" style="padding-top:0">
      <div class="card">
        <div class="search-bar">
          <div class="form-group" style="flex-direction:row;gap:8px;align-items:center;flex:1;margin:0">
            <label class="form-label" style="white-space:nowrap;margin:0">Desde:</label>
            <input type="date" id="filtroDesde" class="form-input no-icon" style="max-width:160px" />
            <label class="form-label" style="white-space:nowrap;margin:0">Hasta:</label>
            <input type="date" id="filtroHasta" class="form-input no-icon" style="max-width:160px" />
          </div>
          <select id="filtroTipoComp" class="form-select" style="width:160px">
            <option value="">Todos</option>
            <option value="Boleta">Boleta</option>
            <option value="Factura">Factura</option>
          </select>
          <button class="btn btn-primary" id="btnFiltrarVentas">🔍 Filtrar</button>
        </div>
        <div class="table-wrapper">
          <table class="table">
            <thead>
              <tr><th>#</th><th>Comprobante</th><th>Tipo</th><th>Fecha</th><th>Cajero</th><th>Subtotal</th><th>IGV</th><th>Total</th><th>Detalle</th></tr>
            </thead>
            <tbody id="tablaVentas"><tr><td colspan="9" class="text-center text-muted" style="padding:32px">Cargando...</td></tr></tbody>
          </table>
        </div>
      </div>
    </div>

    <!-- Modal Detalle Venta -->
    <div class="modal-overlay hidden" id="modalDetalleVenta">
      <div class="modal-box modal-lg">
        <div class="modal-header">
          <h3 class="modal-title">Detalle de Venta</h3>
          <button class="modal-close" id="cerrarDetalleVenta">✕</button>
        </div>
        <div class="modal-body" id="detalleVentaBody"></div>
        <div class="modal-footer">
          <button class="btn btn-ghost" id="cerrarDetalleVentaBtn">Cerrar</button>
          <button class="btn btn-outline" onclick="window.print()">🖨️ Imprimir</button>
        </div>
      </div>
    </div>`;

  const cargar = async () => {
    const desde = document.getElementById('filtroDesde').value;
    const hasta = document.getElementById('filtroHasta').value;
    const tipo = document.getElementById('filtroTipoComp').value;
    let ep = '/ventas?limit=100&';
    if (desde) ep += `desde=${desde}&`;
    if (hasta) ep += `hasta=${hasta}&`;
    if (tipo) ep += `tipo_comprobante=${tipo}&`;

    const res = await Api.get(ep);
    const tbody = document.getElementById('tablaVentas');
    if (!res.success) {
      tbody.innerHTML = `<tr><td colspan="9"><div class="alert alert-danger">${res.message}</div></td></tr>`;
      return;
    }
    if (res.data.length === 0) {
      tbody.innerHTML = `<tr><td colspan="9" class="text-center text-muted" style="padding:32px">No hay ventas en el período seleccionado.</td></tr>`;
      return;
    }
    tbody.innerHTML = res.data.map((v, i) => `
      <tr>
        <td>${i+1}</td>
        <td><span style="font-family:monospace;font-size:12px;font-weight:600">${v.numero_comprobante}</span></td>
        <td><span class="badge ${v.tipo_comprobante==='Boleta'?'badge-info':'badge-primary'}">${v.tipo_comprobante}</span></td>
        <td>${new Date(v.fecha_hora).toLocaleString('es-PE')}</td>
        <td>${v.cajero}</td>
        <td>S/ ${parseFloat(v.subtotal).toFixed(2)}</td>
        <td>S/ ${parseFloat(v.impuestos_igv).toFixed(2)}</td>
        <td class="fw-bold text-primary-c">S/ ${parseFloat(v.total_venta).toFixed(2)}</td>
        <td><button class="btn btn-sm btn-ghost" onclick="verDetalleVenta(${v.id_venta})">👁 Ver</button></td>
      </tr>`).join('');
  };

  document.getElementById('btnFiltrarVentas').addEventListener('click', cargar);

  const cerrarModal = () => document.getElementById('modalDetalleVenta').classList.add('hidden');
  document.getElementById('cerrarDetalleVenta').addEventListener('click', cerrarModal);
  document.getElementById('cerrarDetalleVentaBtn').addEventListener('click', cerrarModal);
  document.getElementById('modalDetalleVenta').addEventListener('click', e => { if (e.target.id==='modalDetalleVenta') cerrarModal(); });

  window.verDetalleVenta = async (id) => {
    document.getElementById('modalDetalleVenta').classList.remove('hidden');
    document.getElementById('detalleVentaBody').innerHTML = '<p class="text-muted text-center">Cargando...</p>';
    const res = await Api.get(`/ventas/${id}`);
    if (!res.success) {
      document.getElementById('detalleVentaBody').innerHTML = `<div class="alert alert-danger">${res.message}</div>`;
      return;
    }
    const v = res.data;
    document.getElementById('detalleVentaBody').innerHTML = `
      <div class="receipt">
        <div class="receipt-header"><div class="receipt-brand">💊 BOTICA NOVA</div></div>
        <hr class="receipt-divider"/>
        <div class="receipt-row"><span>${v.tipo_comprobante}</span><span>${v.numero_comprobante}</span></div>
        <div class="receipt-row"><span>Fecha:</span><span>${new Date(v.fecha_hora).toLocaleString('es-PE')}</span></div>
        <div class="receipt-row"><span>Cajero:</span><span>${v.cajero}</span></div>
        <hr class="receipt-divider"/>
        <div style="margin-bottom:6px"><strong>PRODUCTOS</strong></div>
        <table class="table" style="font-size:13px">
          <thead><tr><th>Producto</th><th>Cant.</th><th>P. Unit.</th><th>Subtotal</th></tr></thead>
          <tbody>${v.detalle.map(d=>`
            <tr>
              <td>${d.nombre_producto}</td>
              <td>${d.cantidad_vendida}</td>
              <td>S/ ${parseFloat(d.precio_unitario_venta).toFixed(2)}</td>
              <td>S/ ${parseFloat(d.subtotal_producto).toFixed(2)}</td>
            </tr>`).join('')}
          </tbody>
        </table>
        <hr class="receipt-divider"/>
        <div class="receipt-row"><span>Subtotal:</span><span>S/ ${parseFloat(v.subtotal).toFixed(2)}</span></div>
        <div class="receipt-row"><span>IGV (18%):</span><span>S/ ${parseFloat(v.impuestos_igv).toFixed(2)}</span></div>
        <div class="receipt-total-row"><span>TOTAL:</span><span>S/ ${parseFloat(v.total_venta).toFixed(2)}</span></div>
      </div>`;
  };

  cargar();
}
