'use strict';
/**
 * Aprobaciones del Comité de Ética de un estudio (D27). Se montan en /estudios/:idEstudio/protocolos.
 *  - Listar: membresía con puede_consultar (o alcance global).
 *  - Registrar: Investigador con puede_modificar en el estudio. Multipart, campo «evidencia» (PDF, JPEG o PNG).
 */
const { Router } = require('express');
const { requierePermiso } = require('../middlewares/controlAcceso');
const { marcarAuditoria } = require('../middlewares/auditoria');
const { subirEvidencia } = require('../middlewares/subidaArchivo');
const c = require('../controllers/protocolosController');

module.exports = () => {
  const r = Router({ mergeParams: true });

  r.get('/', marcarAuditoria('protocolo', 'leer'),
    requierePermiso({ recurso: 'protocolo', accion: 'leer', permisoEstudio: 'puede_consultar' }), c.listar);

  r.post('/', marcarAuditoria('protocolo', 'crear'),
    // 'actualizar': lo tienen el Investigador responsable (con puede_modificar) y el Director (global),
    // tal como dice la matriz de permisos («registrar la aprobación del CEC»).
    requierePermiso({ recurso: 'protocolo', accion: 'actualizar', permisoEstudio: 'puede_modificar' }),
    subirEvidencia, c.registrar);

  return r;
};