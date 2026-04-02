const { validationResult } = require('express-validator');
const { createValidator, addDetalleValidator } = require('../../../src/modules/factura/factura.validator');

async function validate(chains, body) {
  const req = { body };
  for (const chain of chains) {
    await chain.run(req);
  }
  const result = validationResult(req);
  return result.array();
}

describe('modules/factura.validator', () => {
  describe('createValidator', () => {
    it('valida correctamente datos validos', async () => {
      const errors = await validate(createValidator, { cliente_id: 1 });
      expect(errors).toHaveLength(0);
    });

    it('falla cuando cliente_id no existe', async () => {
      const errors = await validate(createValidator, {});
      expect(errors.some((err) => err.path === 'cliente_id')).toBe(true);
    });
  });

  describe('addDetalleValidator', () => {
    const validPayload = {
      producto_id: 1,
      almacen_id: 1,
      cantidad: 2
    };

    it('valida payload correcto', async () => {
      const errors = await validate(addDetalleValidator, validPayload);
      expect(errors).toHaveLength(0);
    });

    it('falla si cantidad es 0', async () => {
      const errors = await validate(addDetalleValidator, { ...validPayload, cantidad: 0 });
      expect(errors.some((err) => err.path === 'cantidad')).toBe(true);
    });
  });
});
