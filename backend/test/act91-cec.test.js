'use strict';
/** Act. 91 · H-03 / D27: validación de la aprobación del CEC (no necesita base de datos). */
const test = require('node:test');
const assert = require('node:assert');
const { validar } = require('../src/services/protocolosService');

const PNG = { buffer: Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0]) };
const PDF = { buffer: Buffer.from('%PDF-1.4\n%prueba\n') };
const base = {
  version: '1.0', codigo_aprobacion_cec: 'CEC-UTEM-2026-041',
  fecha_aprobacion_cec: '2026-11-20', fecha_vencimiento_cec: '2027-11-20',
};

test('CEC: acepta una aprobación completa con imagen PNG o con PDF', () => {
  assert.strictEqual(validar(base, PNG).extension, 'png');
  assert.strictEqual(validar(base, PDF).extension, 'pdf');
});

test('CEC: sin evidencia responde 400', () => {
  assert.throws(() => validar(base, undefined), (e) => e.codigo === 'SOLICITUD_INVALIDA');
});

test('CEC: evidencia que no es PDF, JPEG ni PNG responde 415', () => {
  assert.throws(() => validar(base, { buffer: Buffer.from('hola') }), (e) => e.codigo === 'TIPO_NO_PERMITIDO');
});

test('CEC: vencimiento igual o anterior a la aprobación responde 400', () => {
  assert.throws(() => validar({ ...base, fecha_vencimiento_cec: '2026-11-20' }, PNG), (e) => e.codigo === 'SOLICITUD_INVALIDA');
  assert.throws(() => validar({ ...base, fecha_vencimiento_cec: '2026-01-01' }, PNG), (e) => e.codigo === 'SOLICITUD_INVALIDA');
});

test('CEC: faltan código o fechas, o la fecha no tiene formato, responde 400', () => {
  assert.throws(() => validar({ ...base, codigo_aprobacion_cec: '' }, PNG), (e) => e.codigo === 'SOLICITUD_INVALIDA');
  assert.throws(() => validar({ ...base, fecha_aprobacion_cec: '20-11-2026' }, PNG), (e) => e.codigo === 'SOLICITUD_INVALIDA');
  assert.throws(() => validar({ ...base, version: '' }, PNG), (e) => e.codigo === 'SOLICITUD_INVALIDA');
});
test('QA-01: aprobación con fecha posterior a hoy responde 400; hoy mismo se acepta', () => {
  const hoy = '2026-12-10';
  assert.throws(() => validar({ ...base, fecha_aprobacion_cec: '2026-12-11', fecha_vencimiento_cec: '2027-12-11' }, PNG, hoy),
    (e) => e.codigo === 'SOLICITUD_INVALIDA' && /posterior a hoy/.test(e.message));
  assert.strictEqual(validar({ ...base, fecha_aprobacion_cec: hoy, fecha_vencimiento_cec: '2027-12-10' }, PNG, hoy).aprobacion, hoy);
});
