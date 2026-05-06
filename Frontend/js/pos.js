/* ── pos.js — Punto de Venta ── */
let carrito = [];

async function loadPOS() {
  const content = document.getElementById('pageContent');
  carrito = [];

  content.innerHTML = `
    <div style="padding:16px 24px 0">
      <div class="pos-layout">
        <!-- Izquierda: búsqueda + resultados -->
        <div class="pos-left">
          <div class="card" style="padding:14px">
            <div class="pos-search">
              <div class="input-wrapper">
                <span class="input-icon">🔍</span>
                <input type="text" id="posSearch" class="form-input"
                  placeholder="Buscar producto por nombre o código de barras..." autofocus />
              </div>
            </div>
          </div>
          <div class="pos-results" id="posResults">
            <div class="cart-empty">
              <div class="cart-empty-icon">💊</div>
              <p>Busca un producto para agregarlo al carrito.</p>
            </div>
          </div>
        </div>

        <!-- Derecha: carrito -->
        <div class="pos-right">
          <div class="cart-panel">
            <div class="cart-header">🛒 Carrito de Venta</div>
            <div class="cart-items" id="cartItems">
              <div class="cart-empty"><div class="cart-empty-icon">🛒</div><p>El carrito está vacío.</p></div>
            </div>
            <div class="cart-totals" id="cartTotals" style="display:none">
              <div class="totals-row"><span>Subtotal (sin IGV)</span><span id="totalSubtotal">S/ 0.00</span></div>
              <div class="totals-row"><span>IGV (18%)</span><span id="totalIgv">S/ 0.00</span></div>
              <div class="totals-row total"><span>TOTAL</span><span id="totalVenta">S/ 0.00</span></div>
            </div>
            <div class="cart-actions">
              <div id="alertPOS" class="alert hidden"></div>
              <select id="tipoComprobante" class="form-select">
                <option value="Boleta">🧾 Boleta</option>
                <option value="Factura">📄 Factura</option>
              </select>
              <button class="btn btn-success btn-full" id="btnProcesarVenta">
                <span id="btnPVText">✅ Procesar Venta</span>
                <span id="btnPVSpinner" class="spinner hidden"></span>
              </button>
              <button class="btn btn-ghost btn-full" id="btnLimpiarCarrito">🗑 Limpiar carrito</button>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Modal Comprobante -->
    <div class="modal-overlay hidden" id="modalComprobante">
      <div class="modal-box modal-lg">
        <div class="modal-header">
          <h3 class="modal-title">🧾 Comprobante de Venta</h3>
          <button class="modal-close" id="cerrarComprobante">✕</button>
        </div>
        <div class="modal-body" id="comprobanteBody"></div>
        <div class="modal-footer">
          <button class="btn btn-outline" onclick="window.print()">🖨️ Imprimir</button>
          <button class="btn btn-primary" id="cerrarComprobanteBtn">Nueva Venta</button>
        </div>
      </div>
    </div>`;

  let debounce;
  document.getElementById('posSearch').addEventListener('input', e => {
    clearTimeout(debounce);
    const q = e.target.value.trim();
    if (!q) {
      document.getElementById('posResults').innerHTML = `<div class="cart-empty"><div class="cart-empty-icon">💊</div><p>Busca un producto para agregarlo.</p></div>`;
      return;
    }
    debounce = setTimeout(() => buscarProductosPOS(q), 250);
  });

  document.getElementById('btnLimpiarCarrito').addEventListener('click', () => {
    carrito = [];
    renderCarrito();
  });

  document.getElementById('btnProcesarVenta').addEventListener('click', procesarVenta);
  document.getElementById('cerrarComprobante').addEventListener('click', cerrarComprobante);
  document.getElementById('cerrarComprobanteBtn').addEventListener('click', cerrarComprobante);
}

async function buscarProductosPOS(q) {
  const res = await Api.get(`/productos?buscar=${encodeURIComponent(q)}&activos_solo=true`);
  const el = document.getElementById('posResults');
  if (!res.success) {
    el.innerHTML = `<div class="alert alert-danger" style="margin:12px">${res.message}</div>`;
    return;
  }
  if (res.data.length === 0) {
    el.innerHTML = `<div class="cart-empty"><div class="cart-empty-icon">🔍</div><p>No se encontraron productos activos.</p></div>`;
    return;
  }
  el.innerHTML = res.data.map(p => {
    const sinStock = p.stock_actual <= 0;
    return `
      <div class="product-result-item ${sinStock ? 'disabled' : ''}" onclick="${sinStock ? '' : `agregarAlCarrito(${p.id_producto},'${p.nombre_producto.replace(/'/g,"\\'")}',${p.precio_venta},${p.stock_actual})`}">
        <div>
          <div class="product-name">${p.nombre_producto}</div>
          <div class="product-code">${p.codigo_barras || 'Sin código'}</div>
        </div>
        <div style="text-align:right">
          <div class="product-price">S/ ${parseFloat(p.precio_venta).toFixed(2)}</div>
          <div class="product-stock ${sinStock ? 'text-danger' : ''}">
            ${sinStock ? '❌ Sin stock' : `Stock: ${p.stock_actual}`}
          </div>
        </div>
      </div>`;
  }).join('');
}

function agregarAlCarrito(id, nombre, precio, stock) {
  const idx = carrito.findIndex(i => i.id_producto === id);
  if (idx >= 0) {
    if (carrito[idx].cantidad >= stock) {
      mostrarAlertaPOS(`Solo hay ${stock} unidades disponibles de "${nombre}".`, 'warning');
      return;
    }
    carrito[idx].cantidad++;
  } else {
    carrito.push({ id_producto: id, nombre, precio, cantidad: 1, stock_max: stock });
  }
  renderCarrito();
}

function renderCarrito() {
  const itemsEl = document.getElementById('cartItems');
  const totalesEl = document.getElementById('cartTotals');

  if (carrito.length === 0) {
    itemsEl.innerHTML = `<div class="cart-empty"><div class="cart-empty-icon">🛒</div><p>El carrito está vacío.</p></div>`;
    totalesEl.style.display = 'none';
    return;
  }

  itemsEl.innerHTML = carrito.map((item, i) => `
    <div class="cart-item">
      <div class="cart-item-top">
        <span class="cart-item-name">${item.nombre}</span>
        <button class="cart-item-remove" onclick="quitarDelCarrito(${i})">✕</button>
      </div>
      <div class="cart-item-bottom">
        <div class="qty-control">
          <button class="qty-btn" onclick="cambiarCantidad(${i},-1)">−</button>
          <span class="qty-value">${item.cantidad}</span>
          <button class="qty-btn" onclick="cambiarCantidad(${i},1)">+</button>
        </div>
        <span class="cart-item-subtotal">S/ ${(item.precio * item.cantidad).toFixed(2)}</span>
      </div>
      <div style="font-size:12px;color:var(--text-muted)">S/ ${parseFloat(item.precio).toFixed(2)} c/u · Stock: ${item.stock_max}</div>
    </div>`).join('');

  const base = carrito.reduce((sum, i) => sum + i.precio * i.cantidad, 0);
  const subtotalSinIgv = base / 1.18;
  const igv = base - subtotalSinIgv;

  document.getElementById('totalSubtotal').textContent = `S/ ${subtotalSinIgv.toFixed(2)}`;
  document.getElementById('totalIgv').textContent = `S/ ${igv.toFixed(2)}`;
  document.getElementById('totalVenta').textContent = `S/ ${base.toFixed(2)}`;
  totalesEl.style.display = 'block';
}

function quitarDelCarrito(i) { carrito.splice(i, 1); renderCarrito(); }

function cambiarCantidad(i, delta) {
  carrito[i].cantidad += delta;
  if (carrito[i].cantidad <= 0) { carrito.splice(i, 1); }
  else if (carrito[i].cantidad > carrito[i].stock_max) {
    carrito[i].cantidad = carrito[i].stock_max;
    mostrarAlertaPOS(`Stock máximo: ${carrito[i].stock_max}`, 'warning');
  }
  renderCarrito();
}

function mostrarAlertaPOS(msg, tipo = 'danger') {
  const el = document.getElementById('alertPOS');
  el.className = `alert alert-${tipo}`;
  el.textContent = msg;
  el.classList.remove('hidden');
  setTimeout(() => el.classList.add('hidden'), 3500);
}

async function procesarVenta() {
  if (carrito.length === 0) { mostrarAlertaPOS('El carrito está vacío.', 'warning'); return; }

  const btnText = document.getElementById('btnPVText');
  const btnSpinner = document.getElementById('btnPVSpinner');
  const tipo = document.getElementById('tipoComprobante').value;

  btnText.classList.add('hidden'); btnSpinner.classList.remove('hidden');
  document.getElementById('btnProcesarVenta').disabled = true;

  const res = await Api.post('/ventas', {
    tipo_comprobante: tipo,
    items: carrito.map(i => ({ id_producto: i.id_producto, cantidad: i.cantidad })),
  });

  btnText.classList.remove('hidden'); btnSpinner.classList.add('hidden');
  document.getElementById('btnProcesarVenta').disabled = false;

  if (res.success) {
    mostrarComprobante(res.data);
    carrito = [];
    renderCarrito();
  } else {
    mostrarAlertaPOS(res.message, 'danger');
  }
}

function mostrarComprobante(data) {
  const usuario = Api.getUser();
  document.getElementById('modalComprobante').classList.remove('hidden');
  const fecha = new Date().toLocaleString('es-PE');

  document.getElementById('comprobanteBody').innerHTML = `
    <div class="receipt">
      <div class="receipt-header">
        <div class="receipt-brand">💊 BOTICA NOVA</div>
        <div>Sistema de Gestión Farmacéutica</div>
        <div>Av. Principal 123 · Lima, Perú</div>
      </div>
      <hr class="receipt-divider" />
      <div class="receipt-row"><span>${data.tipo_comprobante.toUpperCase()}</span><span>${data.numero_comprobante}</span></div>
      <div class="receipt-row"><span>Fecha:</span><span>${fecha}</span></div>
      <div class="receipt-row"><span>Cajero:</span><span>${usuario.nombre_completo}</span></div>
      <hr class="receipt-divider" />
      <div style="margin-bottom:8px"><strong>DESCRIPCIÓN</strong></div>
      ${data.items.map(i => `
        <div class="receipt-item">
          <span class="receipt-item-name">${i.nombre}</span>
          <span>${i.cantidad} x S/ ${parseFloat(i.precio_unitario).toFixed(2)}</span>
          <span>S/ ${parseFloat(i.subtotal_item).toFixed(2)}</span>
        </div>`).join('')}
      <hr class="receipt-divider" />
      <div class="receipt-row"><span>Subtotal (sin IGV):</span><span>S/ ${parseFloat(data.subtotal).toFixed(2)}</span></div>
      <div class="receipt-row"><span>IGV (18%):</span><span>S/ ${parseFloat(data.igv).toFixed(2)}</span></div>
      <hr class="receipt-divider" />
      <div class="receipt-total-row"><span>TOTAL A PAGAR:</span><span>S/ ${parseFloat(data.total).toFixed(2)}</span></div>
      <hr class="receipt-divider" />
      <div style="text-align:center;margin-top:12px;font-size:12px;color:#666">
        ¡Gracias por su compra!<br>Conserve su comprobante.
      </div>
    </div>`;
}

function cerrarComprobante() {
  document.getElementById('modalComprobante').classList.add('hidden');
  document.getElementById('posSearch').value = '';
  document.getElementById('posResults').innerHTML = `<div class="cart-empty"><div class="cart-empty-icon">💊</div><p>Busca un producto para agregarlo.</p></div>`;
}
