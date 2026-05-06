const express = require('express');
const cors = require('cors');
const path = require('path');
require('dotenv').config();

// Importar conexión a DB (se verifica al arrancar)
require('./db/connection');

// Importar rutas
const authRoutes = require('./routes/auth.routes');
const usuariosRoutes = require('./routes/usuarios.routes');
const productosRoutes = require('./routes/productos.routes');
const ventasRoutes = require('./routes/ventas.routes');

const app = express();
const PORT = process.env.PORT || 3001;

// ============================================================
// MIDDLEWARES GLOBALES
// ============================================================
app.use(cors({
  origin: '*', // En producción, cambia esto al dominio del frontend
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
}));

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Log de requests (desarrollo)
app.use((req, res, next) => {
  console.log(`[${new Date().toLocaleTimeString()}] ${req.method} ${req.path}`);
  next();
});

// ============================================================
// RUTAS DE LA API
// ============================================================
app.use('/api/auth', authRoutes);
app.use('/api/usuarios', usuariosRoutes);
app.use('/api/productos', productosRoutes);
app.use('/api/ventas', ventasRoutes);

// Servir archivos estáticos del Frontend
const frontendPath = path.join(__dirname, '..', 'Frontend');
app.use(express.static(frontendPath));

// Ruta raíz → redirigir al login
app.get('/', (req, res) => {
  res.redirect('/login.html');
});

// Manejador de rutas no encontradas (API)
app.use('/api', (req, res) => {
  res.status(404).json({ success: false, message: 'Endpoint no encontrado.' });
});

// Cualquier otra ruta → login.html (SPA fallback)
app.use((req, res, next) => {
  if (!req.path.startsWith('/api')) {
    res.sendFile(path.join(frontendPath, 'login.html'));
  } else {
    next();
  }
});

// Manejador de errores global
app.use((err, req, res, next) => {
  console.error('Error global:', err.stack);
  res.status(500).json({ success: false, message: 'Error interno del servidor.' });
});

// ============================================================
// INICIAR SERVIDOR
// ============================================================
app.listen(PORT, () => {
  console.log('');
  console.log('╔══════════════════════════════════════════╗');
  console.log('║   🏥  BOTICA NOVA - Sistema de Gestión  ║');
  console.log(`║   🚀  Servidor corriendo en puerto ${PORT}   ║`);
  console.log('║   📡  API disponible en:                 ║');
  console.log(`║       http://localhost:${PORT}              ║`);
  console.log(`║   🌐  Frontend en: http://localhost:${PORT}   ║`);
  console.log('╚══════════════════════════════════════════╝');
  console.log('');
});
