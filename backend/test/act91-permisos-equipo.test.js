'use strict';
/** Act. 91 · H-21: cambiar los permisos de una membresía sin revocarla (no necesita base de datos). */
const test = require('node:test');
const assert = require('node:assert');
const { permisosNuevos } = require('../src/services/membresiasService');

const actual = {
  puede_consultar: true, puede_cargar: false, puede_modificar: false, puede_descargar: false, puede_exportar: false,
};

test('H-21: cambia solo los permisos que vienen y deja el resto como estaba', () => {
  assert.deepStrictEqual(permisosNuevos(actual, { puede_cargar: true }), { ...actual, puede_cargar: true });
});

test('H-21: sin ningún permiso en el cuerpo responde 400', () => {
  assert.throws(() => permisosNuevos(actual, {}), (e) => e.codigo === 'SOLICITUD_INVALIDA');
  assert.throws(() => permisosNuevos(actual, { fecha_fin: '2027-01-01' }), (e) => e.codigo === 'SOLICITUD_INVALIDA');
});

test('H-21: no se puede quitar puede_consultar', () => {
  assert.throws(() => permisosNuevos(actual, { puede_consultar: false }), (e) => e.codigo === 'SOLICITUD_INVALIDA');
});

test('H-21: un permiso que no es true o false responde 400', () => {
  assert.throws(() => permisosNuevos(actual, { puede_cargar: 'si' }), (e) => e.codigo === 'SOLICITUD_INVALIDA');
});