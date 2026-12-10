'use strict';
/**
 * Membresías de un estudio (Actividad 73). Las da y las revoca quien tiene puede_modificar
 * en el estudio (el responsable); el Director solo las consulta, según la tabla permiso.
 *  - Director y Soporte no reciben membresías: el Director ya ve todo y Soporte no ve datos de estudios.
 *  - Toda membresía incluye puede_consultar.
 *  - Si la cuenta tiene fecha de término, la membresía no puede durar más que la cuenta.
 *  - El responsable del estudio no puede perder su propia membresía.
 * - H-21 ACT 91: los permisos de una membresia vigente se pueden cambiar sin revocarla,
  * salvo los del responsable del estudio.
*/
const repo = require('../repositories/membresiasRepository');
const { ErrorApi, errores } = require('../utils/errores');

const PERMISOS = ['puede_consultar', 'puede_cargar', 'puede_modificar', 'puede_descargar', 'puede_exportar'];
const ROLES_SIN_MEMBRESIA = ['Director', 'Soporte'];
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const FECHA_RE = /^\d{4}-\d{2}-\d{2}$/;
const CORREO_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const conflicto = (codigo, mensaje) => new ErrorApi(409, codigo, mensaje);

function permisos(cuerpo) {
  const p = {};
  for (const k of PERMISOS) {
    const v = cuerpo[k] === undefined ? false : cuerpo[k];
    if (typeof v !== 'boolean') throw errores.solicitudInvalida(`«${k}» debe ser true o false.`);
    p[k] = v;
  }
  if (cuerpo.puede_consultar === undefined) p.puede_consultar = true;
  if (!p.puede_consultar) throw errores.solicitudInvalida('Toda membresía incluye «puede_consultar».');
  return p;
}

function fechaFin(valor, hoy = new Date()) {
  if (valor === undefined || valor === null) return null;
  if (typeof valor !== 'string' || !FECHA_RE.test(valor) || Number.isNaN(Date.parse(valor))) {
    throw errores.solicitudInvalida('«fecha_fin» debe ser una fecha con formato AAAA-MM-DD.');
  }
  if (valor < hoy.toISOString().slice(0, 10)) throw errores.solicitudInvalida('«fecha_fin» no puede ser anterior a hoy.');
  return valor;
}

async function listar(idEstudio, query = {}) {
  return repo.listar(idEstudio, query.todas !== 'true');
}

async function otorgar(idEstudio, cuerpo, actor) {
  const tieneId = cuerpo.id_usuario !== undefined;
  const tieneCorreo = cuerpo.correo_usuario !== undefined;
  if (tieneId === tieneCorreo) {
    throw errores.solicitudInvalida('Indica «id_usuario» o «correo_usuario», pero no ambos.');
  }
  if (tieneId && (typeof cuerpo.id_usuario !== 'string' || !UUID_RE.test(cuerpo.id_usuario))) {
    throw errores.solicitudInvalida('«id_usuario» no es válido.');
  }
  const correo = tieneCorreo && typeof cuerpo.correo_usuario === 'string'
    ? cuerpo.correo_usuario.trim().toLowerCase() : '';
  if (tieneCorreo && (!CORREO_RE.test(correo) || correo.length > 254)) {
    throw errores.solicitudInvalida('Introduce un correo de cuenta válido.');
  }
  const p = permisos(cuerpo);
  let fin = fechaFin(cuerpo.fecha_fin);

  const u = tieneId
    ? await repo.usuarioParaMembresia(cuerpo.id_usuario)
    : await repo.usuarioParaMembresiaPorCorreo(correo);
  if (!u) throw errores.noEncontrado('El usuario no existe.');
  if (!u.activo) throw conflicto('USUARIO_BLOQUEADO', 'La cuenta está bloqueada.');
  if (ROLES_SIN_MEMBRESIA.includes(u.nombre_rol)) {
    throw errores.solicitudInvalida(`Las cuentas de ${u.nombre_rol} no reciben membresías de estudio.`);
  }
  if (u.fecha_expiracion) {
    const venceCuenta = new Date(u.fecha_expiracion).toISOString().slice(0, 10);
    if (!fin || fin > venceCuenta) fin = venceCuenta;
  }

  const existente = await repo.buscarPorUsuario(u.id_usuario, idEstudio);
  if (existente && existente.vigente) {
    throw conflicto('MEMBRESIA_EXISTENTE', 'El usuario ya tiene una membresía vigente en este estudio.');
  }
  const id = await repo.guardar(idEstudio, u.id_usuario, p, actor.id_usuario, fin,
    existente ? existente.id_membresia : null);
  const m = await repo.obtener(id);
  delete m.id_estudio;
  return m;
}

/** PATCH: los permisos que no vienen en el cuerpo se mantienen como están. */
function permisosNuevos(actual, cuerpo) {
  if (!PERMISOS.some((k) => cuerpo[k] !== undefined)) {
    throw errores.solicitudInvalida('Indica al menos un permiso para cambiar.');
  }
  const p = {};
  for (const k of PERMISOS) {
    const v = cuerpo[k] === undefined ? actual[k] : cuerpo[k];
    if (typeof v !== 'boolean') throw errores.solicitudInvalida(`«${k}» debe ser true o false.`);
    p[k] = v;
  }
  if (!p.puede_consultar) throw errores.solicitudInvalida('Toda membresía incluye «puede_consultar».');
  return p;
}

async function actualizarPermisos(idEstudio, idMembresia, cuerpo, actor) {
  if (!UUID_RE.test(idMembresia)) throw errores.solicitudInvalida('El identificador de la membresía no es válido.');
  const m = await repo.obtener(idMembresia);
  if (!m || m.id_estudio !== idEstudio) throw errores.noEncontrado('La membresía no existe en este estudio.');
  if (!m.vigente) throw conflicto('MEMBRESIA_NO_VIGENTE', 'La membresía ya no está vigente.');
  if (m.id_usuario === await repo.responsableDelEstudio(idEstudio)) {
    throw conflicto('RESPONSABLE_DEL_ESTUDIO', 'No se pueden cambiar los permisos del responsable del estudio.');
  }
  const p = permisosNuevos(m, cuerpo);
  await repo.actualizarPermisos(idMembresia, p, actor.id_usuario);
  const r = await repo.obtener(idMembresia);
  delete r.id_estudio;
  return r;
}

async function revocar(idEstudio, idMembresia) {
  if (!UUID_RE.test(idMembresia)) throw errores.solicitudInvalida('El identificador de la membresía no es válido.');
  const m = await repo.obtener(idMembresia);
  if (!m || m.id_estudio !== idEstudio) throw errores.noEncontrado('La membresía no existe en este estudio.');
  if (!m.vigente) throw conflicto('MEMBRESIA_NO_VIGENTE', 'La membresía ya no está vigente.');
  if (m.id_usuario === await repo.responsableDelEstudio(idEstudio)) {
    throw conflicto('RESPONSABLE_DEL_ESTUDIO', 'No se puede revocar la membresía del responsable del estudio.');
  }
  await repo.revocar(idMembresia);
  const r = await repo.obtener(idMembresia);
  delete r.id_estudio;
  return r;
}

module.exports = { listar, otorgar, actualizarPermisos, revocar, permisos, permisosNuevos, fechaFin };