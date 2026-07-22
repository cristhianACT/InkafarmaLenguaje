-- ============================================================
-- Esquema PostgreSQL - Sistema de Gestión de Inventario Inkafarma
-- ============================================================
-- Este script es OPCIONAL. Si solo quieres probar el sistema, no lo
-- necesitas: por defecto el proyecto usa SQLite y las tablas se crean
-- automáticamente al ejecutar `python seed.py`.
--
-- Si prefieres PostgreSQL:
--   1. Crea la base de datos:  createdb inkafarma_db
--   2. Define en tu archivo .env:
--        DATABASE_URL=postgresql://usuario:password@localhost:5432/inkafarma_db
--   3. Instala el driver:  pip install psycopg2-binary
--   4. Ejecuta:  python seed.py   (SQLAlchemy crea las tablas automáticamente)
--
-- Este script se entrega como referencia del modelo relacional equivalente.
-- ============================================================

CREATE TABLE roles (
    id SERIAL PRIMARY KEY,
    nombre VARCHAR(50) UNIQUE NOT NULL,
    descripcion VARCHAR(200)
);

CREATE TABLE usuarios (
    id SERIAL PRIMARY KEY,
    nombre VARCHAR(120) NOT NULL,
    email VARCHAR(120) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    rol_id INTEGER NOT NULL REFERENCES roles(id),
    activo BOOLEAN DEFAULT TRUE,
    fecha_registro TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    -- Protección contra fuerza bruta en el login (ver auth/routes.py)
    intentos_fallidos INTEGER DEFAULT 0,
    bloqueado_hasta TIMESTAMP
);

-- Códigos de verificación de 6 dígitos para "olvidé mi contraseña"
-- (se envían por correo, expiran a los 15 minutos o al primer uso)
CREATE TABLE codigos_recuperacion (
    id SERIAL PRIMARY KEY,
    usuario_id INTEGER NOT NULL REFERENCES usuarios(id),
    codigo VARCHAR(6) NOT NULL,
    creado TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    expira TIMESTAMP NOT NULL,
    usado BOOLEAN DEFAULT FALSE
);

CREATE TABLE laboratorios (
    id SERIAL PRIMARY KEY,
    nombre VARCHAR(150) NOT NULL,
    ruc VARCHAR(20),
    telefono VARCHAR(30),
    email VARCHAR(120),
    direccion VARCHAR(255),
    activo BOOLEAN DEFAULT TRUE
);

CREATE TABLE medicamentos (
    id SERIAL PRIMARY KEY,
    codigo VARCHAR(30) UNIQUE NOT NULL,
    nombre VARCHAR(150) NOT NULL,
    laboratorio_id INTEGER NOT NULL REFERENCES laboratorios(id),
    categoria VARCHAR(80),
    presentacion VARCHAR(80),
    unidad_medida VARCHAR(30),
    precio_compra FLOAT DEFAULT 0,
    precio_venta FLOAT DEFAULT 0,
    requiere_receta BOOLEAN DEFAULT FALSE,
    stock_minimo INTEGER DEFAULT 10,
    activo BOOLEAN DEFAULT TRUE
);

CREATE TABLE lotes (
    id SERIAL PRIMARY KEY,
    medicamento_id INTEGER NOT NULL REFERENCES medicamentos(id),
    numero_lote VARCHAR(50) NOT NULL,
    fecha_fabricacion DATE,
    fecha_vencimiento DATE NOT NULL,
    cantidad_inicial INTEGER NOT NULL,
    cantidad_actual INTEGER NOT NULL,
    precio_compra_unitario FLOAT DEFAULT 0,
    fecha_registro TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE compras (
    id SERIAL PRIMARY KEY,
    numero_compra VARCHAR(30) UNIQUE NOT NULL,
    laboratorio_id INTEGER NOT NULL REFERENCES laboratorios(id),
    usuario_id INTEGER NOT NULL REFERENCES usuarios(id),
    fecha TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    total FLOAT DEFAULT 0,
    -- 'Completada' o 'Anulada' (ver POST /api/compras/<id>/anular)
    estado VARCHAR(30) DEFAULT 'Completada'
);

CREATE TABLE detalle_compras (
    id SERIAL PRIMARY KEY,
    compra_id INTEGER NOT NULL REFERENCES compras(id) ON DELETE CASCADE,
    medicamento_id INTEGER NOT NULL REFERENCES medicamentos(id),
    lote_id INTEGER REFERENCES lotes(id),
    cantidad INTEGER NOT NULL,
    precio_unitario FLOAT NOT NULL,
    subtotal FLOAT NOT NULL
);

CREATE TABLE ventas (
    id SERIAL PRIMARY KEY,
    numero_venta VARCHAR(30) UNIQUE NOT NULL,
    usuario_id INTEGER NOT NULL REFERENCES usuarios(id),
    cliente_nombre VARCHAR(150) DEFAULT 'Cliente Varios',
    cliente_dni VARCHAR(20),
    cliente_email VARCHAR(120),
    fecha TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    descuento FLOAT DEFAULT 0,
    total FLOAT DEFAULT 0,
    metodo_pago VARCHAR(30) DEFAULT 'Efectivo',
    estado VARCHAR(30) DEFAULT 'Completada'
);

CREATE TABLE detalle_ventas (
    id SERIAL PRIMARY KEY,
    venta_id INTEGER NOT NULL REFERENCES ventas(id) ON DELETE CASCADE,
    medicamento_id INTEGER NOT NULL REFERENCES medicamentos(id),
    lote_id INTEGER REFERENCES lotes(id),
    cantidad INTEGER NOT NULL,
    precio_unitario FLOAT NOT NULL,
    subtotal FLOAT NOT NULL,
    -- Obligatorio cuando el medicamento tiene requiere_receta = TRUE
    numero_receta VARCHAR(50)
);

-- Historial de auditoría: quién hizo qué acción, sobre qué entidad y cuándo
-- (se llena desde registrar_auditoria(), ver api/auditoria.py)
CREATE TABLE registro_auditoria (
    id SERIAL PRIMARY KEY,
    usuario_id INTEGER REFERENCES usuarios(id),
    accion VARCHAR(30) NOT NULL,
    entidad VARCHAR(50) NOT NULL,
    entidad_id INTEGER,
    detalle VARCHAR(255),
    fecha TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
