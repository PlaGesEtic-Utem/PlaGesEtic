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

test('U08: permite filtrar desde y hasta', () => {
  assert.ok(modulo.includes('id="act91AuditDesde"'));
  assert.ok(modulo.includes('id="act91AuditHasta"'));
  assert.ok(modulo.includes("'desde', 'hasta'"));
  assert.ok(modulo.includes('nuevos.desde > nuevos.hasta'));
});

test('U09: limpiar restablece todos los filtros', () => {
  assert.ok(modulo.includes('Limpiar filtros'));
  assert.ok(modulo.includes("accion === 'act91AuditLimpiar'"));
  assert.ok(modulo.includes('act91AuditFiltros = act91AuditFiltrosVacios()'));
  assert.ok(modulo.includes('act91AuditDesplazamiento = 0'));
});

test('U14: contador y paginacion usan el total del servidor', () => {
  assert.ok(modulo.includes('respuesta.paginacion.total'));
  assert.ok(modulo.includes('Mostrando ${inicio}–${termino}'));
  assert.ok(modulo.includes('act91AuditAnterior'));
  assert.ok(modulo.includes('act91AuditSiguiente'));
  assert.ok(modulo.includes('Página ${pagina} de ${paginas}'));
});

test('U14: consultas incluyen limite y desplazamiento', () => {
  assert.ok(modulo.includes("parametros.set('limite'"));
  assert.ok(modulo.includes("parametros.set('desplazamiento'"));
  assert.ok(modulo.includes('act91AuditParametros(true)'));
});

test('U15: CSV descarga registros filtrados usando API autenticada', () => {
  assert.ok(modulo.includes('Exportar CSV'));
  assert.ok(modulo.includes("'/auditoria/exportar'"));
  assert.ok(modulo.includes('act91AuditParametros(false)'));
  assert.ok(modulo.includes("Authorization: 'Bearer ' + R2.token"));
  assert.ok(modulo.includes("a.download = 'auditoria.csv'"));
});

test('U15: no acepta respuesta que no sea CSV', () => {
  assert.ok(modulo.includes("includes('text/csv')"));
  assert.ok(modulo.includes('if (!respuesta.ok)'));
  assert.ok(modulo.includes('El servidor no devolvió un archivo CSV válido'));
});

test('U22: el filtro de usuario es comprensible y no pide UUID visibles', () => {
  assert.ok(modulo.includes('label for="act91AuditUsuario">Usuario</label>'));
  assert.ok(modulo.includes('<select id="act91AuditUsuario">'));
  assert.ok(modulo.includes('Todos los usuarios'));
  assert.ok(!modulo.includes('Usuario (identificador UUID)'));
  assert.ok(!modulo.includes('123e4567-e89b-12d3-a456-426614174000'));
  assert.ok(!modulo.includes('test_'));
});

test('U23: explica los guiones en el campo Motivo', () => {
  assert.ok(modulo.includes('No se requiere motivo para esta acción'));
  assert.ok(modulo.includes('title="No se requiere motivo'));
  assert.ok(modulo.includes('El símbolo «—» en Motivo'));
});
