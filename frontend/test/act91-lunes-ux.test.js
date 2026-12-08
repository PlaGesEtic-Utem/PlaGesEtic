'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const fuente = fs.readFileSync(path.join(__dirname, '../flujo-real.js'), 'utf8');

test('U04: acceso para agregar participante solo desde estudio activo y aprobado', () => {
  assert.match(fuente, /act91LunesAgregarParticipante/);
  assert.match(fuente, /estudio\.e !== 'Activo' \|\| estudio\.cecOk !== true/);
  assert.match(fuente, /S\.b0pick = estudio\.id;\s*go\('b0'\);/);
});

test('U07: muestra resumen agregado de consentimiento con API por estudio', () => {
  assert.match(fuente, /resumen-consentimientos/);
  assert.match(fuente, /act91LunesResumenEstudio === S\.ceId/);
  assert.match(fuente, /Resumen de consentimientos del estudio/);
  assert.match(fuente, /Resume el consentimiento, no el asentimiento de menores/);
  assert.match(fuente, /Un error de resumen no debe bloquear la consulta de participantes/);
});

test('U12: sin consentimiento previo no ofrece reconsentimiento', () => {
  assert.match(fuente, /estados\.some\(x => x\.tipo === 'consentimiento' && x\.estado/);
  assert.match(fuente, /!\['revocado', 'sin_registro'\]\.includes\(x\.estado\)/);
  assert.match(fuente, /'act58ReconsForm'/);
});

test('U13: aviso de tabla solo cuando desborda horizontalmente', () => {
  assert.match(fuente, /tabla\.scrollWidth > tabla\.clientWidth \+ 2/);
  assert.match(fuente, /'act91-u13-ayuda'/);
  assert.match(fuente, /Desplázala horizontalmente/);
  assert.match(fuente, /!desborda && aviso/);
});

test('H-06: códigos recuperables solo mientras se muestran; copiar o descargar', () => {
  assert.match(fuente, /data-act91-codigo-recuperacion/);
  assert.match(fuente, /data-act="act91MfaCopiar"/);
  assert.match(fuente, /data-act="act91MfaDescargar"/);
  assert.match(fuente, /act74MfaEtapa !== 'recuperacion'/);
  assert.match(fuente, /navigator\.clipboard\.writeText\(textoCodigos\)/);
  assert.match(fuente, /new Blob\(\[textoCodigos\]/);
  assert.match(fuente, /descarga\.download = 'plagesetic-codigos-recuperacion\.txt'/);
  assert.match(fuente, /act74MfaCerrar\(\); \/\/ Borra los códigos del DOM/);
  assert.match(fuente, /archivo\s+NO está cifrado/);
});

test('U19: asteriscos visibles sin duplicar marcadores ni modificar campos', () => {
  assert.match(fuente, /#app input\[required\]/);
  assert.match(fuente, /etiqueta\.textContent\.includes\('\*'\)/);
  assert.match(fuente, /asterisco\.setAttribute\('aria-label', 'obligatorio'\)/);
  assert.match(fuente, /etiqueta\.append\(asterisco\)/);
});


test('U07: listado Mis estudios muestra conteo autorizado por estudio, sin simular ceros', () => {
  assert.match(fuente, /resumenesConsentimiento: new Map\(\)/);
  assert.match(fuente, /resultado\.datos\.map\(async e =>/);
  assert.match(fuente, /resumenesConsentimiento\.get\(e\.id_estudio\)/);
  assert.match(fuente, /<th>Consentimientos<\/th>/);
  assert.match(fuente, /No disponible<\/span>/);
  assert.match(fuente, /Number\.isInteger\(resumen\[campo\]\)/);
  assert.match(fuente, /tokenConsultado !== R2\.token/);
});

test('U19: Nuevo estudio marca los tres campos obligatorios del backend y explica la marca', () => {
  assert.match(fuente, /Los campos marcados con \* son obligatorios\./);
  for (const id of ['cc', 'cn', 'fi']) {
    assert.ok(fuente.includes('.replace(/(<input id="' + id + '"[^>]*)(>)/,'));
  }
  assert.match(fuente, /if \(S\.estudioNuevo && !val\('cn'\)\)/);
  assert.match(fuente, /if \(S\.estudioNuevo && !val\('fi'\)\)/);
  assert.match(fuente, /asterisco\.style\.color = 'var\(--err, #B42318\)'/);
});
