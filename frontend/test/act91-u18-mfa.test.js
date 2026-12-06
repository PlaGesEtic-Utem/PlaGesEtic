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
const modulo = fuente.slice(inicio, fin);

test('U18: existe boton para reiniciar MFA', () => {
  assert.ok(modulo.includes('data-act="act73UserMfa"'));
  assert.ok(modulo.includes('reiniciar_mfa: true'));
});

test('U18: se informa que el reinicio fue exitoso', () => {
  assert.ok(modulo.includes('MFA reiniciado correctamente.'));
  assert.ok(modulo.includes('act73-mfa-aviso'));
  assert.ok(modulo.includes('role="status"'));
  assert.ok(modulo.includes('aria-live="polite"'));
});

test('U18: explica el siguiente inicio de sesion', () => {
  assert.ok(modulo.includes('configurar nuevamente'));
  assert.ok(modulo.includes('aplicación autenticadora'));
  assert.ok(modulo.includes('próximo inicio de sesión'));
});

test('U18: aviso se prepara despues de PATCH y antes de renderizar', () => {
  const inicioPatch = modulo.indexOf('const actualizado = await api(');
  const estado = modulo.indexOf(
    "act73MfaAviso = accion === 'act73UserMfa' ? user.correo : null;",
    inicioPatch
  );
  const render = modulo.indexOf('goProto(act73PantallaCuentas());', inicioPatch);

  assert.ok(inicioPatch >= 0);
  assert.ok(estado > inicioPatch);
  assert.ok(render > estado);
});

test('U18: aviso se limpia al cerrar sesion', () => {
  assert.match(
    modulo,
    /act73Usuarios = \[\];\s*act73MfaAviso = null;\s*act73OcultarClave/
  );
});
