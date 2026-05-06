const express = require('express');
const router = express.Router();
const pool = require('../db/connection');
const { verificarToken, verificarRol } = require('../middlewares/auth.middleware');

// Función para generar número de comprobante único
const generarNumeroComprobante = async (tipo) => {
  const prefijo = tipo === 'Boleta' ? 'B001' : 'F001';
  const [rows] = await pool.query(
    `SELECT COUNT(*) as total FROM ventas WHERE tipo_comprobante = ?`,
    [tipo]
  );
  const numero = (rows[0].total + 1).toString().padStart(8, '0');
  return `${prefijo}-${numero}`;
};

// GET /api/ventas - Listar ventas (Admin y Solo Lectura pueden ver todo, Cajero solo las suyas)
router.get('/', verificarToken, async (req, res) => {
  try {
    const { desde, hasta, id_usuario, tipo_comprobante, limit = 50, offset = 0 } = req.query;
    
    let query = `
      SELECT v.id_venta, v.fecha_hora, v.tipo_comprobante, v.numero_comprobante,
             v.subtotal, v.impuestos_igv, v.total_venta,
             u.nombre_completo AS cajero
      FROM ventas v
      INNER JOIN usuarios u ON v.id_usuario = u.id_usuario
      WHERE 1=1
    `;
    let params = [];

    // El Cajero solo puede ver sus propias ventas
    if (req.usuario.nombre_rol === 'Cajero') {
      query += ' AND v.id_usuario = ?';
      params.push(req.usuario.id_usuario);
    } else if (id_usuario) {
      query += ' AND v.id_usuario = ?';
      params.push(id_usuario);
    }

    if (desde) { query += ' AND DATE(v.fecha_hora) >= ?'; params.push(desde); }
    if (hasta) { query += ' AND DATE(v.fecha_hora) <= ?'; params.push(hasta); }
    if (tipo_comprobante) { query += ' AND v.tipo_comprobante = ?'; params.push(tipo_comprobante); }

    query += ' ORDER BY v.fecha_hora DESC LIMIT ? OFFSET ?';
    params.push(parseInt(limit), parseInt(offset));

    const [rows] = await pool.query(query, params);
    return res.json({ success: true, data: rows });
  } catch (error) {
    console.error('Error al listar ventas:', error);
    return res.status(500).json({ success: false, message: 'Error al obtener ventas.' });
  }
});

// GET /api/ventas/:id - Detalle completo de una venta
router.get('/:id', verificarToken, async (req, res) => {
  try {
    const { id } = req.params;

    const [venta] = await pool.query(
      `SELECT v.*, u.nombre_completo AS cajero
       FROM ventas v INNER JOIN usuarios u ON v.id_usuario = u.id_usuario
       WHERE v.id_venta = ?`,
      [id]
    );

    if (venta.length === 0) {
      return res.status(404).json({ success: false, message: 'Venta no encontrada.' });
    }

    const [detalle] = await pool.query(
      `SELECT dv.*, p.nombre_producto, p.codigo_barras
       FROM detalle_ventas dv
       INNER JOIN productos p ON dv.id_producto = p.id_producto
       WHERE dv.id_venta = ?`,
      [id]
    );

    return res.json({
      success: true,
      data: {
        ...venta[0],
        detalle,
      }
    });
  } catch (error) {
    console.error('Error al obtener venta:', error);
    return res.status(500).json({ success: false, message: 'Error al obtener venta.' });
  }
});

// POST /api/ventas - Registrar nueva venta (Solo Cajero y Admin)
router.post('/', verificarToken, verificarRol('Administrador', 'Cajero'), async (req, res) => {
  const conn = await pool.getConnection();
  
  try {
    const { tipo_comprobante, items } = req.body;
    const id_usuario = req.usuario.id_usuario;

    // Validaciones
    if (!tipo_comprobante || !['Boleta', 'Factura'].includes(tipo_comprobante)) {
      conn.release();
      return res.status(400).json({ success: false, message: 'Tipo de comprobante inválido. Use "Boleta" o "Factura".' });
    }

    if (!items || !Array.isArray(items) || items.length === 0) {
      conn.release();
      return res.status(400).json({ success: false, message: 'Debe incluir al menos un producto en la venta.' });
    }

    // Iniciar transacción
    await conn.beginTransaction();

    let subtotal = 0;
    const itemsValidados = [];

    // Validar stock de todos los productos
    for (const item of items) {
      if (!item.id_producto || !item.cantidad || item.cantidad <= 0) {
        await conn.rollback();
        conn.release();
        return res.status(400).json({ success: false, message: 'Cada item debe tener id_producto y cantidad válida.' });
      }

      const [producto] = await conn.query(
        'SELECT * FROM productos WHERE id_producto = ? AND estado_activo = TRUE',
        [item.id_producto]
      );

      if (producto.length === 0) {
        await conn.rollback();
        conn.release();
        return res.status(404).json({ success: false, message: `Producto ID ${item.id_producto} no encontrado o inactivo.` });
      }

      const prod = producto[0];

      if (prod.stock_actual < item.cantidad) {
        await conn.rollback();
        conn.release();
        return res.status(400).json({
          success: false,
          message: `Stock insuficiente para "${prod.nombre_producto}". Stock disponible: ${prod.stock_actual}.`
        });
      }

      const subtotalItem = prod.precio_venta * item.cantidad;
      subtotal += subtotalItem;

      itemsValidados.push({
        id_producto: prod.id_producto,
        nombre: prod.nombre_producto,
        cantidad: item.cantidad,
        precio_unitario: prod.precio_venta,
        subtotal_item: subtotalItem,
      });
    }

    // Calcular totales con IGV (18%)
    const igv = parseFloat((subtotal * 0.18).toFixed(2));
    const total = parseFloat((subtotal + igv).toFixed(2));
    subtotal = parseFloat(subtotal.toFixed(2));

    // Generar número de comprobante
    const numero_comprobante = await generarNumeroComprobante(tipo_comprobante);

    // Insertar cabecera de venta
    const [ventaResult] = await conn.query(
      `INSERT INTO ventas (id_usuario, tipo_comprobante, numero_comprobante, subtotal, impuestos_igv, total_venta)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [id_usuario, tipo_comprobante, numero_comprobante, subtotal, igv, total]
    );

    const id_venta = ventaResult.insertId;

    // Insertar detalle y actualizar stock
    for (const item of itemsValidados) {
      // Insertar detalle
      await conn.query(
        `INSERT INTO detalle_ventas (id_venta, id_producto, cantidad_vendida, precio_unitario_venta, subtotal_producto)
         VALUES (?, ?, ?, ?, ?)`,
        [id_venta, item.id_producto, item.cantidad, item.precio_unitario, item.subtotal_item]
      );

      // Descontar stock
      await conn.query(
        'UPDATE productos SET stock_actual = stock_actual - ? WHERE id_producto = ?',
        [item.cantidad, item.id_producto]
      );
    }

    await conn.commit();
    conn.release();

    return res.status(201).json({
      success: true,
      message: 'Venta registrada exitosamente.',
      data: {
        id_venta,
        numero_comprobante,
        tipo_comprobante,
        subtotal,
        igv,
        total,
        items: itemsValidados,
      }
    });

  } catch (error) {
    await conn.rollback();
    conn.release();
    console.error('Error al registrar venta:', error);
    return res.status(500).json({ success: false, message: 'Error al registrar venta. La operación fue cancelada.' });
  }
});

// GET /api/ventas/reportes/resumen - Resumen de ventas para dashboard
router.get('/reportes/resumen', verificarToken, verificarRol('Administrador', 'Solo Lectura'), async (req, res) => {
  try {
    const [hoy] = await pool.query(
      `SELECT COUNT(*) as total_ventas, COALESCE(SUM(total_venta), 0) as ingresos_hoy
       FROM ventas WHERE DATE(fecha_hora) = CURDATE()`
    );

    const [semana] = await pool.query(
      `SELECT COUNT(*) as total_ventas, COALESCE(SUM(total_venta), 0) as ingresos
       FROM ventas WHERE fecha_hora >= DATE_SUB(NOW(), INTERVAL 7 DAY)`
    );

    const [mes] = await pool.query(
      `SELECT COUNT(*) as total_ventas, COALESCE(SUM(total_venta), 0) as ingresos
       FROM ventas WHERE MONTH(fecha_hora) = MONTH(NOW()) AND YEAR(fecha_hora) = YEAR(NOW())`
    );

    const [top_productos] = await pool.query(
      `SELECT p.nombre_producto, SUM(dv.cantidad_vendida) as total_vendido,
              SUM(dv.subtotal_producto) as ingreso_total
       FROM detalle_ventas dv
       INNER JOIN productos p ON dv.id_producto = p.id_producto
       WHERE dv.id_venta IN (SELECT id_venta FROM ventas WHERE MONTH(fecha_hora) = MONTH(NOW()))
       GROUP BY p.id_producto ORDER BY total_vendido DESC LIMIT 5`
    );

    return res.json({
      success: true,
      data: {
        hoy: hoy[0],
        semana: semana[0],
        mes: mes[0],
        top_productos,
      }
    });
  } catch (error) {
    console.error('Error en reporte resumen:', error);
    return res.status(500).json({ success: false, message: 'Error al obtener reporte.' });
  }
});

module.exports = router;
