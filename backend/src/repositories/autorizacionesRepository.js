'use strict';
/**
 * QA-05: pedidos de autorización «ver datos personales».
 * El Investigador pide para un participante de su estudio y el Director resuelve.
 * Nunca devuelve el id de la identidad: solo el código del participante.
 */
const db = require('../config/db');

/** Estudio, identidad vigente y código de una participación. */
async function participacionConIdentidad(idParticipacion) {
  const { rows } = await db.query(
    `SELECT p.id_participacion, p.id_estudio, p.codigo_seudonimo, v.id_identidad
       FROM research_schema.participacion p
       JOIN identity_schema.vinculo_identidad v ON v.id_participante = p.id_participante
       JOIN identity_schema.identidad i ON i.id_identidad = v.id_identidad
      WHERE p.id_participacion = $1
        AND i.fecha_revocacion IS NULL AND i.fecha_eliminacion IS NULL
      LIMIT 1`,
    [idParticipacion]
  );
  return rows[0] || null;
}

/** ¿Es responsable vigente del estudio (membresía con puede_modificar)? */
async function esResponsable(idUsuario, idEstudio) {
  const { rows } = await db.query(
    `SELECT 1 FROM security_schema.membresia_estudio
      WHERE id_usuario = $1 AND id_estudio = $2 AND puede_modificar = true
        AND fecha_inicio <= CURRENT_DATE
        AND (fecha_fin IS NULL OR fecha_fin >= CURRENT_DATE)
      LIMIT 1`,
    [idUsuario, idEstudio]
  );
  return rows.length > 0;
}

/** ¿Ya hay un pedido pendiente o una autorización vigente para esa persona? */
async function hayPedidoAbierto(idUsuario, idEstudio, idIdentidad) {
  const { rows } = await db.query(
    `SELECT estado FROM security_schema.autorizacion
      WHERE id_usuario = $1 AND id_estudio = $2 AND tipo = 'ver_identidad'
        AND id_registro_objetivo = $3
        AND (estado = 'pendiente' OR (estado = 'aprobada' AND fecha_vencimiento > now()))
      LIMIT 1`,
    [idUsuario, idEstudio, idIdentidad]
  );
  return rows[0] ? rows[0].estado : null;
}

async function crear(f) {
  const { rows } = await db.query(
    `INSERT INTO security_schema.autorizacion
       (id_usuario, id_estudio, tipo, recurso, id_registro_objetivo, motivo, estado,
        fecha_solicitud, fecha_vencimiento)
     VALUES ($1, $2, 'ver_identidad', 'identidad', $3, $4, 'pendiente', now(),
             ($5::date + time '23:59:59'))
     RETURNING id_autorizacion`,
    [f.id_usuario, f.id_estudio, f.id_identidad, f.motivo, f.fecha_vencimiento]
  );
  return rows[0].id_autorizacion;
}

const COLUMNAS = `
  a.id_autorizacion, a.tipo, a.motivo,
  CASE WHEN a.estado IN ('pendiente', 'aprobada') AND a.fecha_vencimiento <= now() THEN 'vencida' ELSE a.estado END AS estado,
  a.fecha_solicitud, a.fecha_resolucion, a.fecha_vencimiento,
  a.id_usuario AS id_solicitante, us.nombre AS solicitante, us.correo AS correo_solicitante,
  ua.nombre AS autorizador,
  e.id_estudio, e.codigo_estudio,
  p.id_participacion, p.codigo_seudonimo`;

const DESDE = `
  FROM security_schema.autorizacion a
  JOIN security_schema.usuario us ON us.id_usuario = a.id_usuario
  LEFT JOIN security_schema.usuario ua ON ua.id_usuario = a.id_autorizador
  JOIN research_schema.estudio e ON e.id_estudio = a.id_estudio
  LEFT JOIN identity_schema.vinculo_identidad v ON v.id_identidad = a.id_registro_objetivo
  LEFT JOIN research_schema.participacion p
    ON p.id_participante = v.id_participante AND p.id_estudio = a.id_estudio`;

/** Lista pedidos. idUsuario = null → todos (Director). estado = null → todos los estados. */
async function listar({ idUsuario = null, estado = null }) {
  const { rows } = await db.query(
    `SELECT DISTINCT ON (a.id_autorizacion) ${COLUMNAS} ${DESDE}
      WHERE a.tipo = 'ver_identidad'
        AND ($1::uuid IS NULL OR a.id_usuario = $1::uuid)
        AND ($2::varchar IS NULL OR
             (CASE WHEN a.estado IN ('pendiente', 'aprobada') AND a.fecha_vencimiento <= now() THEN 'vencida' ELSE a.estado END) = $2::varchar)
      ORDER BY a.id_autorizacion, p.fecha_inicio DESC NULLS LAST`,
    [idUsuario, estado]
  );
  return rows.sort((x, y) => new Date(y.fecha_solicitud) - new Date(x.fecha_solicitud));
}

/** Bloquea el pedido para resolverlo sin carreras. */
async function obtenerParaResolver(c, idAutorizacion) {
  const { rows } = await c.query(
    `SELECT id_autorizacion, id_usuario, id_estudio, estado, fecha_vencimiento,
            fecha_vencimiento <= now() AS vencido
       FROM security_schema.autorizacion
      WHERE id_autorizacion = $1
      FOR UPDATE`,
    [idAutorizacion]
  );
  return rows[0] || null;
}

async function resolver(c, idAutorizacion, estado, idAutorizador) {
  await c.query(
    `UPDATE security_schema.autorizacion
        SET estado = $2, id_autorizador = $3, fecha_resolucion = now()
      WHERE id_autorizacion = $1`,
    [idAutorizacion, estado, idAutorizador]
  );
}

module.exports = {
  participacionConIdentidad, esResponsable, hayPedidoAbierto, crear,
  listar, obtenerParaResolver, resolver,
};
