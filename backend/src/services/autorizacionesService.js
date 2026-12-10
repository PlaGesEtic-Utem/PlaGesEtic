'use strict';
/**
 * QA-05: autorización «ver datos personales».
 *  - Solo el Investigador responsable pide, y solo para participantes de sus estudios.
 *  - Solo el Director aprueba o rechaza, siempre con motivo. Nadie resuelve su propio pedido.
 *  - Toda autorización vence: como máximo 30 días desde hoy.
 *  - El Director no necesita pedir: ya ve los datos con justificación (D13).
 */
const db = require('../config/db');
const repo = require('../repositories/autorizacionesRepository');
const { ErrorApi, errores } = require('../utils/errores');

const DIAS_MAXIMOS = 30;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const FECHA_RE = /^\d{4}-\d{2}-\d{2}$/;
const ESTADOS = ['pendiente', 'aprobada', 'rechazada', 'vencida'];

const conflicto = (codigo, mensaje) => new ErrorApi(409, codigo, mensaje);

function hoyEnChile(ahora = new Date()) {
  return ahora.toLocaleDateString('sv-SE', { timeZone: 'America/Santiago' });
}

function sumarDias(fecha, dias) {
  const d = new Date(fecha + 'T12:00:00Z');
  d.setUTCDate(d.getUTCDate() + dias);
  return d.toISOString().slice(0, 10);
}

/** La fecha existe de verdad (2026-02-30 no). */
function fechaReal(v) {
  if (typeof v !== 'string' || !FECHA_RE.test(v)) return false;
  const d = new Date(v + 'T12:00:00Z');
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v;
}

function texto(valor, campo, min, max) {
  const v = typeof valor === 'string' ? valor.trim() : '';
  if (v.length < min || v.length > max) {
    throw errores.solicitudInvalida(`«${campo}» debe tener entre ${min} y ${max} caracteres.`);
  }
  return v;
}

/** Valida el pedido sin tocar la base (se prueba sin ella). */
function validarPedido(cuerpo = {}, hoy = hoyEnChile()) {
  const idParticipacion = typeof cuerpo.id_participacion === 'string' ? cuerpo.id_participacion.trim() : '';
  if (!UUID_RE.test(idParticipacion)) {
    throw errores.solicitudInvalida('Indica el participante («id_participacion»).');
  }
  const motivo = texto(cuerpo.motivo, 'motivo', 20, 500);
  const vence = cuerpo.fecha_vencimiento;
  if (!fechaReal(vence)) {
    throw errores.solicitudInvalida('«fecha_vencimiento» debe ser una fecha válida (AAAA-MM-DD).');
  }
  if (vence < hoy) throw errores.solicitudInvalida('La fecha de término no puede ser anterior a hoy.');
  if (vence > sumarDias(hoy, DIAS_MAXIMOS)) {
    throw errores.solicitudInvalida(`Una autorización dura como máximo ${DIAS_MAXIMOS} días.`);
  }
  return { idParticipacion, motivo, vence };
}

async function pedir(cuerpo, usuario) {
  if (!usuario || usuario.nombre_rol !== 'Investigador') {
    throw errores.sinPermiso('Solo el Investigador responsable pide autorizaciones.');
  }
  const d = validarPedido(cuerpo);
  const p = await repo.participacionConIdentidad(d.idParticipacion);
  if (!p) throw errores.noEncontrado('El participante no existe o no tiene datos personales vigentes.');
  if (!(await repo.esResponsable(usuario.id_usuario, p.id_estudio))) {
    throw errores.sinPermiso('Solo puedes pedir datos de participantes de tus estudios.');
  }
  const abierto = await repo.hayPedidoAbierto(usuario.id_usuario, p.id_estudio, p.id_identidad);
  if (abierto === 'pendiente') throw conflicto('PEDIDO_PENDIENTE', 'Ya tienes un pedido pendiente para este participante.');
  if (abierto === 'aprobada') throw conflicto('AUTORIZACION_VIGENTE', 'Ya tienes una autorización vigente para este participante.');
  const id = await repo.crear({
    id_usuario: usuario.id_usuario, id_estudio: p.id_estudio, id_identidad: p.id_identidad,
    motivo: d.motivo, fecha_vencimiento: d.vence,
  });
  return {
    id_autorizacion: id, estado: 'pendiente', id_estudio: p.id_estudio,
    codigo_seudonimo: p.codigo_seudonimo, fecha_vencimiento: d.vence,
  };
}

async function listar(consulta = {}, usuario) {
  const estado = consulta.estado ? String(consulta.estado) : null;
  if (estado && !ESTADOS.includes(estado)) {
    throw errores.solicitudInvalida('El filtro «estado» debe ser pendiente, aprobada, rechazada o vencida.');
  }
  if (usuario.nombre_rol === 'Director') return repo.listar({ estado });
  if (usuario.nombre_rol === 'Investigador') return repo.listar({ idUsuario: usuario.id_usuario, estado });
  throw errores.sinPermiso();
}

/** Valida la decisión sin tocar la base. */
function validarDecision(cuerpo = {}) {
  const decision = cuerpo.decision;
  if (!['aprobar', 'rechazar'].includes(decision)) {
    throw errores.solicitudInvalida('«decision» debe ser aprobar o rechazar.');
  }
  return { decision, motivo: texto(cuerpo.motivo, 'motivo', 10, 500) };
}

async function resolver(idAutorizacion, cuerpo, usuario) {
  if (!usuario || usuario.nombre_rol !== 'Director') {
    throw errores.sinPermiso('Solo el Director aprueba o rechaza estas autorizaciones.');
  }
  if (!UUID_RE.test(String(idAutorizacion))) throw errores.solicitudInvalida('El identificador no es válido.');
  const d = validarDecision(cuerpo);
  return db.transaccion(async (c) => {
    const a = await repo.obtenerParaResolver(c, idAutorizacion);
    if (!a) throw errores.noEncontrado('El pedido no existe.');
    if (a.id_usuario === usuario.id_usuario) {
      throw errores.sinPermiso('No puedes resolver tu propio pedido.');
    }
    if (a.estado !== 'pendiente') throw conflicto('YA_RESUELTO', 'Este pedido ya fue resuelto.');
    if (a.vencido) {
      // En la lista ya aparece como «vencida»; no se guarda nada.
      throw conflicto('PEDIDO_VENCIDO', 'La fecha de término del pedido ya pasó: el Investigador debe pedirlo de nuevo.');
    }
    const estado = d.decision === 'aprobar' ? 'aprobada' : 'rechazada';
    await repo.resolver(c, idAutorizacion, estado, usuario.id_usuario);
    return { id_autorizacion: idAutorizacion, id_estudio: a.id_estudio, estado, motivo: d.motivo };
  });
}

module.exports = { pedir, listar, resolver, validarPedido, validarDecision, DIAS_MAXIMOS };
