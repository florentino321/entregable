/* ── api.js — Cliente HTTP centralizado para BOTICA NOVA ── */
const API_BASE = '/api';

const Api = {
  /** Devuelve el token almacenado */
  getToken() {
    return localStorage.getItem('bn_token');
  },

  /** Devuelve el usuario almacenado */
  getUser() {
    const u = localStorage.getItem('bn_user');
    return u ? JSON.parse(u) : null;
  },

  /** Guarda sesión */
  saveSession(token, usuario) {
    localStorage.setItem('bn_token', token);
    localStorage.setItem('bn_user', JSON.stringify(usuario));
  },

  /** Cierra sesión */
  clearSession() {
    localStorage.removeItem('bn_token');
    localStorage.removeItem('bn_user');
  },

  /** Verifica si hay sesión activa */
  isLoggedIn() {
    return !!this.getToken();
  },

  /** Hace una petición a la API */
  async request(method, endpoint, data = null) {
    const token = this.getToken();
    const opts = {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { 'Authorization': `Bearer ${token}` } : {}),
      },
    };
    if (data && method !== 'GET') opts.body = JSON.stringify(data);

    try {
      const res = await fetch(`${API_BASE}${endpoint}`, opts);
      const json = await res.json();

      if (res.status === 401 || res.status === 403) {
        if (res.status === 401 && window.location.pathname !== '/login.html') {
          this.clearSession();
          window.location.href = 'login.html';
        }
      }
      return { status: res.status, ok: res.ok, ...json };
    } catch (e) {
      return { ok: false, success: false, message: 'Error de red. Verifica que el servidor esté activo.' };
    }
  },

  get(endpoint) { return this.request('GET', endpoint); },
  post(endpoint, data) { return this.request('POST', endpoint, data); },
  put(endpoint, data) { return this.request('PUT', endpoint, data); },
};
