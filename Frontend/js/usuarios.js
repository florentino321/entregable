/* ── usuarios.js ── */
async function loadUsuarios() {
  const content = document.getElementById('pageContent');
  content.innerHTML = `
    <div class="page-content" style="padding-top:0">
      <div class="card">
        <div class="search-bar">
          <span style="color:var(--text-secondary);font-size:14px">Personal registrado en el sistema</span>
          <button class="btn btn-primary" id="btnNuevoUsuario">+ Nuevo Usuario</button>
        </div>
        <div class="table-wrapper">
          <table class="table">
            <thead><tr><th>#</th><th>Nombre Completo</th><th>Usuario</th><th>Rol</th><th>Estado</th><th>Registrado</th><th>Acciones</th></tr></thead>
            <tbody id="tablaUsuarios"><tr><td colspan="7" class="text-center text-muted" style="padding:32px">Cargando...</td></tr></tbody>
          </table>
        </div>
      </div>
    </div>

    <!-- Modal Usuario -->
    <div class="modal-overlay hidden" id="modalUsuario">
      <div class="modal-box">
        <div class="modal-header">
          <h3 class="modal-title" id="modalUsuarioTitle">Nuevo Usuario</h3>
          <button class="modal-close" id="cerrarModalUsuario">✕</button>
        </div>
        <div class="modal-body">
          <div id="alertModalUsuario" class="alert hidden"></div>
          <input type="hidden" id="usuarioId" />
          <div class="form-group">
            <label class="form-label">Nombre Completo *</label>
            <input type="text" id="uNombre" class="form-input no-icon" placeholder="Ej: María García López" required />
          </div>
          <div class="form-row">
            <div class="form-group">
              <label class="form-label">Nombre de Usuario *</label>
              <input type="text" id="uUsuario" class="form-input no-icon" placeholder="Ej: maria.garcia" required />
            </div>
            <div class="form-group">
              <label class="form-label">Rol *</label>
              <select id="uRol" class="form-select">
                <option value="2">Cajero</option>
                <option value="3">Solo Lectura</option>
              </select>
            </div>
          </div>
          <div class="form-group">
            <label class="form-label" id="uPassLabel">Contraseña *</label>
            <div class="input-wrapper">
              <span class="input-icon">🔒</span>
              <input type="password" id="uPassword" class="form-input" placeholder="Mínimo 6 caracteres" />
            </div>
            <small id="uPassHelp" class="text-muted" style="font-size:12px;margin-top:4px;display:none">Deja en blanco para no cambiar la contraseña.</small>
          </div>
          <div class="form-group" id="grupoEstadoUsuario" style="display:none">
            <label class="form-label">Estado</label>
            <select id="uEstado" class="form-select">
              <option value="1">Activo</option>
              <option value="0">Inactivo</option>
            </select>
          </div>
        </div>
        <div class="modal-footer">
          <button class="btn btn-ghost" id="cancelarModalUsuario">Cancelar</button>
          <button class="btn btn-primary" id="guardarUsuario">
            <span id="guardarUsuarioText">Crear Usuario</span>
            <span id="guardarUsuarioSpinner" class="spinner hidden"></span>
          </button>
        </div>
      </div>
    </div>`;

  const modal = document.getElementById('modalUsuario');
  const alertEl = document.getElementById('alertModalUsuario');

  const openModal = () => modal.classList.remove('hidden');
  const closeModal = () => {
    modal.classList.add('hidden');
    alertEl.classList.add('hidden');
    ['usuarioId','uNombre','uUsuario','uPassword'].forEach(id => {
      const el = document.getElementById(id); if (el) el.value = '';
    });
    document.getElementById('uRol').value = '2';
    document.getElementById('uEstado').value = '1';
    document.getElementById('grupoEstadoUsuario').style.display = 'none';
    document.getElementById('uPassHelp').style.display = 'none';
    document.getElementById('uPassLabel').textContent = 'Contraseña *';
    document.getElementById('modalUsuarioTitle').textContent = 'Nuevo Usuario';
    document.getElementById('guardarUsuarioText').textContent = 'Crear Usuario';
  };

  document.getElementById('btnNuevoUsuario').addEventListener('click', openModal);
  document.getElementById('cerrarModalUsuario').addEventListener('click', closeModal);
  document.getElementById('cancelarModalUsuario').addEventListener('click', closeModal);
  modal.addEventListener('click', e => { if (e.target === modal) closeModal(); });

  window.editarUsuario = async (id) => {
    const res = await Api.get('/usuarios');
    if (!res.success) return;
    const u = res.data.find(x => x.id_usuario === id);
    if (!u) return;
    document.getElementById('usuarioId').value = u.id_usuario;
    document.getElementById('uNombre').value = u.nombre_completo;
    document.getElementById('uUsuario').value = u.nombre_usuario;
    document.getElementById('uRol').value = u.id_rol;
    document.getElementById('uEstado').value = u.estado_activo ? '1' : '0';
    document.getElementById('grupoEstadoUsuario').style.display = 'flex';
    document.getElementById('uPassHelp').style.display = 'block';
    document.getElementById('uPassLabel').textContent = 'Nueva Contraseña';
    document.getElementById('modalUsuarioTitle').textContent = 'Editar Usuario';
    document.getElementById('guardarUsuarioText').textContent = 'Guardar Cambios';
    openModal();
  };

  document.getElementById('guardarUsuario').addEventListener('click', async () => {
    alertEl.classList.add('hidden');
    const id = document.getElementById('usuarioId').value;
    const nombre = document.getElementById('uNombre').value.trim();
    const usuario = document.getElementById('uUsuario').value.trim();
    const password = document.getElementById('uPassword').value;
    const id_rol = parseInt(document.getElementById('uRol').value);
    const estado = document.getElementById('uEstado').value === '1';

    if (!nombre || !usuario) {
      alertEl.className = 'alert alert-warning';
      alertEl.textContent = 'Nombre y usuario son obligatorios.';
      alertEl.classList.remove('hidden');
      return;
    }
    if (!id && !password) {
      alertEl.className = 'alert alert-warning';
      alertEl.textContent = 'La contraseña es obligatoria para nuevos usuarios.';
      alertEl.classList.remove('hidden');
      return;
    }
    if (password && password.length < 6) {
      alertEl.className = 'alert alert-warning';
      alertEl.textContent = 'La contraseña debe tener al menos 6 caracteres.';
      alertEl.classList.remove('hidden');
      return;
    }

    const data = { nombre_completo: nombre, nombre_usuario: usuario, id_rol, ...(id ? { estado_activo: estado } : {}), ...(password ? { password } : {}) };
    const btnText = document.getElementById('guardarUsuarioText');
    const btnSpin = document.getElementById('guardarUsuarioSpinner');
    btnText.classList.add('hidden'); btnSpin.classList.remove('hidden');

    const res = id ? await Api.put(`/usuarios/${id}`, data) : await Api.post('/usuarios', data);
    btnText.classList.remove('hidden'); btnSpin.classList.add('hidden');

    if (res.success) {
      closeModal();
      cargarUsuarios();
    } else {
      alertEl.className = 'alert alert-danger';
      alertEl.textContent = res.message;
      alertEl.classList.remove('hidden');
    }
  });

  const rolBadge = { 'Administrador': 'badge-primary', 'Cajero': 'badge-info', 'Solo Lectura': 'badge-warning' };

  async function cargarUsuarios() {
    const res = await Api.get('/usuarios');
    const tbody = document.getElementById('tablaUsuarios');
    if (!res.success) {
      tbody.innerHTML = `<tr><td colspan="7"><div class="alert alert-danger">${res.message}</div></td></tr>`;
      return;
    }
    tbody.innerHTML = res.data.map((u, i) => `
      <tr>
        <td>${i+1}</td>
        <td class="fw-bold">${u.nombre_completo}</td>
        <td><span style="font-family:monospace">@${u.nombre_usuario}</span></td>
        <td><span class="badge ${rolBadge[u.nombre_rol] || 'badge-info'}">${u.nombre_rol}</span></td>
        <td>${u.estado_activo ? '<span class="badge badge-success">Activo</span>' : '<span class="badge badge-danger">Inactivo</span>'}</td>
        <td>${new Date(u.fecha_creacion).toLocaleDateString('es-PE')}</td>
        <td><button class="btn btn-sm btn-outline" onclick="editarUsuario(${u.id_usuario})">✏ Editar</button></td>
      </tr>`).join('');
  }

  cargarUsuarios();
}
