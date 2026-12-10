'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const flujo = fs.readFileSync(path.join(__dirname, '..', 'flujo-real.js'), 'utf8');
const pagina = fs.readFileSync(path.join(__dirname, '..', 'prototipo.html'), 'utf8');

test('1. Limpiar filtros vacía explícitamente ambas fechas', () => {
  assert.match(flujo, /accion === 'act91AuditLimpiar'[\s\S]*?'act91AuditDesde', 'act91AuditHasta'/);
  assert.match(flujo, /if \(campo\) campo\.value = ''/);
});
test('2. Auditoría muestra nombres legibles y filtros sin UUID visible', () => {
  assert.match(flujo, /function act91AuditNombreUsuario\(id\)/);
  assert.match(flujo, /function act91AuditNombreEstudio\(id\)/);
  assert.match(flujo, /act91AuditNombreUsuario\(a\.id_usuario\)/);
  assert.match(flujo, /act91AuditNombreEstudio\(a\.id_estudio\)/);
  assert.match(flujo, /<select id="act91AuditUsuario">/);
  assert.match(flujo, /<select id="act91AuditEstudio">/);
});
test('3. Responsable del estudio no edita permisos en la UI', () => {
  assert.match(flujo, /data-responsable="\$\{esResponsable\}"/);
  assert.match(flujo, /Permisos del responsable: no se editan desde aquí/);
  assert.match(flujo, /fila\?\.dataset\.responsable === 'true'/);
});
test('4. Pedir datos describe estudio, propósito y ZIP desidentificado', () => {
  assert.match(pagina, /d3:\['Solicitar datos desidentificados para análisis\./);
  assert.match(pagina, /participantes\.csv y LEEME\.txt/);
});
test('5. Activar un estudio refresca el listado paginado', () => {
  assert.match(flujo, /await api\('POST', '\/estudios\/'[\s\S]*?await cargarEstudios\(\);\s*await act80Consultar\(\)/);
});
test('6. El estado CEC viene de protocolos, no de estado del estudio', () => {
  assert.match(flujo, /cecPorEstudio: new Map\(\)/);
  assert.match(flujo, /encodeURIComponent\(e\.id_estudio\) \+ '\/protocolos'/);
  assert.match(flujo, /<td>\$\{act80Esc\(estadoCEC\)\}<\/td>/);
});
test('7. Pedir datos sin estudio abre d3 y solo la carga d1 requiere preselección', () => {
  assert.match(pagina, /d3:\(\)=>\{[\s\S]*?return shell\('d3',/);
  assert.ok(pagina.includes("if(id==='d1'&&!S.fstudy)id='d2';"),
    'La navegación de d1 sigue pidiendo elegir estudio antes');
  assert.ok(!pagina.includes("if((id==='d1'||id==='d3')&&!S.fstudy)id='d2';"),
    'Pedir datos (d3) no debe redirigir a Archivos (d2)');
});
test('8. Archivos habla únicamente de documentos de consentimiento', () => {
  assert.match(pagina, /d2:\['Consultar versiones PDF de consentimiento y asentimiento del estudio\./);
});
test('9. Ingreso no precarga credenciales ni presenta cuentas de ejemplo', () => {
  assert.match(flujo, /<input id="u" type="email" value="" autocomplete="username">/);
  assert.match(flujo, /<input id="pw" type="password" value="" autocomplete="current-password">/);
  assert.doesNotMatch(flujo, /Usuarios de prueba: test_\[rol\]/);
});
test('10. Oculta Pendientes ficticios del prototipo', () => {
  assert.match(pagina, /const TD=\[\]; \/\/ Pendientes del prototipo omitidos/);
  assert.doesNotMatch(pagina, /<h3 class="h3x">Pendientes<\/h3>/);
});
test('11. El QR muestra instrucciones para quien configura MFA', () => {
  assert.match(flujo, /Después escribe el código de 6 dígitos que muestra la aplicación/);
  assert.doesNotMatch(flujo, /Se genera desde la API real y todavía/);
});
test('12. Contraseña temporal vencida ofrece pasos de recuperación', () => {
  assert.match(flujo, /e\.codigo === 'PASSWORD_TEMPORAL_VENCIDA'/);
  assert.match(flujo, /Pide al Director o a Soporte que te generen una nueva/);
});
