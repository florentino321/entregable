const express = require('express');
const router = express.Router();
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const pool = require('../db/connection');
require('dotenv').config();

const JWT_SECRET = process.env.JWT_SECRET || 'botica_nova_secret';

// POST /api/auth/login
router.post('/login', async (req, res) => {
  try {
    const { nombre_usuario, password } = req.body;

    if (!nombre_usuario || !password) {
      return res.status(400).json({ success: false, message: 'Usuario y contraseña son requeridos.' });
    }

    // Buscar usuario con su rol
    const [rows] = await pool.query(
      `SELECT u.id_usuario, u.nombre_completo, u.nombre_usuario, u.password_hash, 
              u.estado_activo, r.id_rol, r.nombre_rol
       FROM usuarios u
       INNER JOIN roles r ON u.id_rol = r.id_rol
       WHERE u.nombre_usuario = ?`,
      [nombre_usuario]
    );

    if (rows.length === 0) {
      return res.status(401).json({ success: false, message: 'Credenciales incorrectas.' });
    }

    const usuario = rows[0];

    if (!usuario.estado_activo) {
      return res.status(403).json({ success: false, message: 'Tu cuenta está deshabilitada. Contacta al administrador.' });
    }

    const passwordValida = await bcrypt.compare(password, usuario.password_hash);

    if (!passwordValida) {
      return res.status(401).json({ success: false, message: 'Credenciales incorrectas.' });
    }

    const payload = {
      id_usuario: usuario.id_usuario,
      nombre_completo: usuario.nombre_completo,
      nombre_usuario: usuario.nombre_usuario,
      id_rol: usuario.id_rol,
      nombre_rol: usuario.nombre_rol,
    };

    const token = jwt.sign(payload, JWT_SECRET, { expiresIn: '8h' });

    return res.json({
      success: true,
      message: `Bienvenido, ${usuario.nombre_completo}`,
      token,
      usuario: payload,
    });

  } catch (error) {
    console.error('Error en login:', error);
    return res.status(500).json({ success: false, message: 'Error interno del servidor.' });
  }
});

// POST /api/auth/verificar - Verificar token activo
router.post('/verificar', async (req, res) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) return res.status(401).json({ success: false, message: 'No hay token.' });

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    return res.json({ success: true, usuario: decoded });
  } catch {
    return res.status(403).json({ success: false, message: 'Token inválido.' });
  }
});

module.exports = router;
