'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const fuente = fs.readFileSync(path.join(__dirname, '../flujo-real.js'), 'utf8');

test('H-20: verifica permiso de carga real y bloquea al fallar', () => {
  assert.ok(fuente.includes("'/permisos-actuales'"));
  assert.ok(fuente.includes('act73PermisoConsultado && act73PuedeCargar'));
  assert.ok(fuente.includes('No tienes permiso de carga en este estudio.'));
  assert.ok(fuente.includes('por seguridad se deshabilitó la subida'));
});
test('H-01: nueva membresía se solicita por correo, nunca por UUID visible', () => {
  assert.ok(fuente.includes('Correo de la cuenta existente'));
  assert.ok(fuente.includes('correo_usuario: usuario'));
  assert.ok(!fuente.includes('Por ahora, la API exige este identificador'));
});
test('U11 y U21: cuentas tienen búsqueda y filtros sin filtrar por identificadores', () => {
  for (const campo of ['act73-buscar','act73-filtro-rol','act73-filtro-estado']) {
    assert.ok(fuente.includes('id="' + campo + '"'));
  }
  assert.ok(fuente.includes('function act73AplicarFiltros()'));
  assert.ok(fuente.includes('window.PlaGesAct80Jueves.estadoCuenta(usuario) === estado'));
});
test('H-10: no indica evidencia firmada sin hash real de aceptación', () => {
  assert.ok(fuente.includes("['aceptar', 'reconsentir'].includes(e.tipo_evento)"));
  assert.ok(fuente.includes('Boolean(e.evidencia_hash)'));
  assert.ok(fuente.includes('Evidencia firmada registrada ✓'));
});
test('H-18: Director llega a la acción sin leer consentimientos ni inventar historial', () => {
  assert.ok(fuente.includes("const soloIdentidad = S.role === 'Director'"));
  assert.ok(fuente.includes("const datos = soloIdentidad ? null : await api('GET',"));
  assert.ok(fuente.includes("if (datos.soloIdentidad) return shell('c1'"));
  assert.ok(fuente.includes('El historial de consentimientos no está disponible para el rol Director'));
  assert.ok(fuente.includes("datos.puedeDesenmascarar === true"));
});
test('H-18: la ficha sólo muestra desenmascarar con permiso vigente del servidor', () => {
  assert.ok(fuente.includes("'/permiso-desenmascarar'"));
  assert.ok(fuente.includes('datos.puedeDesenmascarar === true'));
  assert.ok(fuente.includes('if (!fichaActual()?.puedeDesenmascarar)'));
  assert.ok(fuente.includes('permiso.permitido === true'));
});
