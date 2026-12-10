'use strict';

/*
 * Funcionales HTTP reales del PR #77.
 * Solo corre en una base PostgreSQL descartable llamada plagesetic_ci.
 * Usa cuentas, estudio e identidad completamente sinteticos.
 */
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { once } = require('node:events');

const habilitado = process.env.ACT91_FUNC_PG === '1';
test('Act91: HTTP real + PostgreSQL (H-01, H-18, H-20)', {
  skip: habilitado ? false : 'ACT91_FUNC_PG=1 y PostgreSQL temporal requerido'
}, async t => {
  assert.equal(process.env.DB_NAME, 'plagesetic_ci',
    'La prueba solo puede correr en la base temporal plagesetic_ci');
  assert.equal(process.env.CI, 'true',
    'Prohibido ejecutar esta prueba fuera de GitHub Actions');

  const carpetaTemporal = path.join(require('node:os').tmpdir(),
    'plagesetic-act91-ci-' + crypto.randomBytes(6).toString('hex'));
  process.env.ALMACENAMIENTO_DIR = carpetaTemporal;

  const { Pool } = require('pg');
  const jwt = require('jsonwebtoken');
  const { cifrar, huella } = require('../src/utils/cifrado');
  const { cargarConfig } = require('../src/config');
  const { iniciarPool, cerrarPool } = require('../src/db/pool');
  const { crearApp } = require('../src/app');

  const admin = new Pool({
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT || '5432'),
    database: process.env.DB_NAME,
    user: process.env.CI_PG_OWNER_USER,
    password: process.env.CI_PG_OWNER_PASSWORD
  });
  let server = null;
  t.after(async () => {
    if (server) {
      server.closeAllConnections?.();
      await new Promise(resolve => server.close(resolve));
    }
    await cerrarPool();
    await admin.end();
    await fs.promises.rm(carpetaTemporal, { recursive: true, force: true });
  });

  const init = ['01_esquema_der_v3.sql', '02_restricciones_der_v3.sql',
    '04_roles_base.sql', '05_permisos_base.sql'];
  for (const archivo of init) {
    const sql = fs.readFileSync(path.join(__dirname, '../db/init', archivo), 'utf8');
    await admin.query(sql);
  }

  // Credenciales aleatorias usadas solo durante esta ejecucion.
  const claveAplicacion = crypto.randomBytes(24).toString('hex');
  process.env.DB_USER = 'plagesetic_ci_app';
  process.env.DB_PASSWORD = claveAplicacion;
  process.env.JWT_SECRET = crypto.randomBytes(32).toString('hex');
  process.env.CLAVE_CIFRADO = crypto.randomBytes(32).toString('base64');
  await admin.query("CREATE ROLE plagesetic_ci_app LOGIN PASSWORD '" + claveAplicacion + "'");
  await admin.query('GRANT CONNECT ON DATABASE plagesetic_ci TO plagesetic_ci_app');
  await admin.query('GRANT USAGE ON SCHEMA identity_schema, ethics_schema, research_schema, security_schema TO plagesetic_ci_app');
  await admin.query('GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA identity_schema, ethics_schema, research_schema, security_schema TO plagesetic_ci_app');
  await admin.query('REVOKE UPDATE, DELETE, TRUNCATE ON security_schema.auditoria, ethics_schema.evento_consentimiento FROM plagesetic_ci_app');

  const id = () => crypto.randomUUID();
  const ids = {
    director: id(), investigador: id(), asistente: id(), estudiante: id(),
    estudio: id(), identidad: id(), participante: id(), participacion: id(),
    autorizacion: id()
  };
  const sufijo = crypto.randomBytes(4).toString('hex');
  const correo = rol => rol.toLowerCase() + '-' + sufijo + '@uxlab.test';
  const cuentas = [
    ['Director', ids.director], ['Investigador', ids.investigador],
    ['Asistente', ids.asistente], ['Estudiante', ids.estudiante]
  ];
  for (const [rol, usuario] of cuentas) {
    await admin.query(
      'INSERT INTO security_schema.usuario ' +
      '(id_usuario, nombre, correo, hash_password, debe_cambiar_password, ' +
      'mfa_activo, id_rol, activo, fecha_creacion, fecha_expiracion) ' +
      "VALUES ($1, $2::text, $3, 'hash-ci-no-autenticable', false, true, " +
      '(SELECT id_rol FROM security_schema.rol WHERE nombre_rol=$4::text), true, now(), ' +
      "CASE WHEN $4::text = 'Estudiante' THEN now() + interval '30 days' ELSE NULL END)",
      [usuario, rol + ' de prueba', correo(rol), rol]
    );
  }
  await admin.query(
    'INSERT INTO research_schema.estudio ' +
    '(id_estudio, codigo_estudio, nombre, id_responsable, estado, fecha_inicio) ' +
    "VALUES ($1, $2, 'Estudio sintetico CI', $3, 'activo', CURRENT_DATE)",
    [ids.estudio, 'CI' + sufijo.toUpperCase(), ids.investigador]
  );
  for (const [usuario, cargar, modificar] of [
    [ids.investigador, true, true], [ids.asistente, true, false]
  ]) {
    await admin.query(
      'INSERT INTO security_schema.membresia_estudio ' +
      '(id_usuario, id_estudio, id_otorgante, fecha_inicio, ' +
      'puede_consultar, puede_cargar, puede_modificar, puede_descargar, puede_exportar) ' +
      'VALUES ($1,$2,$3,CURRENT_DATE,true,$4,$5,false,false)',
      [usuario, ids.estudio, ids.investigador, cargar, modificar]
    );
  }

  const ux = 'UXL-ABCDEFGH';
  const rut = '11111111-1';
  const nombre = 'Identidad Sintetica CI';
  await admin.query(
    'INSERT INTO identity_schema.identidad ' +
    '(id_identidad, ux_lab_id, rut_cifrado, rut_hash, nombre_cifrado, ' +
    'correo_cifrado, correo_hash, telefono_cifrado, tipo, ' +
    'fecha_nacimiento, fecha_registro) ' +
    "VALUES ($1,$2,$3,$4,$5,$6,$7,$8,'participante',DATE '2000-01-01',now())",
    [ids.identidad, ux, cifrar(rut), huella(rut), cifrar(nombre),
      cifrar('identidad-sintetica@uxlab.test'),
      huella('identidad-sintetica@uxlab.test'), cifrar('+56900000000')]
  );
  await admin.query(
    'INSERT INTO research_schema.participante (id_participante,estado,fecha_registro) ' +
    "VALUES ($1,'activo',now())", [ids.participante]
  );
  await admin.query(
    'INSERT INTO identity_schema.vinculo_identidad (id_identidad,id_participante) ' +
    'VALUES ($1,$2)', [ids.identidad, ids.participante]
  );
  await admin.query(
    'INSERT INTO research_schema.participacion ' +
    '(id_participacion,id_participante,id_estudio,codigo_seudonimo, ' +
    'fecha_inicio,es_menor_al_enrolar,estado) ' +
    "VALUES ($1,$2,$3,$4,CURRENT_DATE,false,'activo')",
    [ids.participacion, ids.participante, ids.estudio, 'P-' + sufijo.toUpperCase()]
  );

  const tokens = {};
  for (const [rol, usuario] of cuentas) {
    const token = jwt.sign({ sub: usuario }, process.env.JWT_SECRET, { expiresIn: '1h' });
    const hash = crypto.createHash('sha256').update(token).digest('hex');
    await admin.query(
      'INSERT INTO security_schema.sesion_usuario ' +
      '(id_usuario,token_hash,fecha_inicio,fecha_expiracion,ip) ' +
      "VALUES ($1,$2,now(),now()+interval '1 hour','127.0.0.1')",
      [usuario, hash]
    );
    tokens[rol] = token;
  }

  const pool = iniciarPool(cargarConfig().db);
  server = crearApp({ pool }).listen(0, '127.0.0.1');
  await once(server, 'listening');
  async function pedir(rol, ruta, metodo = 'GET', cuerpo) {
    const respuesta = await fetch('http://127.0.0.1:' + server.address().port + ruta, {
      method: metodo,
      headers: {
        Authorization: 'Bearer ' + tokens[rol],
        ...(cuerpo ? { 'Content-Type': 'application/json' } : {})
      },
      body: cuerpo ? JSON.stringify(cuerpo) : undefined
    });
    return {
      estado: respuesta.status,
      cache: respuesta.headers.get('cache-control'),
      datos: await respuesta.json()
    };
  }

  const permisos = '/estudios/' + ids.estudio + '/permisos-actuales';
  const membresias = '/estudios/' + ids.estudio + '/membresias';
  const identidad = '/participaciones/' + ids.participacion + '/permiso-desenmascarar';
  const desenmascarar = '/identidades/' + ux + '/desenmascarar';
  const motivo = { id_estudio: ids.estudio,
    justificacion: 'Prueba funcional sintetica con permiso autorizado' };

  await t.test('U07: resumen agregado real de consentimiento no filtra identidades', async () => {
    const ruta = '/estudios/' + ids.estudio + '/participaciones/resumen-consentimientos';
    const investigador = await pedir('Investigador', ruta);
    assert.equal(investigador.estado, 200, JSON.stringify(investigador.datos));
    assert.equal(investigador.cache, 'no-store');
    assert.deepEqual(investigador.datos, {
      total: 1, sin_registro: 1, otorgado: 0,
      pendiente_reconsentir: 0, negado: 0, revocado: 0
    });
    const asistente = await pedir('Asistente', ruta);
    assert.equal(asistente.estado, 200, JSON.stringify(asistente.datos));
    // Desde el 10-12-2026 el Director inscribe y registra consentimientos: ve el mismo resumen, sin identidades.
    const director = await pedir('Director', ruta);
    assert.equal(director.estado, 200, JSON.stringify(director.datos));
    assert.deepEqual(director.datos, investigador.datos);
    assert.equal(Object.hasOwn(investigador.datos, 'id_participacion'), false);
    assert.equal(Object.hasOwn(investigador.datos, 'correo'), false);
  });

  await t.test('H-20: investigador con permiso efectivo ve carga habilitada', async () => {
    const r = await pedir('Investigador', permisos);
    assert.equal(r.estado, 200, JSON.stringify(r.datos));
    assert.deepEqual(r.datos, { puede_cargar: true });
    assert.equal(r.cache, 'no-store');
  });
  await t.test('H-20: asistente aun con membresia de carga no tiene RBAC PDF', async () => {
    const r = await pedir('Asistente', permisos);
    assert.equal(r.estado, 200, JSON.stringify(r.datos));
    assert.deepEqual(r.datos, { puede_cargar: false });
  });
  await t.test('H-20: director sin permiso especifico de PDF no ve carga', async () => {
    const r = await pedir('Director', permisos);
    assert.equal(r.estado, 200, JSON.stringify(r.datos));
    assert.deepEqual(r.datos, { puede_cargar: false });
  });
  await t.test('H-20: estudiante sin membresia no puede ver capacidad', async () => {
    const r = await pedir('Estudiante', permisos);
    assert.equal(r.estado, 403, JSON.stringify(r.datos));
    assert.equal(Object.hasOwn(r.datos, 'puede_cargar'), false);
  });
  await t.test('H-20: servidor deniega POST PDF al asistente sin RBAC', async () => {
    const r = await pedir('Asistente',
      '/estudios/' + ids.estudio + '/documentos-consentimiento', 'POST');
    assert.equal(r.estado, 403, JSON.stringify(r.datos));
  });
  await t.test('H-20: retirar puede_cargar deshabilita inmediatamente al investigador', async () => {
    await admin.query(
      'UPDATE security_schema.membresia_estudio SET puede_cargar=false ' +
      'WHERE id_usuario=$1 AND id_estudio=$2', [ids.investigador, ids.estudio]
    );
    const r = await pedir('Investigador', permisos);
    assert.equal(r.estado, 200, JSON.stringify(r.datos));
    assert.deepEqual(r.datos, { puede_cargar: false });
    const post = await pedir('Investigador',
      '/estudios/' + ids.estudio + '/documentos-consentimiento', 'POST');
    assert.equal(post.estado, 403, JSON.stringify(post.datos));
    await admin.query(
      'UPDATE security_schema.membresia_estudio SET puede_cargar=true ' +
      'WHERE id_usuario=$1 AND id_estudio=$2', [ids.investigador, ids.estudio]
    );
  });

  const permisosNuevos = {
    puede_consultar: true, puede_cargar: false,
    puede_modificar: false, puede_descargar: false, puede_exportar: false
  };
  await t.test('H-01: asignacion por correo normalizado crea membresia real', async () => {
    const r = await pedir('Investigador', membresias, 'POST', {
      correo_usuario: '  ' + correo('Estudiante').toUpperCase() + '  ',
      ...permisosNuevos
    });
    assert.equal(r.estado, 201, JSON.stringify(r.datos));
    assert.equal(r.datos.correo.toLowerCase(), correo('Estudiante'));
    assert.equal(r.datos.nombre_rol, 'Estudiante');
    assert.equal(r.datos.puede_consultar, true);
    assert.equal(Object.hasOwn(r.datos, 'hash_password'), false);
  });
  await t.test('H-01: cuenta existente con membresia vigente no se duplica', async () => {
    const r = await pedir('Investigador', membresias, 'POST', {
      correo_usuario: correo('Estudiante'), ...permisosNuevos
    });
    assert.equal(r.estado, 409, JSON.stringify(r.datos));
  });
  await t.test('H-01: correo inexistente se rechaza', async () => {
    const r = await pedir('Investigador', membresias, 'POST', {
      correo_usuario: 'nunca-creado@uxlab.test', ...permisosNuevos
    });
    assert.equal(r.estado, 404, JSON.stringify(r.datos));
  });
  await t.test('H-01: correo invalido no se acepta', async () => {
    const r = await pedir('Investigador', membresias, 'POST', {
      correo_usuario: 'correo-sin-arroba', ...permisosNuevos
    });
    assert.equal(r.estado, 400, JSON.stringify(r.datos));
  });
  await t.test('H-01: identidades tecnicas y correo juntos no se aceptan', async () => {
    const r = await pedir('Investigador', membresias, 'POST', {
      correo_usuario: correo('Estudiante'),
      id_usuario: ids.estudiante, ...permisosNuevos
    });
    assert.equal(r.estado, 400, JSON.stringify(r.datos));
  });

  await t.test('H-18: Director ve el historial de consentimiento sin identidad y conserva acceso a capacidad', async () => {
    const consentimiento = await pedir('Director',
      '/participaciones/' + ids.participacion + '/consentimientos');
    assert.equal(consentimiento.estado, 200, JSON.stringify(consentimiento.datos));
    for (const campo of ['rut', 'nombre', 'correo', 'telefono', 'ux_lab_id']) {
      assert.equal(Object.hasOwn(consentimiento.datos, campo), false, campo);
    }
    const capacidad = await pedir('Director', identidad);
    assert.equal(capacidad.estado, 200, JSON.stringify(capacidad.datos));
    assert.deepEqual(capacidad.datos, { permitido: true });
    assert.equal(capacidad.cache, 'no-store');
  });
  await t.test('H-18: director habilitado, respuesta no revela identidad', async () => {
    const r = await pedir('Director', identidad);
    assert.equal(r.estado, 200, JSON.stringify(r.datos));
    assert.deepEqual(r.datos, { permitido: true });
    assert.equal(r.cache, 'no-store');
  });
  await t.test('H-18: investigador sin autorizacion no ve desenmascarar', async () => {
    const r = await pedir('Investigador', identidad);
    assert.equal(r.estado, 200, JSON.stringify(r.datos));
    assert.deepEqual(r.datos, { permitido: false });
  });
  await t.test('H-18: asistente sin autorizacion no ve desenmascarar', async () => {
    const r = await pedir('Asistente', identidad);
    assert.equal(r.estado, 200, JSON.stringify(r.datos));
    assert.deepEqual(r.datos, { permitido: false });
    const post = await pedir('Asistente', desenmascarar, 'POST', motivo);
    assert.equal(post.estado, 403, JSON.stringify(post.datos));
  });

  await admin.query(
    'INSERT INTO security_schema.autorizacion ' +
    '(id_autorizacion,id_usuario,id_estudio,tipo,recurso,id_registro_objetivo, ' +
    'motivo,estado,id_autorizador,fecha_solicitud,fecha_resolucion,fecha_vencimiento) ' +
    "VALUES ($1,$2,$3,'ver_identidad','identidad',$4,'Prueba sintetica', " +
    "'aprobada',$5,now(),now(),now()+interval '1 hour')",
    [ids.autorizacion, ids.asistente, ids.estudio, ids.identidad, ids.director]
  );
  await t.test('H-18: autorizacion aprobada vigente habilita al asistente', async () => {
    const r = await pedir('Asistente', identidad);
    assert.equal(r.estado, 200, JSON.stringify(r.datos));
    assert.deepEqual(r.datos, { permitido: true });
  });
  await t.test('H-18: POST autorizado descifra solo identidad sintetica', async () => {
    const r = await pedir('Asistente', desenmascarar, 'POST', motivo);
    assert.equal(r.estado, 200, JSON.stringify(r.datos));
    assert.equal(r.cache, 'no-store');
    assert.equal(r.datos.nombre, nombre);
    assert.equal(r.datos.ux_lab_id, ux);
    assert.equal(Object.hasOwn(r.datos, 'id_identidad'), false);
    assert.equal(Object.hasOwn(r.datos, 'nombre_cifrado'), false);
  });
  await admin.query(
    "UPDATE security_schema.autorizacion SET fecha_vencimiento=now()-interval '1 minute' " +
    'WHERE id_autorizacion=$1', [ids.autorizacion]
  );
  await t.test('H-18: autorizacion vencida oculta accion y bloquea POST', async () => {
    const r = await pedir('Asistente', identidad);
    assert.equal(r.estado, 200, JSON.stringify(r.datos));
    assert.deepEqual(r.datos, { permitido: false });
    const post = await pedir('Asistente', desenmascarar, 'POST', motivo);
    assert.equal(post.estado, 403, JSON.stringify(post.datos));
  });
  await t.test('H-20: investigador puede subir PDF sintetico y consultar su version', async () => {
    // PDF simple valido, con referencias y tabla xref calculadas.
    const objetos = [
      '<< /Type /Catalog /Pages 2 0 R >>',
      '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
      '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 200 200] >>'
    ];
    let cuerpoPdf = '%PDF-1.4\n';
    const desplazamientos = [0];
    for (let n = 0; n < objetos.length; n++) {
      desplazamientos.push(Buffer.byteLength(cuerpoPdf));
      cuerpoPdf += (n + 1) + ' 0 obj\n' + objetos[n] + '\nendobj\n';
    }
    const inicioXref = Buffer.byteLength(cuerpoPdf);
    cuerpoPdf += 'xref\n0 4\n0000000000 65535 f \n';
    for (const offset of desplazamientos.slice(1)) {
      cuerpoPdf += String(offset).padStart(10, '0') + ' 00000 n \n';
    }
    cuerpoPdf += 'trailer\n<< /Size 4 /Root 1 0 R >>\nstartxref\n' +
      inicioXref + '\n%%EOF\n';
    const pdf = new Blob([cuerpoPdf], { type: 'application/pdf' });
    const formulario = new FormData();
    formulario.append('tipo', 'consentimiento');
    formulario.append('version', 'v1.0');
    formulario.append('archivo', pdf, 'consentimiento-ci.pdf');
    const res = await fetch('http://127.0.0.1:' + server.address().port +
      '/estudios/' + ids.estudio + '/documentos-consentimiento', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + tokens.Investigador },
      body: formulario
    });
    const datos = await res.json();
    assert.equal(res.status, 201, JSON.stringify(datos));
    assert.equal(datos.version, 'v1.0');
    assert.equal(Object.hasOwn(datos, 'documento_ruta'), false);
    const listado = await pedir('Investigador',
      '/estudios/' + ids.estudio + '/documentos-consentimiento');
    assert.equal(listado.estado, 200, JSON.stringify(listado.datos));
    const elementos = Array.isArray(listado.datos)
      ? listado.datos : (listado.datos.datos || []);
    assert.ok(elementos.some(d => d.tipo === 'consentimiento' &&
      d.version === 'v1.0' && d.vigente === true));
  });

  await t.test('Auditoria real: desenmascaramiento trazado e inmutable', async () => {
    // El POST autorizado registra auditoria antes de devolver datos personales.
    const { rows } = await pool.query(
      'SELECT id_auditoria, id_estudio, id_autorizacion, justificacion, resultado ' +
      'FROM security_schema.auditoria ' +
      "WHERE id_usuario=$1 AND entidad='identidad' AND accion='desenmascarar' " +
      "AND resultado='exito' ORDER BY fecha_hora DESC LIMIT 1",
      [ids.asistente]
    );
    assert.equal(rows.length, 1);
    const evento = rows[0];
    assert.equal(evento.id_estudio, ids.estudio);
    assert.equal(evento.id_autorizacion, ids.autorizacion);
    assert.equal(evento.justificacion, motivo.justificacion);
    await assert.rejects(
      pool.query('UPDATE security_schema.auditoria SET resultado=$2 WHERE id_auditoria=$1',
        [evento.id_auditoria, 'error'])
    );
    await assert.rejects(
      pool.query('DELETE FROM security_schema.auditoria WHERE id_auditoria=$1',
        [evento.id_auditoria])
    );
    const verificacion = await pool.query(
      'SELECT resultado FROM security_schema.auditoria WHERE id_auditoria=$1',
      [evento.id_auditoria]
    );
    assert.equal(verificacion.rows[0].resultado, 'exito');
  });

});
