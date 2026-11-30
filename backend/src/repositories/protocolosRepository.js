'use strict';

/**
    * Acceso a ethics_schema.protocolo_version (Aprobaciones del comite de etica, D27).
    * Nunca devuelve la ruta del archivo de evidencia.
    */
    const db = require('../config/db');

    const COLUMNAS = `id_protocolo, version, estado_cec, codigo_aprobacion_cec,
    fecha_aprobacion_cec, fecha_vencimiento_cec, documento_hash, fecha_registro`;

    async function crear(f)
    {
        const { rows} = await db.query(
         `INSERT INTO ethics_schema.protocolo_version
       (id_estudio, version, documento_ruta, documento_hash, estado_cec, codigo_aprobacion_cec,
        fecha_aprobacion_cec, fecha_vencimiento_cec, id_usuario_registro, fecha_registro)
     VALUES ($1, $2, $3, $4, 'aprobado', $5, $6, $7, $8, now())
     RETURNING ${COLUMNAS}`,
    [f.id_estudio, f.version, f.ruta, f.hash, f.codigo, f.fecha_aprobacion, f.fecha_vencimiento, f.id_usuario]);
    return rows[0];
        }
       
    async function listarPorEstudio(idEstudio) {
  const { rows } = await db.query(
    `SELECT ${COLUMNAS} FROM ethics_schema.protocolo_version
      WHERE id_estudio = $1 ORDER BY fecha_registro DESC`, [idEstudio]);
  return rows;
}

module.exports = { crear, listarPorEstudio };