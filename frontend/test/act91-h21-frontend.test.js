'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const fuente = fs.readFileSync(
  path.join(__dirname, '../flujo-real.js'), 'utf8'
);

test('H-21: la tabla incluye los cinco permisos', () => {
  for (const permiso of [
    'puede_consultar', 'puede_cargar', 'puede_modificar',
    'puede_descargar', 'puede_exportar'
  ]) {
    assert.ok(fuente.includes('data-perm="' + permiso + '"'));
  }
});

test('H-21: asignar admite los cinco permisos', () => {
  for (const id of [
    'act73-nuevo-cargar', 'act73-nuevo-modificar',
    'act73-nuevo-descargar', 'act73-nuevo-exportar'
  ]) {
    assert.ok(fuente.includes(id));
  }
  assert.match(fuente, /\.\.\.permisos/);
});

test('H-21: editar usa PATCH a la membresia existente', () => {
  assert.match(fuente, /act73GuardarPermisos/);
  assert.match(fuente, /api\('PATCH'/);
  assert.match(fuente, /encodeURIComponent\(idMembresia\)/);
});

test('H-21: consultar permanece obligatorio', () => {
  assert.match(fuente, /puede_consultar: true/);
  assert.match(fuente, /Consultar \(obligatorio\)/);
});
