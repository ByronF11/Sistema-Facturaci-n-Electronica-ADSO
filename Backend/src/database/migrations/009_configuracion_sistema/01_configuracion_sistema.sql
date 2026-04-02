CREATE TABLE IF NOT EXISTS configuracion_sistema (
  id TINYINT UNSIGNED NOT NULL PRIMARY KEY,
  nombre_empresa VARCHAR(150) NOT NULL DEFAULT 'Sistema de Facturacion',
  nit_rut VARCHAR(40) NOT NULL DEFAULT '',
  direccion VARCHAR(180) NOT NULL DEFAULT '',
  telefono VARCHAR(40) NOT NULL DEFAULT '',
  email_contacto VARCHAR(120) NOT NULL DEFAULT '',
  prefijo_factura VARCHAR(12) NOT NULL DEFAULT 'FAC',
  numero_inicial INT NOT NULL DEFAULT 1,
  resolucion_legal TEXT NULL,
  vigencia_resolucion DATE NULL,
  url_logo LONGTEXT NULL,
  pie_factura TEXT NULL,
  actualizado_en DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO configuracion_sistema (
  id, nombre_empresa, prefijo_factura, numero_inicial, resolucion_legal, pie_factura
)
VALUES (
  1,
  'Sistema de Facturacion',
  'FAC',
  1,
  'Resolucion de facturacion pendiente de configuracion.',
  'Gracias por su compra.'
)
ON DUPLICATE KEY UPDATE
  nombre_empresa = COALESCE(NULLIF(nombre_empresa, ''), VALUES(nombre_empresa)),
  prefijo_factura = COALESCE(NULLIF(prefijo_factura, ''), VALUES(prefijo_factura)),
  numero_inicial = COALESCE(numero_inicial, VALUES(numero_inicial));
