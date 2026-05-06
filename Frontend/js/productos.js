/* ── productos.js ── */
async function loadProductos() {
  const usuario = Api.getUser();
  const esAdmin = usuario.nombre_rol === 'Administrador';
  const content = document.getElementById('pageContent');

  content.innerHTML = `
    <div class="page-content" style="padding-top:0">
      <div class="card">
        <div class="search-bar">
          <div class="search-input-wrapper">
            <span class="input-icon">🔍</span>
            <input type="text" id="buscarProducto" class="search-input" placeholder="Buscar por nombre o código de barras..." />
          </div>
          <select id="filtroEstado" class="form-select" style="width:150px">
            <option value="">Todos</option>
            <option value="true">Solo Activos</option>
            <option value="false">Solo Inactivos</option>
          </select>
          ${esAdmin ? `<button class="btn btn-primary" id="btnNuevoProducto">+ Nuevo Producto</button>` : ''}
        </div>
        <div class="table-wrapper">
          <table class="table">
            <thead>
              <tr>
                <th>Código</th><th>Producto</th><th>Precio</th>
                <th>Stock</th><th>Mín.</th><th>Estado</th>
                ${esAdmin ? '<th>Acciones</th>' : ''}
              </tr>
            </thead>
            <tbody id="tablaProductos"><tr><td colspan="7" class="text-center text-muted" style="padding:32px">Cargando...</td></tr></tbody>
          </table>
        </div>
      </div>
    </div>

    <!-- Modal Producto -->
    <div class="modal-overlay hidden" id="modalProducto">
      <div class="modal-box">
        <div class="modal-header">
          <h3 class="modal-title" id="modalProductoTitle">Nuevo Producto</h3>
          <button class="modal-close" id="cerrarModalProducto">✕</button>
        </div>
        <div class="modal-body">
          <div id="alertModalProducto" class="alert hidden"></div>
          <input type="hidden" id="productoId" />
          <div class="form-row">
            <div class="form-group">
              <label class="form-label">Código de Barras</label>
              <input type="text" id="pCodigo" class="form-input no-icon" placeholder="Ej: 7751000001" />
            </div>
            <div class="form-group">
              <label class="form-label">Precio de Venta (S/) *</label>
              <input type="number" id="pPrecio" class="form-input no-icon" placeholder="0.00" step="0.01" min="0.01" required />
            </div>
          </div>
          <div class="form-group">
            <label class="form-label">Nombre del Producto *</label>
            <input type="text" id="pNombre" class="form-input no-icon" placeholder="Ej: Paracetamol 500mg x20 Tab" required />
          </div>
          <div class="form-group">
            <label class="form-label">Descripción</label>
            <textarea id="pDescripcion" class="form-textarea" placeholder="Descripción opcional..."></textarea>
          </div>
          <div class="form-row">
            <div class="form-group">
              <label class="form-label">Stock Actual</label>
              <input type="number" id="pStock" class="form-input no-icon" placeholder="0" min="0" />
            </div>
            <div class="form-group">
              <label class="form-label">Stock Mínimo (Alerta)</label>
              <input type="number" id="pStockMin" class="form-input no-icon" placeholder="5" min="0" />
            </div>
          </div>
          <div class="form-group" id="grupoEstadoProducto" style="display:none">
            <label class="form-label">Estado</label>
            <select id="pEstado" class="form-select">
              <option value="1">Activo</option>
              <option value="0">Inactivo</option>
            </select>
          </div>
        </div>
        <div class="modal-footer">
          <button class="btn btn-ghost" id="cancelarModalProducto">Cancelar</button>
          <button class="btn btn-primary" id="guardarProducto">
            <span id="guardarProductoText">Guardar</span>
            <span id="guardarProductoSpinner" class="spinner hidden"></span>
          </button>
        </div>
      </div>
    </div>`;

  let debounceTimer;
  const buscarInput = document.getElementById('buscarProducto');
  const filtroEstado = document.getElementById('filtroEstado');

  async function cargarProductos() {
    const buscar = buscarInput.value.trim();
    const estado = filtroEstado.value;
    let endpoint = '/productos?';
    if (buscar) endpoint += `buscar=${encodeURIComponent(buscar)}&`;
    if (estado === 'true') endpoint += 'activos_solo=true&';

    const res = await Api.get(endpoint);
    const tbody = document.getElementById('tablaProductos');
    if (!res.success) {
      tbody.innerHTML = `<tr><td colspan="7"><div class="alert alert-danger">${res.message}</div></td></tr>`;
      return;
    }

    let productos = res.data;
    if (estado === 'false') productos = productos.filter(p => !p.estado_activo);

    if (productos.length === 0) {
      tbody.innerHTML = `<tr><td colspan="7" class="text-center text-muted" style="padding:32px">No se encontraron productos.</td></tr>`;
      return;
    }

    tbody.innerHTML = productos.map(p => {
      const stockBadge = p.stock_actual <= p.stock_minimo
        ? `<span class="badge badge-danger">⚠ ${p.stock_actual}</span>`
        : `<span class="badge badge-success">${p.stock_actual}</span>`;
      return `
        <tr>
          <td><span style="font-family:monospace;font-size:12px">${p.codigo_barras || '—'}</span></td>
          <td><span class="fw-bold">${p.nombre_producto}</span><br><span class="text-muted" style="font-size:12px">${p.descripcion || ''}</span></td>
          <td class="fw-bold text-primary-c">S/ ${parseFloat(p.precio_venta).toFixed(2)}</td>
          <td>${stockBadge}</td>
          <td>${p.stock_minimo}</td>
          <td>${p.estado_activo ? '<span class="badge badge-success">Activo</span>' : '<span class="badge badge-danger">Inactivo</span>'}</td>
          ${esAdmin ? `<td><button class="btn btn-sm btn-outline" onclick="editarProducto(${p.id_producto})">✏ Editar</button></td>` : ''}
        </tr>`;
    }).join('');
  }

  buscarInput.addEventListener('input', () => {
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(cargarProductos, 300);
  });
  filtroEstado.addEventListener('change', cargarProductos);

  // Modal logic
  if (esAdmin) {
    const modal = document.getElementById('modalProducto');
    const openModal = () => modal.classList.remove('hidden');
    const closeModal = () => {
      modal.classList.add('hidden');
      document.getElementById('alertModalProducto').classList.add('hidden');
      document.getElementById('formProductoInterno')?.reset?.();
      ['productoId','pCodigo','pNombre','pDescripcion','pPrecio','pStock','pStockMin'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.value = '';
      });
      document.getElementById('pEstado').value = '1';
      document.getElementById('grupoEstadoProducto').style.display = 'none';
      document.getElementById('modalProductoTitle').textContent = 'Nuevo Producto';
    };

    document.getElementById('btnNuevoProducto').addEventListener('click', openModal);
    document.getElementById('cerrarModalProducto').addEventListener('click', closeModal);
    document.getElementById('cancelarModalProducto').addEventListener('click', closeModal);
    modal.addEventListener('click', e => { if (e.target === modal) closeModal(); });

    window.editarProducto = async (id) => {
      const res = await Api.get(`/productos/${id}`);
      if (!res.success) return alert(res.message);
      const p = res.data;
      document.getElementById('productoId').value = p.id_producto;
      document.getElementById('pCodigo').value = p.codigo_barras || '';
      document.getElementById('pNombre').value = p.nombre_producto;
      document.getElementById('pDescripcion').value = p.descripcion || '';
      document.getElementById('pPrecio').value = p.precio_venta;
      document.getElementById('pStock').value = p.stock_actual;
      document.getElementById('pStockMin').value = p.stock_minimo;
      document.getElementById('pEstado').value = p.estado_activo ? '1' : '0';
      document.getElementById('grupoEstadoProducto').style.display = 'flex';
      document.getElementById('modalProductoTitle').textContent = 'Editar Producto';
      openModal();
    };

    document.getElementById('guardarProducto').addEventListener('click', async () => {
      const alertEl = document.getElementById('alertModalProducto');
      alertEl.classList.add('hidden');

      const id = document.getElementById('productoId').value;
      const nombre = document.getElementById('pNombre').value.trim();
      const precio = document.getElementById('pPrecio').value;

      if (!nombre || !precio) {
        alertEl.className = 'alert alert-warning';
        alertEl.textContent = 'El nombre y el precio son obligatorios.';
        alertEl.classList.remove('hidden');
        return;
      }

      const data = {
        codigo_barras: document.getElementById('pCodigo').value.trim() || null,
        nombre_producto: nombre,
        descripcion: document.getElementById('pDescripcion').value.trim(),
        precio_venta: parseFloat(precio),
        stock_actual: parseInt(document.getElementById('pStock').value) || 0,
        stock_minimo: parseInt(document.getElementById('pStockMin').value) || 5,
        ...(id ? { estado_activo: document.getElementById('pEstado').value === '1' } : {}),
      };

      const btnText = document.getElementById('guardarProductoText');
      const btnSpinner = document.getElementById('guardarProductoSpinner');
      btnText.classList.add('hidden'); btnSpinner.classList.remove('hidden');

      const res = id ? await Api.put(`/productos/${id}`, data) : await Api.post('/productos', data);
      btnText.classList.remove('hidden'); btnSpinner.classList.add('hidden');

      if (res.success) {
        closeModal();
        cargarProductos();
      } else {
        alertEl.className = 'alert alert-danger';
        alertEl.textContent = res.message;
        alertEl.classList.remove('hidden');
      }
    });
  }

  cargarProductos();
}
