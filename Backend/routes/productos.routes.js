const express = require('express');
const router = express.Router();
const pool = require('../db/connection');
const { verificarToken, verificarRol } = require('../middlewares/auth.middleware');

// GET /api/productos - Listar todos los productos
router.get('/', verificarToken, async (req, res) => {
  try {
    const { buscar, activos_solo } = req.query;
    let query = 'SELECT * FROM productos';
    let params = [];
    let conditions = [];

    if (activos_solo === 'true') {
      conditions.push('estado_activo = TRUE');
    }

    if (buscar) {
      conditions.push('(nombre_producto LIKE ? OR codigo_barras LIKE ?)');
      params.push(`%${buscar}%`, `%${buscar}%`);
    }

    if (conditions.length > 0) {
      query += ' WHERE ' + conditions.join(' AND ');
    }

    query += ' ORDER BY nombre_producto ASC';

    const [rows] = await pool.query(query, params);
    return res.json({ success: true, data: rows });
  } catch (error) {
    console.error('Error al listar productos:', error);
    return res.status(500).json({ success: false, message: 'Error al obtener productos.' });
  }
});

// GET /api/productos/alertas - Productos con stock bajo
router.get('/alertas/stock', verificarToken, async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT id_producto, nombre_producto, codigo_barras, stock_actual, stock_minimo,
              (stock_minimo - stock_actual) AS faltante
       FROM productos
       WHERE stock_actual <= stock_minimo AND estado_activo = TRUE
       ORDER BY faltante DESC`
    );
    return res.json({ success: true, data: rows, total: rows.length });
  } catch (error) {
    console.error('Error al obtener alertas:', error);
    return res.status(500).json({ success: false, message: 'Error al obtener alertas de stock.' });
  }
});

// GET /api/productos/:id - Obtener producto por ID
router.get('/:id', verificarToken, async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM productos WHERE id_producto = ?', [req.params.id]);
    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Producto no encontrado.' });
    }
    return res.json({ success: true, data: rows[0] });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Error al obtener producto.' });
  }
});

// POST /api/productos - Crear nuevo producto (Solo Admin)
router.post('/', verificarToken, verificarRol('Administrador'), async (req, res) => {
  try {
    const { codigo_barras, nombre_producto, descripcion, precio_venta, stock_actual, stock_minimo } = req.body;

    if (!nombre_producto || precio_venta === undefined || precio_venta === '') {
      return res.status(400).json({ success: false, message: 'Nombre y precio son requeridos.' });
    }

    if (parseFloat(precio_venta) <= 0) {
      return res.status(400).json({ success: false, message: 'El precio debe ser mayor a 0.' });
    }

    // Verificar código de barras único
    if (codigo_barras) {
      const [existente] = await pool.query('SELECT id_producto FROM productos WHERE codigo_barras = ?', [codigo_barras]);
      if (existente.length > 0) {
        return res.status(409).json({ success: false, message: 'Ya existe un producto con ese código de barras.' });
      }
    }

    const [result] = await pool.query(
      `INSERT INTO productos (codigo_barras, nombre_producto, descripcion, precio_venta, stock_actual, stock_minimo)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        codigo_barras || null,
        nombre_producto,
        descripcion || null,
        parseFloat(precio_venta),
        parseInt(stock_actual) || 0,
        parseInt(stock_minimo) || 5,
      ]
    );

    return res.status(201).json({
      success: true,
      message: 'Producto registrado exitosamente.',
      id_producto: result.insertId,
    });
  } catch (error) {
    console.error('Error al crear producto:', error);
    return res.status(500).json({ success: false, message: 'Error al crear producto.' });
  }
});

// PUT /api/productos/:id - Actualizar producto (Solo Admin)
router.put('/:id', verificarToken, verificarRol('Administrador'), async (req, res) => {
  try {
    const { id } = req.params;
    const { codigo_barras, nombre_producto, descripcion, precio_venta, stock_actual, stock_minimo, estado_activo } = req.body;

    const [existing] = await pool.query('SELECT * FROM productos WHERE id_producto = ?', [id]);
    if (existing.length === 0) {
      return res.status(404).json({ success: false, message: 'Producto no encontrado.' });
    }

    let updates = [];
    let values = [];

    if (codigo_barras !== undefined) { updates.push('codigo_barras = ?'); values.push(codigo_barras || null); }
    if (nombre_producto) { updates.push('nombre_producto = ?'); values.push(nombre_producto); }
    if (descripcion !== undefined) { updates.push('descripcion = ?'); values.push(descripcion); }
    if (precio_venta !== undefined) { updates.push('precio_venta = ?'); values.push(parseFloat(precio_venta)); }
    if (stock_actual !== undefined) { updates.push('stock_actual = ?'); values.push(parseInt(stock_actual)); }
    if (stock_minimo !== undefined) { updates.push('stock_minimo = ?'); values.push(parseInt(stock_minimo)); }
    if (estado_activo !== undefined) { updates.push('estado_activo = ?'); values.push(estado_activo); }

    if (updates.length === 0) {
      return res.status(400).json({ success: false, message: 'No hay datos para actualizar.' });
    }

    values.push(id);
    await pool.query(`UPDATE productos SET ${updates.join(', ')} WHERE id_producto = ?`, values);

    return res.json({ success: true, message: 'Producto actualizado correctamente.' });
  } catch (error) {
    console.error('Error al actualizar producto:', error);
    return res.status(500).json({ success: false, message: 'Error al actualizar producto.' });
  }
});

// IMPORTANTE: No existe endpoint DELETE por regla de negocio.
// Los productos solo pueden desactivarse (estado_activo = FALSE).

module.exports = router;
