'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const leer = ruta => fs.readFileSync(path.join(__dirname, '../src', ruta), 'utf8');

test('H-01: otorgar membresía resuelve correo exacto sin listar cuentas', async () => {
  let buscado = null;
  let idGuardado = null;
  const id = '11111111-1111-4111-8111-111111111111';
  const repo = {
    usuarioParaMembresiaPorCorreo: async correo => {
      buscado = correo;
      return { id_usuario: id, activo: true, nombre_rol: 'Asistente', fecha_expiracion: null };
    },
    buscarPorUsuario: async () => null,
    guardar: async (_estudio, usuario) => {
      idGuardado = usuario;
      return '22222222-2222-4222-8222-222222222222';
    },
    obtener: async idMembresia => ({
      id_membresia: idMembresia, id_estudio: '33333333-3333-4333-8333-333333333333'
    })
  };
  const mod = { exports: {} };
  class ErrorApi extends Error {
    constructor(status, codigo, mensaje) { super(mensaje); this.status = status; this.codigo = codigo; }
  }
  const errores = {
    solicitudInvalida: mensaje => new ErrorApi(400, 'SOLICITUD_INVALIDA', mensaje),
    noEncontrado: mensaje => new ErrorApi(404, 'NO_ENCONTRADO', mensaje)
  };
  vm.runInNewContext(leer('services/membresiasService.js'), {
    module: mod,
    exports: mod.exports,
    require: nombre => nombre.includes('membresiasRepository') ? repo : { ErrorApi, errores }
  });
  const servicio = mod.exports;
  const actor = { id_usuario: '44444444-4444-4444-8444-444444444444' };
  const respuesta = await servicio.otorgar('33333333-3333-4333-8333-333333333333',
    { correo_usuario: '  PERSONA@EXAMPLE.TEST  ', puede_cargar: true }, actor);
  assert.equal(buscado, 'persona@example.test');
  assert.equal(idGuardado, id);
  assert.equal(respuesta.id_membresia, '22222222-2222-4222-8222-222222222222');
  await assert.rejects(() => servicio.otorgar('estudio', { correo_usuario: 'incorrecto' }, actor),
    e => e.codigo === 'SOLICITUD_INVALIDA');
  await assert.rejects(() => servicio.otorgar('estudio',
    { correo_usuario: 'a@example.test', id_usuario: id }, actor),
    e => e.codigo === 'SOLICITUD_INVALIDA');
});
test('H-20: el permiso de carga se obtiene del acceso vigente y no del rol solo', () => {
  const fuente = leer('routes/estudios.js');
  assert.ok(fuente.includes("'/:idEstudio/permisos-actuales'"));
  assert.ok(fuente.includes("alcanceDelPermiso("));
  assert.ok(fuente.includes("'documento_consentimiento', 'crear'"));
  assert.ok(fuente.includes("req.acceso?.permisos?.puede_cargar === true"));
  assert.ok(fuente.includes("alcance === 'global'"));
  assert.ok(fuente.includes("res.json({ puede_cargar:"));
  assert.ok(fuente.includes("Cache-Control"));
  // La matriz inicial da crear documentos solo a Investigador (no a Director/Asistente).
  const permisos = fs.readFileSync(
    path.join(__dirname, '../db/init/05_permisos_base.sql'), 'utf8'
  );
  assert.match(permisos, /\('Investigador','documento_consentimiento','crear','estudio'\)/);
  assert.doesNotMatch(permisos, /\('(?:Director|Asistente)','documento_consentimiento','crear'/);
});
test('H-18: la capacidad no devuelve datos de identidad y respeta autorizaciones', async () => {
  const mod = { exports: {} };
  let autorizado = false;
  const db = {
    query: async sql => {
      if (sql.includes('FROM research_schema.participacion')) return {
        rows: [{ id_identidad: '99999999-9999-4999-8999-999999999999' }]
      };
      if (sql.includes('FROM security_schema.autorizacion')) return {
        rows: autorizado ? [{ id_autorizacion: '88888888-8888-4888-8888-888888888888' }] : []
      };
      throw new Error('Consulta inesperada');
    }
  };
  vm.runInNewContext(leer('middlewares/accesoIdentidad.js'), {
    module: mod, exports: mod.exports,
    require: nombre => nombre === '../config/db' ? db :
      nombre === '../utils/errores' ? { errores: {} } : { requierePermiso: () => () => {} }
  });
  async function consultar(rol) {
    let cuerpo = null;
    let cache = null;
    let error = null;
    await mod.exports.permisoDesenmascararParticipacion({
      params: { idParticipacion: '66666666-6666-4666-8666-666666666666',
        idEstudio: '33333333-3333-4333-8333-333333333333' },
      usuario: { nombre_rol: rol, id_usuario: '44444444-4444-4444-8444-444444444444' }
    }, {
      json: v => { cuerpo = v; },
      set: (k, v) => { if (k === 'Cache-Control') cache = v; }
    }, e => { error = e; });
    assert.equal(error, null);
    assert.equal(cache, 'no-store');
    assert.deepEqual(Object.keys(cuerpo), ['permitido']);
    return cuerpo.permitido;
  }
  assert.equal(await consultar('Director'), true);
  assert.equal(await consultar('Investigador'), false);
  autorizado = true;
  assert.equal(await consultar('Asistente'), true);
  const rutas = leer('routes/protegidas.js');
  assert.ok(rutas.includes("'/participaciones/:idParticipacion/permiso-desenmascarar'"));
  assert.ok(rutas.includes("permisoEstudio: 'puede_consultar'"));
});
