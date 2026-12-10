'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const fuente = fs.readFileSync(
  path.join(__dirname, '../flujo-real.js'), 'utf8'
);

const inicio = fuente.indexOf('// ---------- ACT73_CUENTAS_REAL:');
const fin = fuente.indexOf('// ---------- ACT73_ASIGNAR_ESTUDIO_REAL:', inicio);

assert.ok(inicio >= 0 && fin > inicio);
const bloque = fuente.slice(inicio, fin);

test('U02: existe boton para copiar contraseña', () => {
  assert.ok(bloque.includes('id="act73-clave-copiar"'));
  assert.ok(bloque.includes("addEventListener('click', async () =>"));
  assert.ok(bloque.includes('navigator.clipboard.writeText(clave)'));
});

test('U02: informa el resultado de copiar', () => {
  assert.ok(bloque.includes('id="act73-clave-estado"'));
  assert.ok(bloque.includes('aria-live="polite"'));
  assert.ok(bloque.includes('Contraseña copiada.'));
});

test('U10: advertencia destacada y accesible', () => {
  assert.ok(bloque.includes('class="msg warn" role="alert"'));
  assert.ok(bloque.includes('se muestra una sola vez'));
  assert.ok(bloque.includes('canal seguro'));
});

test('U02: el cierre limpia la contraseña', () => {
  assert.ok(bloque.includes(
    "querySelector('#act73-clave-valor').textContent = ''"
  ));
  assert.ok(bloque.includes(
    "addEventListener('click', act73OcultarClave)"
  ));
});
