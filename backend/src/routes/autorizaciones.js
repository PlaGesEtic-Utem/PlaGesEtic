'use strict';
/**
 * QA-05 · Autorizaciones «ver datos personales».
 *   POST  /autorizaciones                 → el Investigador responsable pide
 *   GET   /autorizaciones?estado=…        → el Director ve todas; el Investigador, las suyas
 *   PATCH /autorizaciones/:idAutorizacion → el Director aprueba o rechaza
 * Las reglas de rol se repiten en el servicio.
 */
const { Router } = require('express');
const { requierePermiso } = require('../middlewares/controlAcceso');
const { marcarAuditoria } = require('../middlewares/auditoria');
const c = require('../controllers/autorizacionesController');

module.exports = () => {
  const r = Router();
  r.post('/', marcarAuditoria('autorizacion', 'crear'),
    requierePermiso({ recurso: 'autorizacion', accion: 'crear' }), c.pedir);
  r.get('/', marcarAuditoria('autorizacion', 'leer'), c.listar);
  r.patch('/:idAutorizacion', marcarAuditoria('autorizacion', 'aprobar'),
    requierePermiso({ recurso: 'autorizacion', accion: 'aprobar' }), c.resolver);
  return r;
};
