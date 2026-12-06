'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const fuente = fs.readFileSync(
  path.join(__dirname, '../flujo-real.js'), 'utf8'
);

const inicio = fuente.indexOf('ACT91_D16_AUDITORIA_REAL');
const fin = fuente.indexOf('// Arranque: siempre desde el ingreso', inicio);

assert.ok(inicio >= 0 && fin > inicio);
const modulo = fuente.slice(inicio, fin);

test('D16: reemplaza pantalla simulada por R.e5 real', () => {
  assert.ok(modulo.includes('R.e5 = () =>'));
  assert.ok(modulo.includes('act91AuditDatos.map'));
  assert.ok(!modulo.includes('AUD.map'));
});

test('D16: obtiene los eventos desde la API', () => {
  assert.ok(modulo.includes("api('GET'"));
  assert.ok(modulo.includes("'/auditoria?' + act91AuditParametros(true)"));
  assert.ok(modulo.includes('respuesta.datos'));
});

test('D16: valida el contrato de paginacion del backend', () => {
  assert.ok(modulo.includes('Array.isArray(respuesta.datos)'));
  assert.ok(modulo.includes('respuesta.paginacion.total'));
  assert.ok(modulo.includes('Number.isInteger'));
});

test('D16: habilita la pantalla para Investigador y Director', () => {
  assert.ok(modulo.includes("'Director', 'Investigador'"));
  assert.ok(modulo.includes('MENU.Investigador.push'));
  assert.ok(modulo.includes('QUICK.Investigador.push'));
});

test('D16: no muestra datos simulados ante falta de permisos', () => {
  assert.ok(modulo.includes('err.status === 403'));
  assert.ok(modulo.includes('act91AuditDatos = []'));
  assert.ok(modulo.includes('role="alert"'));
});
