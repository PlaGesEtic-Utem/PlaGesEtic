'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const fuente = fs.readFileSync(
  path.join(__dirname, '../flujo-real.js'), 'utf8'
);

const inicio = fuente.indexOf('// ---------- ACT73_EXPORTACIONES_REAL:');
const fin = fuente.indexOf('// ---------- ACT73_CUENTAS_REAL:', inicio);

assert.ok(inicio >= 0 && fin > inicio);
const modulo = fuente.slice(inicio, fin);

test('H-12: explica los tres propositos', () => {
  assert.ok(modulo.includes('analisis:'));
  assert.ok(modulo.includes('informe:'));
  assert.ok(modulo.includes('publicacion:'));
  assert.ok(modulo.includes('Para analizar los datos'));
  assert.ok(modulo.includes('Para elaborar un informe'));
  assert.ok(modulo.includes('Para preparar una publicación'));
});

test('H-12: ayuda accesible asociada al selector', () => {
  assert.ok(modulo.includes('aria-describedby="act73-exp-ayuda"'));
  assert.ok(modulo.includes('id="act73-exp-ayuda"'));
  assert.ok(modulo.includes('aria-live="polite"'));
});

test('H-12: cambio del proposito actualiza la ayuda', () => {
  assert.ok(modulo.includes("e.target?.id !== 'act73-exp-proposito'"));
  assert.ok(modulo.includes('act73ExpAyudaProp[e.target.value]'));
  assert.ok(modulo.includes('ayuda.textContent'));
});

test('U20: informa que se solicita un ZIP', () => {
  assert.ok(modulo.includes('Solicitar exportación (.ZIP)'));
  assert.ok(modulo.includes('¿Qué contiene la descarga?'));
  assert.ok(modulo.includes('participantes.csv'));
  assert.ok(modulo.includes('LEEME.txt'));
});

test('U20: el texto coincide con el generador real', () => {
  const backend = fs.readFileSync(
    path.join(__dirname, '../../backend/src/services/exportacionesService.js'),
    'utf8'
  );
  assert.ok(backend.includes("zip.addFile('participantes.csv'"));
  assert.ok(backend.includes("zip.addFile('LEEME.txt'"));
  assert.ok(modulo.includes('estado del consentimiento'));
  assert.ok(modulo.includes('mes de inscripción'));
});

test('U20: mantiene el contrato de solicitud API', () => {
  assert.ok(modulo.includes("'/exportaciones'"));
  assert.ok(modulo.includes('{ proposito, filtros: {} }'));
  assert.ok(modulo.includes('No incluye nombres, RUT'));
});
