'use strict';
/** QA-05: el Investigador pide «ver datos personales» y el Director resuelve (sin base de datos). */
const test = require('node:test');
const assert = require('node:assert/strict');
const db = require('../src/config/db');
const repo = require('../src/repositories/autorizacionesRepository');
const servicio = require('../src/services/autorizacionesService');

const ID_PART = '22222222-2222-4222-8222-222222222222';
const ID_EST = '33333333-3333-4333-8333-333333333333';
const ID_AUT = '44444444-4444-4444-8444-444444444444';
const INV = { id_usuario: '77777777-7777-4777-8777-777777777777', nombre_rol: 'Investigador' };
const DIR = { id_usuario: '88888888-8888-4888-8888-888888888888', nombre_rol: 'Director' };
const ASI = { id_usuario: '99999999-9999-4999-8999-999999999999', nombre_rol: 'Asistente' };
const HOY = '2026-12-10';
const MOTIVO = 'Llamar para reagendar la sesión del jueves';

const rechaza = (p, estado, codigo) => assert.rejects(p, (e) => e.estado === estado && e.codigo === codigo);

function preparar({ responsable = true, abierto = null, pedido = null } = {}) {
  const t = { creados: [], resueltos: [] };
  repo.participacionConIdentidad = async () => ({ id_participacion: ID_PART, id_estudio: ID_EST, codigo_seudonimo: 'P-ABC123', id_identidad: 'x' });
  repo.esResponsable = async () => responsable;
  repo.hayPedidoAbierto = async () => abierto;
  repo.crear = async (f) => { t.creados.push(f); return ID_AUT; };
  repo.obtenerParaResolver = async () => pedido;
  repo.resolver = async (c, id, estado) => { t.resueltos.push(estado); };
  db.transaccion = async (fn) => fn({});
  return t;
}

const pedidoValido = (extra = {}) => ({ id_participacion: ID_PART, motivo: MOTIVO, fecha_vencimiento: '2026-12-20', ...extra });

test('QA-05: la fecha de término va de hoy a 30 días, y la fecha debe existir', () => {
  assert.equal(servicio.validarPedido(pedidoValido({ fecha_vencimiento: HOY }), HOY).vence, HOY);
  assert.equal(servicio.validarPedido(pedidoValido({ fecha_vencimiento: '2027-01-09' }), HOY).vence, '2027-01-09');
  for (const f of ['2027-01-10', '2026-12-09', '2026-02-30', '10-12-2026']) {
    assert.throws(() => servicio.validarPedido(pedidoValido({ fecha_vencimiento: f }), HOY), (e) => e.codigo === 'SOLICITUD_INVALIDA', f);
  }
});

test('QA-05: motivo corto o participante inválido responde 400', () => {
  assert.throws(() => servicio.validarPedido(pedidoValido({ motivo: 'corto' }), HOY), (e) => e.codigo === 'SOLICITUD_INVALIDA');
  assert.throws(() => servicio.validarPedido(pedidoValido({ id_participacion: 'abc' }), HOY), (e) => e.codigo === 'SOLICITUD_INVALIDA');
});

test('QA-05: el Investigador responsable pide y queda pendiente', async () => {
  const t = preparar();
  const hoy = new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Santiago' });
  const r = await servicio.pedir(pedidoValido({ fecha_vencimiento: hoy }), INV);
  assert.equal(r.estado, 'pendiente');
  assert.equal(t.creados.length, 1);
});

test('QA-05: otro rol, o un Investigador que no es responsable, no puede pedir', async () => {
  preparar();
  await rechaza(servicio.pedir(pedidoValido(), ASI), 403, 'SIN_PERMISO');
  await rechaza(servicio.pedir(pedidoValido(), DIR), 403, 'SIN_PERMISO');
  preparar({ responsable: false });
  const hoy = new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Santiago' });
  await rechaza(servicio.pedir(pedidoValido({ fecha_vencimiento: hoy }), INV), 403, 'SIN_PERMISO');
});

test('QA-05: no se duplica un pedido pendiente ni una autorización vigente', async () => {
  const hoy = new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Santiago' });
  preparar({ abierto: 'pendiente' });
  await rechaza(servicio.pedir(pedidoValido({ fecha_vencimiento: hoy }), INV), 409, 'PEDIDO_PENDIENTE');
  preparar({ abierto: 'aprobada' });
  await rechaza(servicio.pedir(pedidoValido({ fecha_vencimiento: hoy }), INV), 409, 'AUTORIZACION_VIGENTE');
});

test('QA-05: solo el Director resuelve, con motivo, y nunca su propio pedido', async () => {
  const pendiente = { id_autorizacion: ID_AUT, id_usuario: INV.id_usuario, id_estudio: ID_EST, estado: 'pendiente', vencido: false };
  let t = preparar({ pedido: pendiente });
  await rechaza(servicio.resolver(ID_AUT, { decision: 'aprobar', motivo: 'Revisado y procede' }, INV), 403, 'SIN_PERMISO');
  await rechaza(servicio.resolver(ID_AUT, { decision: 'aprobar', motivo: 'ok' }, DIR), 400, 'SOLICITUD_INVALIDA');
  const r = await servicio.resolver(ID_AUT, { decision: 'aprobar', motivo: 'Revisado y procede' }, DIR);
  assert.equal(r.estado, 'aprobada');
  assert.deepEqual(t.resueltos, ['aprobada']);
  t = preparar({ pedido: { ...pendiente, id_usuario: DIR.id_usuario } });
  await rechaza(servicio.resolver(ID_AUT, { decision: 'aprobar', motivo: 'Revisado y procede' }, DIR), 403, 'SIN_PERMISO');
});

test('QA-05: un pedido ya resuelto o vencido no se aprueba', async () => {
  const base = { id_autorizacion: ID_AUT, id_usuario: INV.id_usuario, id_estudio: ID_EST, vencido: false };
  preparar({ pedido: { ...base, estado: 'rechazada' } });
  await rechaza(servicio.resolver(ID_AUT, { decision: 'aprobar', motivo: 'Revisado y procede' }, DIR), 409, 'YA_RESUELTO');
  const t = preparar({ pedido: { ...base, estado: 'pendiente', vencido: true } });
  await rechaza(servicio.resolver(ID_AUT, { decision: 'aprobar', motivo: 'Revisado y procede' }, DIR), 409, 'PEDIDO_VENCIDO');
  assert.deepEqual(t.resueltos, []);
});
