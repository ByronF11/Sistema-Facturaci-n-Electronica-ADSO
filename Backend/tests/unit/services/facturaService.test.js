const facturaService = require('../../../src/modules/factura/factura.service');
const { NotFoundError, ConflictError } = require('../../../src/utils/AppError');

jest.mock('../../../src/modules/factura/factura.repository');
jest.mock('../../../src/utils/auditLogger', () => ({
  registrar: jest.fn().mockResolvedValue(undefined)
}));
jest.mock('../../../src/config/database', () => ({
  getConnection: jest.fn()
}));

const facturaRepo = require('../../../src/modules/factura/factura.repository');
const db = require('../../../src/config/database');

function buildConnection() {
  return {
    beginTransaction: jest.fn().mockResolvedValue(undefined),
    commit: jest.fn().mockResolvedValue(undefined),
    rollback: jest.fn().mockResolvedValue(undefined),
    execute: jest.fn().mockResolvedValue([[]]),
    release: jest.fn()
  };
}

describe('modules/factura.service', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('findById', () => {
    it('retorna factura con detalles', async () => {
      facturaRepo.findById.mockResolvedValueOnce({ id: 1, estado: 'BORRADOR' });
      facturaRepo.findDetalles.mockResolvedValueOnce([{ id: 10 }]);

      const result = await facturaService.findById(1);

      expect(result.id).toBe(1);
      expect(result.detalles).toHaveLength(1);
    });

    it('lanza NotFoundError si no existe', async () => {
      facturaRepo.findById.mockResolvedValueOnce(null);
      await expect(facturaService.findById(999)).rejects.toBeInstanceOf(NotFoundError);
    });
  });

  describe('create', () => {
    it('crea factura en BORRADOR', async () => {
      facturaRepo.create.mockResolvedValueOnce(100);
      facturaRepo.findById.mockResolvedValueOnce({ id: 100, estado: 'BORRADOR' });

      const result = await facturaService.create(1, 9);

      expect(result).toEqual({ id: 100, estado: 'BORRADOR' });
      expect(facturaRepo.create).toHaveBeenCalledWith(1, 9);
    });
  });

  describe('addDetalle', () => {
    it('lanza ConflictError cuando factura no esta en BORRADOR', async () => {
      facturaRepo.findById.mockResolvedValueOnce({ id: 1, estado: 'CONFIRMADA' });

      await expect(
        facturaService.addDetalle(1, { producto_id: 2, almacen_id: 1, cantidad: 3 }, 5)
      ).rejects.toBeInstanceOf(ConflictError);
    });

    it('agrega detalle y retorna factura actualizada', async () => {
      const connection = buildConnection();
      db.getConnection.mockResolvedValueOnce(connection);

      facturaRepo.findById
        .mockResolvedValueOnce({ id: 1, estado: 'BORRADOR' })
        .mockResolvedValueOnce({ id: 1, estado: 'BORRADOR', total: 300 });
      facturaRepo.addDetalle.mockResolvedValueOnce(55);
      facturaRepo.findDetalles.mockResolvedValueOnce([{ id: 55 }]);

      const result = await facturaService.addDetalle(
        1,
        { producto_id: 2, almacen_id: 1, cantidad: 3 },
        5
      );

      expect(connection.beginTransaction).toHaveBeenCalled();
      expect(connection.commit).toHaveBeenCalled();
      expect(result.detalles).toHaveLength(1);
      expect(connection.release).toHaveBeenCalled();
    });
  });

  describe('confirmar', () => {
    it('confirma factura BORRADOR con detalles', async () => {
      facturaRepo.findById
        .mockResolvedValueOnce({ id: 1, estado: 'BORRADOR', total: 1000 })
        .mockResolvedValueOnce({ id: 1, estado: 'CONFIRMADA', total: 1000 });
      facturaRepo.findDetalles.mockResolvedValueOnce([{ id: 1 }]);

      const result = await facturaService.confirmar(1, 2);

      expect(facturaRepo.updateEstado).toHaveBeenCalledWith(1, 'CONFIRMADA');
      expect(result.estado).toBe('CONFIRMADA');
    });

    it('lanza ConflictError si no tiene detalles', async () => {
      facturaRepo.findById.mockResolvedValueOnce({ id: 1, estado: 'BORRADOR', total: 0 });
      facturaRepo.findDetalles.mockResolvedValueOnce([]);

      await expect(facturaService.confirmar(1, 2)).rejects.toBeInstanceOf(ConflictError);
    });
  });

  describe('anular', () => {
    it('anula factura BORRADOR', async () => {
      const connection = buildConnection();
      db.getConnection.mockResolvedValueOnce(connection);

      facturaRepo.findById
        .mockResolvedValueOnce({ id: 1, estado: 'BORRADOR', total: 100 })
        .mockResolvedValueOnce({ id: 1, estado: 'ANULADA', total: 100 });
      facturaRepo.anularFacturaWithConnection.mockResolvedValueOnce({ ok: true });

      const result = await facturaService.anular(1, null, 8, 'ADMIN');

      expect(connection.beginTransaction).toHaveBeenCalled();
      expect(connection.commit).toHaveBeenCalled();
      expect(result.estado).toBe('ANULADA');
      expect(connection.release).toHaveBeenCalled();
    });

    it('lanza NotFoundError cuando la factura no existe', async () => {
      facturaRepo.findById.mockResolvedValueOnce(null);
      await expect(facturaService.anular(99, 8)).rejects.toBeInstanceOf(NotFoundError);
    });
  });
});
