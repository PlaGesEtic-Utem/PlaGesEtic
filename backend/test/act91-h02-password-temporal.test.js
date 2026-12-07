'use strict';

/**
 * H-02 / ADR-003: la contraseña temporal vence a las 48 horas y el acceso inicial
 * puede enviarse por correo (apagado mientras no se configure el proveedor).
 * Sin PostgreSQL: se reemplazan las funciones del repositorio.
 */

const { describe, it, beforeEach } = require('node:test');
const assert = require('node:assert/strict');

process.env.DB_HOST = process.env.DB_HOST || 'localhost';
process.env.DB_NAME = process.env.DB_NAME || 'plagesetic_test';
process.env.DB_USER = process.env.DB_USER || 'usuario_test';
process.env.DB_PASSWORD = process.env.DB_PASSWORD || 'clave_test';
process.env.JWT_SECRET = 'secreto-solo-para-pruebas';

const argon2 = require('argon2');
const authRepo = require('../src/repositories/authRepository');
const authService = require('../src/services/authService');
const usuariosRepo = require('../src/repositories/usuariosRepository');
const correoService = require('../src/services/correoService');
const usuariosService = require('../src/services/usuariosService');

const HORA = 60 * 60 * 1000;
const PASSWORD = 'Temporal-Prueba-123';
let hash;

async function cuenta(extra = {}) {
  hash = hash || await argon2.hash(PASSWORD, { type: argon2.argon2id });
  return {
    id_usuario: '22222222-2222-4222-8222-222222222222', nombre: 'Cuenta Nueva', correo: 'nueva@uxlab.test',
    hash_password: hash, debe_cambiar_password: true, password_temporal_vence: null,
    mfa_secret: null, mfa_activo: false, activo: true, fecha_expiracion: null, nombre_rol: 'Asistente',
    ...extra,
  };
}

function preparar(u) {
  authRepo.contarFallosPorCorreo = async () => 0;
  authRepo.usuarioPorCorreo = async () => u;
}

describe('H-02 · vencimiento de la contraseña temporal', () => {
  it('temporalVencida: solo cuenta si hay temporal pendiente y su fecha ya pasó', () => {
    const ahora = new Date('2026-12-07T12:00:00Z');
    const vencida = new Date(ahora.getTime() - HORA);
    const vigente = new Date(ahora.getTime() + HORA);
    assert.equal(authService.temporalVencida({ debe_cambiar_password: true, password_temporal_vence: vencida }, ahora), true);
    assert.equal(authService.temporalVencida({ debe_cambiar_password: true, password_temporal_vence: vigente }, ahora), false);
    assert.equal(authService.temporalVencida({ debe_cambiar_password: true, password_temporal_vence: null }, ahora), false);
    assert.equal(authService.temporalVencida({ debe_cambiar_password: false, password_temporal_vence: vencida }, ahora), false);
  });

  it('login con la temporal vencida: 401 PASSWORD_TEMPORAL_VENCIDA y queda como ingreso fallido', async () => {
    preparar(await cuenta({ password_temporal_vence: new Date(Date.now() - HORA) }));
    const aud = {};
    await assert.rejects(authService.login({ correo: 'nueva@uxlab.test', password: PASSWORD }, aud),
      (e) => e.estado === 401 && e.codigo === 'PASSWORD_TEMPORAL_VENCIDA');
    assert.equal(aud.accion, 'login_fallido');
  });

  it('con la contraseña equivocada no se revela que la temporal venció', async () => {
    preparar(await cuenta({ password_temporal_vence: new Date(Date.now() - HORA) }));
    await assert.rejects(authService.login({ correo: 'nueva@uxlab.test', password: 'otra-cosa-12345' }, {}),
      (e) => e.codigo === 'CREDENCIALES_INVALIDAS');
  });

  it('temporal vigente: sigue al primer ingreso (configurar MFA)', async () => {
    preparar(await cuenta({ password_temporal_vence: new Date(Date.now() + 47 * HORA) }));
    const r = await authService.login({ correo: 'nueva@uxlab.test', password: PASSWORD }, {});
    assert.equal(r.enrolamiento_requerido, true);
  });

  it('cuentas creadas antes del cambio (sin fecha) siguen funcionando', async () => {
    preparar(await cuenta({ password_temporal_vence: null }));
    const r = await authService.login({ correo: 'nueva@uxlab.test', password: PASSWORD }, {});
    assert.ok(r.token_temporal);
  });
});

describe('H-02 · envío del acceso por correo', () => {
  const datos = { correo: 'nueva@uxlab.test', nombre: 'Cuenta Nueva', passwordTemporal: 'Abc-123-xyz-987', vence: new Date('2026-12-09T15:00:00Z') };
  const encendido = { CORREO_PROVEEDOR: 'resend', CORREO_API_KEY: 'clave-de-prueba', CORREO_REMITENTE: 'plaGesEtic <no-responder@ejemplo.test>' };

  it('apagado por defecto: no llama al proveedor', async () => {
    let llamadas = 0;
    const r = await correoService.enviarAccesoInicial(datos, { env: {}, fetchFn: async () => { llamadas++; } });
    assert.deepEqual(r, { enviado: false, motivo: 'CORREO_NO_CONFIGURADO' });
    assert.equal(llamadas, 0);
  });

  it('encendido: envía a la cuenta, con la clave en la cabecera y la fecha de vencimiento', async () => {
    let pedido;
    const r = await correoService.enviarAccesoInicial(datos, {
      env: encendido, fetchFn: async (url, op) => { pedido = { url, op }; return { ok: true, status: 200 }; },
    });
    assert.deepEqual(r, { enviado: true });
    assert.equal(pedido.url, 'https://api.resend.com/emails');
    assert.equal(pedido.op.headers.Authorization, 'Bearer clave-de-prueba');
    const cuerpo = JSON.parse(pedido.op.body);
    assert.deepEqual(cuerpo.to, ['nueva@uxlab.test']);
    assert.match(cuerpo.text, /Vence el/);
    assert.match(cuerpo.text, /48 horas/);
  });

  it('si el proveedor falla o no responde, no lanza error', async () => {
    const rechazo = await correoService.enviarAccesoInicial(datos, { env: encendido, fetchFn: async () => ({ ok: false, status: 422 }) });
    assert.deepEqual(rechazo, { enviado: false, motivo: 'CORREO_RECHAZADO' });
    const caido = await correoService.enviarAccesoInicial(datos, { env: encendido, fetchFn: async () => { throw new Error('ECONNRESET'); } });
    assert.deepEqual(caido, { enviado: false, motivo: 'CORREO_SIN_CONEXION' });
  });
});

describe('H-02 · crear cuenta', () => {
  beforeEach(() => {
    usuariosRepo.idRol = async () => 'rol-asistente';
    usuariosRepo.crear = async () => '33333333-3333-4333-8333-333333333333';
    usuariosRepo.obtener = async () => ({
      id_usuario: '33333333-3333-4333-8333-333333333333', nombre: 'Cuenta Nueva', correo: 'nueva@uxlab.test',
      nombre_rol: 'Asistente', debe_cambiar_password: true, password_temporal_vence: new Date(Date.now() + 48 * HORA),
    });
  });

  it('con el correo apagado, la cuenta se crea igual y la respuesta avisa que no se envió', async () => {
    correoService.enviarAccesoInicial = async () => ({ enviado: false, motivo: 'CORREO_NO_CONFIGURADO' });
    const r = await usuariosService.crear({ nombre: 'Cuenta Nueva', correo: 'nueva@uxlab.test', rol: 'Asistente' },
      { id_usuario: '11111111-1111-4111-8111-111111111111', nombre_rol: 'Director' });
    assert.ok(r.password_temporal);
    assert.ok(r.password_temporal_vence);
    assert.equal(r.acceso_enviado_por_correo, false);
    assert.equal(r.motivo_correo, 'CORREO_NO_CONFIGURADO');
  });

  it('con el correo funcionando, la respuesta lo indica', async () => {
    let enviadoA;
    correoService.enviarAccesoInicial = async (d) => { enviadoA = d.correo; return { enviado: true }; };
    const r = await usuariosService.crear({ nombre: 'Cuenta Nueva', correo: 'nueva@uxlab.test', rol: 'Asistente' },
      { id_usuario: '11111111-1111-4111-8111-111111111111', nombre_rol: 'Director' });
    assert.equal(r.acceso_enviado_por_correo, true);
    assert.equal(enviadoA, 'nueva@uxlab.test');
  });
});
