'use strict';
/**
 * Rutas de estudios (Actividad 45 · jueves 8). Se montan dentro de las rutas protegidas,
 * así que ya pasaron por auditoría y autenticación. Cada una declara su permiso y su acción auditada.
 */
const { Router } = require('express');
const { requierePermiso } = require('../middlewares/controlAcceso');
const { alcanceDelPermiso } = require('../repositories/accesoRepository');
const { marcarAuditoria } = require('../middlewares/auditoria');
const c = require('../controllers/estudiosController');

module.exports = () => {
  const r = Router();

  // Crear: Investigador y Director (permiso 'estudio/crear', alcance global).
  r.post('/', marcarAuditoria('estudio', 'crear'),
    requierePermiso({ recurso: 'estudio', accion: 'crear' }), c.crear);

  // Listar: cualquier usuario con sesión. El servicio filtra: alcance global ve todos; el resto, solo sus membresías.
  r.get('/', marcarAuditoria('estudio', 'leer'), c.listar);

  // H-20: exponer solo la capacidad de carga del usuario autenticado, nunca la de terceros.
  r.get('/:idEstudio/permisos-actuales', marcarAuditoria('estudio', 'leer'),
    requierePermiso({ recurso: 'estudio', accion: 'leer', permisoEstudio: 'puede_consultar' }),
    async (req, res, next) => {
      try {
        // Misma matriz RBAC que el POST de documentos, no solo el rol o la membresía.
        const alcance = await alcanceDelPermiso(
          req.usuario.nombre_rol, 'documento_consentimiento', 'crear'
        );
        const puedeCargar = alcance === 'global' ||
          (alcance === 'estudio' &&
           req.acceso?.via === 'membresia' &&
           req.acceso?.permisos?.puede_cargar === true);
        res.set('Cache-Control', 'no-store');
        return res.json({ puede_cargar: puedeCargar });
      } catch (err) {
        return next(err);
      }
    });

  // Ver detalle: membresía con puede_consultar (o alcance global).
  r.get('/:idEstudio', marcarAuditoria('estudio', 'leer'),
    requierePermiso({ recurso: 'estudio', accion: 'leer', permisoEstudio: 'puede_consultar' }), c.obtener);

  // Editar y activar: membresía con puede_modificar (responsable) o alcance global (Director).
  r.patch('/:idEstudio', marcarAuditoria('estudio', 'actualizar'),
    requierePermiso({ recurso: 'estudio', accion: 'actualizar', permisoEstudio: 'puede_modificar' }), c.actualizar);
  r.post('/:idEstudio/activar', marcarAuditoria('estudio', 'actualizar'),
    requierePermiso({ recurso: 'estudio', accion: 'actualizar', permisoEstudio: 'puede_modificar' }), c.activar);
  r.post('/:idEstudio/cerrar', marcarAuditoria('estudio', 'actualizar'),
    requierePermiso({ recurso: 'estudio', accion: 'actualizar' }), c.cerrar);

  return r;
};
