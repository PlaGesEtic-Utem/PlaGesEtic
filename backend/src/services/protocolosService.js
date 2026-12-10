'use strict';
/**
 * Aprobación del Comité de Ética (ADR-002, D27; hallazgo H-03).
 * La registra el Investigador del estudio con la evidencia que le llegó (captura del correo o PDF).
 * Con una aprobación vigente, POST /estudios/:id/activar ya puede activar el estudio.
 */
const repo = require('../repositories/protocolosRepository');
const estudiosRepo = require('../repositories/estudiosRepository');
const almacenamiento = require('../utils/almacenamiento');
const { extensionReal } = require('./consentimientosService');
const { ErrorApi, errores } = require('../utils/errores');

const VERSION_RE = /^[A-Za-z0-9][A-Za-z0-9._-]{0,19}$/;
const FECHA_RE = /^\d{4}-\d{2}-\d{2}$/;
const SUBCARPETA = 'protocolos';

function fecha(valor, campo) {
  const v = typeof valor === 'string' ? valor.trim() : '';
  if (!FECHA_RE.test(v) || Number.isNaN(Date.parse(v + 'T00:00:00Z'))) {
    throw errores.solicitudInvalida(`«${campo}» es obligatoria, con formato AAAA-MM-DD.`);
  }
  return v;
}

/** Fecha de hoy en Chile (AAAA-MM-DD), la misma zona que usa la base. */
function hoyEnChile() {
  return new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Santiago' });
}

/** Valida los campos y la evidencia. No toca la base: se puede probar sin ella. */
function validar(cuerpo = {}, archivo, hoy = hoyEnChile()) {
  const version = typeof cuerpo.version === 'string' ? cuerpo.version.trim() : '';
  if (!VERSION_RE.test(version)) {
    throw errores.solicitudInvalida('«version» es obligatoria: hasta 20 caracteres (letras, números, punto, guion).');
  }
  const codigo = typeof cuerpo.codigo_aprobacion_cec === 'string' ? cuerpo.codigo_aprobacion_cec.trim() : '';
  if (!codigo || codigo.length > 50) {
    throw errores.solicitudInvalida('«codigo_aprobacion_cec» es obligatorio (hasta 50 caracteres).');
  }
  const aprobacion = fecha(cuerpo.fecha_aprobacion_cec, 'fecha_aprobacion_cec');
  const vencimiento = fecha(cuerpo.fecha_vencimiento_cec, 'fecha_vencimiento_cec');
  // QA-01: una aprobación que todavía no ocurre no se puede registrar.
  if (aprobacion > hoy) {
    throw errores.solicitudInvalida('La fecha de aprobación del CEC no puede ser posterior a hoy.');
  }
  if (vencimiento <= aprobacion) {
    throw errores.solicitudInvalida('La fecha de vencimiento debe ser posterior a la de aprobación.');
  }
  if (!archivo || !archivo.buffer || archivo.buffer.length === 0) {
    throw errores.solicitudInvalida('Falta la evidencia de la aprobación en el campo «evidencia» (imagen o PDF).');
  }
  const extension = extensionReal(archivo.buffer);
  if (!extension) throw errores.tipoNoPermitido('La evidencia debe ser un PDF, JPEG o PNG válido.');
  return { version, codigo, aprobacion, vencimiento, extension };
}

async function registrar(idEstudio, cuerpo, archivo, idUsuario) {
  const v = validar(cuerpo, archivo);
  if (!(await estudiosRepo.obtener(idEstudio))) throw errores.noEncontrado('El estudio no existe.');

  const guardado = await almacenamiento.guardar(SUBCARPETA, archivo.buffer, v.extension);
  try {
    return await repo.crear({
      id_estudio: idEstudio, version: v.version, ruta: guardado.ruta, hash: guardado.hash,
      codigo: v.codigo, fecha_aprobacion: v.aprobacion, fecha_vencimiento: v.vencimiento, id_usuario: idUsuario,
    });
  } catch (err) {
    await almacenamiento.eliminar(guardado.ruta).catch(() => {});
    if (err && err.code === '23505') {
      throw new ErrorApi(409, 'VERSION_DUPLICADA', 'Ya hay una aprobación registrada con esa versión del protocolo.');
    }
    throw err;
  }
}

async function listar(idEstudio) {
  if (!(await estudiosRepo.obtener(idEstudio))) throw errores.noEncontrado('El estudio no existe.');
  return repo.listarPorEstudio(idEstudio);
}

module.exports = { registrar, listar, validar };