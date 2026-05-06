const express = require('express');
const router = express.Router();
const bcrypt = require('bcrypt');
const pool = require('../db/connection');
const { verificarToken, verificarRol } = require('../middlewares/auth.middleware');
require('dotenv').config();

const BCRYPT_ROUNDS = parseInt(process.env.BCRYPT_ROUNDS) || 10;

// GET /api/usuarios - Listar todos los usuarios (Admin)
router.get('/', verificarToken, verificarRol('Administrador'), async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT u.id_usuario, u.nombre_completo, u.nombre_usuario, u.estado_activo,
              u.fecha_creacion, r.id_rol, r.nombre_rol
       FROM usuarios u
       INNER JOIN roles r ON u.id_rol = r.id_rol
       ORDER BY u.fecha_creacion DESC`
    );
    return res.json({ success: true, data: rows });
  } catch (error) {
    console.error('Error al listar usuarios:', error);
    return res.status(500).json({ success: false, message: 'Error al obtener usuarios.' });
  }
});

// POST /api/usuarios - Crear nuevo usuario (Solo Admin)
router.post('/', verificarToken, verificarRol('Administrador'), async (req, res) => {
  try {
    const { nombre_completo, nombre_usuario, password, id_rol } = req.body;

    if (!nombre_completo || !nombre_usuario || !password || !id_rol) {
      return res.status(400).json({ success: false, message: 'Todos los campos son requeridos.' });
    }

    // El Admin solo puede crear Cajeros (2) y Solo Lectura (3)
    if (id_rol === 1 || id_rol === '1') {
      return res.status(403).json({ success: false, message: 'No puedes crear otros Administradores desde esta interfaz.' });
    }

    // Verificar si el nombre_usuario ya existe
    const [existente] = await pool.query('SELECT id_usuario FROM usuarios WHERE nombre_usuario = ?', [nombre_usuario]);
    if (existente.length > 0) {
      return res.status(409).json({ success: false, message: 'El nombre de usuario ya está en uso.' });
    }

    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);

    const [result] = await pool.query(
      'INSERT INTO usuarios (nombre_completo, nombre_usuario, password_hash, id_rol) VALUES (?, ?, ?, ?)',
      [nombre_completo, nombre_usuario, passwordHash, id_rol]
    );

    return res.status(201).json({
      success: true,
      message: 'Usuario creado exitosamente.',
      id_usuario: result.insertId,
    });
  } catch (error) {
    console.error('Error al crear usuario:', error);
    return res.status(500).json({ success: false, message: 'Error al crear usuario.' });
  }
});

// PUT /api/usuarios/:id - Actualizar usuario (Solo Admin)
router.put('/:id', verificarToken, verificarRol('Administrador'), async (req, res) => {
  try {
    const { id } = req.params;
    const { nombre_completo, nombre_usuario, password, id_rol, estado_activo } = req.body;

    const [existing] = await pool.query('SELECT * FROM usuarios WHERE id_usuario = ?', [id]);
    if (existing.length === 0) {
      return res.status(404).json({ success: false, message: 'Usuario no encontrado.' });
    }

    let updates = [];
    let values = [];

    if (nombre_completo) { updates.push('nombre_completo = ?'); values.push(nombre_completo); }
    if (nombre_usuario) { updates.push('nombre_usuario = ?'); values.push(nombre_usuario); }
    if (id_rol) { updates.push('id_rol = ?'); values.push(id_rol); }
    if (estado_activo !== undefined) { updates.push('estado_activo = ?'); values.push(estado_activo); }
    if (password) {
      const newHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
      updates.push('password_hash = ?');
      values.push(newHash);
    }

    if (updates.length === 0) {
      return res.status(400).json({ success: false, message: 'No hay datos para actualizar.' });
    }

    values.push(id);
    await pool.query(`UPDATE usuarios SET ${updates.join(', ')} WHERE id_usuario = ?`, values);

    return res.json({ success: true, message: 'Usuario actualizado correctamente.' });
  } catch (error) {
    console.error('Error al actualizar usuario:', error);
    return res.status(500).json({ success: false, message: 'Error al actualizar usuario.' });
  }
});

// GET /api/usuarios/roles - Listar roles disponibles
router.get('/roles/lista', verificarToken, verificarRol('Administrador'), async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM roles WHERE id_rol != 1 ORDER BY id_rol');
    return res.json({ success: true, data: rows });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Error al obtener roles.' });
  }
});

module.exports = router;
