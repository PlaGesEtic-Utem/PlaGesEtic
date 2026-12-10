'use strict';
/**
 * MIDDLEWARE · ESTUDIO DE UNA PARTICIPACIÓN
 * Las rutas de consentimientos cuelgan de /participaciones/:idParticipacion/..., pero el control de acceso
 * decide por estudio. Este middleware obtiene el estudio de la participación y lo deja en
 * req.params.idEstudio, que es lo que lee requierePermiso.
 *
 * Uso: debe ir ANTES de requierePermiso en la ruta:
 *   router.get('/:idParticipacion/consentimientos', resolverEstudioDeParticipacion,
 *     requierePermiso({ recurso: 'consentimiento', accion: 'leer', permisoEstudio: 'puede_consultar' }), ...)
 * SI FALLA: 400 si el id está mal formado; 404 si la participación no existe.
 */
const { estudioDeParticipacion } = require('../repositories/accesoRepository');
const db = require('../config/db');
const { errores } = require('../utils/errores');

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function resolverEstudioDeParticipacion(req, res, next) {
  try {
    const id = req.params && req.params.idParticipacion;
    if (!id || !UUID_RE.test(id)) {
      return next(errores.solicitudInvalida('El identificador de la participación no es válido.'));
    }
    const idEstudio = await estudioDeParticipacion(id);
    if (!idEstudio) return next(errores.noEncontrado('La participación no existe.'));
    req.params.idEstudio = idEstudio;
    if (req.auditoria) req.auditoria.id_estudio = idEstudio;
    return next();
  } catch (err) {
    return next(err);
  }
}

/**
 * QA-05: desenmascarar desde la ficha. El Investigador no conoce el UX Lab ID (la página nunca lo
 * recibe), así que se busca aquí y se deja donde lo espera accesoDesenmascarar: en req.params.ux_lab_id
 * y en req.body.id_estudio. Las reglas de acceso, la justificación y la bitácora son las mismas.
 */
async function resolverIdentidadDeParticipacion(req, res, next) {
  try {
    const id = req.params && req.params.idParticipacion;
    if (!id || !UUID_RE.test(id)) {
      return next(errores.solicitudInvalida('El identificador de la participación no es válido.'));
    }
    const { rows } = await db.query(
      `SELECT p.id_estudio, i.ux_lab_id
         FROM research_schema.participacion p
         JOIN identity_schema.vinculo_identidad v ON v.id_participante = p.id_participante
         JOIN identity_schema.identidad i ON i.id_identidad = v.id_identidad
        WHERE p.id_participacion = $1
          AND i.fecha_revocacion IS NULL AND i.fecha_eliminacion IS NULL
        LIMIT 1`,
      [id]
    );
    if (!rows[0]) return next(errores.noEncontrado('El participante no tiene datos personales vigentes.'));
    req.params.ux_lab_id = rows[0].ux_lab_id;
    req.body = { ...(req.body || {}), id_estudio: rows[0].id_estudio };
    if (req.auditoria) req.auditoria.id_estudio = rows[0].id_estudio;
    return next();
  } catch (err) {
    return next(err);
  }
}

module.exports = { resolverEstudioDeParticipacion, resolverIdentidadDeParticipacion };
