-- ============================================================
-- BOTICA NOVA - Sistema de Gestión de Botica
-- Script de Creación de Base de Datos
-- ============================================================

CREATE DATABASE IF NOT EXISTS botica_nova CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE botica_nova;

-- ============================================================
-- Tabla 1: ROLES
-- ============================================================
CREATE TABLE IF NOT EXISTS roles (
    id_rol INT PRIMARY KEY AUTO_INCREMENT,
    nombre_rol VARCHAR(50) NOT NULL,
    descripcion VARCHAR(255)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ============================================================
-- Tabla 2: USUARIOS
-- ============================================================
CREATE TABLE IF NOT EXISTS usuarios (
    id_usuario INT PRIMARY KEY AUTO_INCREMENT,
    nombre_completo VARCHAR(100) NOT NULL,
    nombre_usuario VARCHAR(50) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    id_rol INT NOT NULL,
    estado_activo BOOLEAN DEFAULT TRUE,
    fecha_creacion DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (id_rol) REFERENCES roles(id_rol)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ============================================================
-- Tabla 3: PRODUCTOS (Inventario)
-- ============================================================
CREATE TABLE IF NOT EXISTS productos (
    id_producto INT PRIMARY KEY AUTO_INCREMENT,
    codigo_barras VARCHAR(50) UNIQUE,
    nombre_producto VARCHAR(150) NOT NULL,
    descripcion TEXT,
    precio_venta DECIMAL(10,2) NOT NULL,
    stock_actual INT NOT NULL DEFAULT 0,
    stock_minimo INT NOT NULL DEFAULT 5,
    estado_activo BOOLEAN DEFAULT TRUE,
    fecha_registro DATETIME DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ============================================================
-- Tabla 4: VENTAS (Cabecera de Facturación)
-- ============================================================
CREATE TABLE IF NOT EXISTS ventas (
    id_venta INT PRIMARY KEY AUTO_INCREMENT,
    id_usuario INT NOT NULL,
    fecha_hora DATETIME DEFAULT CURRENT_TIMESTAMP,
    tipo_comprobante ENUM('Boleta','Factura') NOT NULL,
    numero_comprobante VARCHAR(20) NOT NULL UNIQUE,
    subtotal DECIMAL(10,2) NOT NULL,
    impuestos_igv DECIMAL(10,2) NOT NULL,
    total_venta DECIMAL(10,2) NOT NULL,
    FOREIGN KEY (id_usuario) REFERENCES usuarios(id_usuario)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ============================================================
-- Tabla 5: DETALLE_VENTAS (Cuerpo de Facturación)
-- ============================================================
CREATE TABLE IF NOT EXISTS detalle_ventas (
    id_detalle INT PRIMARY KEY AUTO_INCREMENT,
    id_venta INT NOT NULL,
    id_producto INT NOT NULL,
    cantidad_vendida INT NOT NULL,
    precio_unitario_venta DECIMAL(10,2) NOT NULL,
    subtotal_producto DECIMAL(10,2) NOT NULL,
    FOREIGN KEY (id_venta) REFERENCES ventas(id_venta),
    FOREIGN KEY (id_producto) REFERENCES productos(id_producto)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ============================================================
-- DATOS INICIALES
-- ============================================================

-- Roles del sistema
INSERT INTO roles (nombre_rol, descripcion) VALUES
('Administrador', 'Control total del sistema. Puede gestionar usuarios, productos y ver reportes.'),
('Cajero', 'Atención al cliente y registro de ventas. No puede modificar precios ni configuraciones.'),
('Solo Lectura', 'Puede ver stock, historial de ventas y reportes. No puede ejecutar acciones de escritura.');

-- Usuario Administrador por defecto
-- Contraseña: admin123 (hasheada con bcrypt)
INSERT INTO usuarios (nombre_completo, nombre_usuario, password_hash, id_rol, estado_activo) VALUES
('Administrador del Sistema', 'admin', '$2b$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 1, TRUE);

-- Productos de ejemplo para la botica
INSERT INTO productos (codigo_barras, nombre_producto, descripcion, precio_venta, stock_actual, stock_minimo) VALUES
('7751000001', 'Paracetamol 500mg x20 Tab', 'Analgésico y antipirético. Caja x 20 tabletas.', 3.50, 150, 20),
('7751000002', 'Ibuprofeno 400mg x10 Tab', 'Antiinflamatorio no esteroideo. Caja x 10 tabletas.', 4.20, 80, 15),
('7751000003', 'Amoxicilina 500mg x21 Cáp', 'Antibiótico de amplio espectro. Caja x 21 cápsulas.', 12.50, 45, 10),
('7751000004', 'Omeprazol 20mg x14 Cáp', 'Inhibidor de la bomba de protones. Caja x 14 cápsulas.', 8.90, 60, 12),
('7751000005', 'Vitamina C 500mg x60 Tab', 'Suplemento vitamínico. Frasco x 60 tabletas.', 15.00, 200, 30),
('7751000006', 'Loratadina 10mg x10 Tab', 'Antihistamínico. Caja x 10 tabletas.', 5.50, 70, 15),
('7751000007', 'Metformina 850mg x30 Tab', 'Antidiabético oral. Caja x 30 tabletas.', 9.80, 35, 8),
('7751000008', 'Atorvastatina 20mg x30 Tab', 'Hipolipemiante. Caja x 30 tabletas.', 22.00, 25, 5),
('7751000009', 'Suero Oral 1L', 'Solución de rehidratación oral. Frasco x 1 litro.', 4.00, 4, 10),
('7751000010', 'Alcohol Isopropílico 250ml', 'Antiséptico de uso externo. Frasco x 250ml.', 6.50, 90, 20);
