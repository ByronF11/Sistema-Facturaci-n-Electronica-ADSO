INSERT INTO configuracion (clave, valor)
SELECT 'PLAZO_PAGO_CXC', '30'
WHERE NOT EXISTS (
  SELECT 1 FROM configuracion WHERE clave = 'PLAZO_PAGO_CXC'
);
