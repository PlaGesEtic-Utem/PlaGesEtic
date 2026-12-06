'use strict';
/**
 * D16 · Quién puede leer la bitácora de auditoría y con qué alcance.
 *
 * GET /auditoria no tiene un estudio en la ruta, así que no sirve requierePermiso
 * con alcance 'estudio' (exige :idEstudio). Este middleware lee el mismo permiso
 * (auditoria, leer) en security_schema.permiso y deja el alcance en req.acceso:
 *   - 'global'  (Director): toda la bitácora.
 *   - 'estudio' (Investigador): solo los eventos de los estudios donde es el
 *     responsable (estudio.id_responsable). El controlador agrega ese filtro.
 * Sin el permiso responde 403, igual que antes.
 */
const { alcanceDelPermiso } = require('../repositories/accesoRepository');
const { errores } = require('../utils/errores');

async function permisoAuditoria(req, res, next) {
  try {
    if (!req.usuario) return next(errores.noAutenticado());
    const { id_usuario: idUsuario, nombre_rol: nombreRol } = req.usuario;

    const alcance = await alcanceDelPermiso(nombreRol, 'auditoria', 'leer');
    if (!alcance) return next(errores.sinPermiso());

    req.acceso = {
      alcance,
      id_responsable: alcance === 'estudio' ? idUsuario : null,
    };
    return next();
  } catch (err) {
    return next(err);
  }
}

module.exports = { permisoAuditoria };
