'use strict';

/**
 * D16 · El Investigador ve la auditoría de los estudios donde es responsable.
 *
 * Con una BD simulada se revisa:
 * - Director: GET /auditoria sin restricción de estudio (como antes).
 * - Investigador: 200, y la consulta lleva el filtro por estudio.id_responsable
 *   con su propio id, también si pide otro id_estudio o exporta el CSV.
 * - Asistente (sin el permiso): 403 y no se consulta la bitácora.
 */

const { describe, it, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { once } = require('node:events');

process.env.DB_HOST = process.env.DB_HOST || 'localhost';
process.env.DB_NAME = process.env.DB_NAME || 'plagesetic_test';
process.env.DB_USER = process.env.DB_USER || 'usuario_test';
process.env.DB_PASSWORD = process.env.DB_PASSWORD || 'clave_test';
process.env.JWT_SECRET = 'secreto-solo-para-pruebas';

const jwt = require('jsonwebtoken');

const DIRECTOR = '11111111-1111-4111-8111-111111111111';
const INVESTIGADOR = '22222222-2222-4222-8222-222222222222';
const ASISTENTE = '44444444-4444-4444-8444-444444444444';
const OTRO_ESTUDIO = '55555555-5555-4555-8555-555555555555';

const PERMISOS = {
  Director: 'global',
  Investigador: 'estudio',
};

const sesiones = new Map();
const consultas = [];

const bdFalsa = {
  async query(sql, params = []) {
    const texto = sql.replace(/\s+/g, ' ').trim();
    consultas.push({ sql: texto, params: [...params] });

    if (
      texto.startsWith('UPDATE security_schema.sesion_usuario') ||
      texto.includes('FROM security_schema.sesion_usuario')
    ) {
      const sesion = sesiones.get(params[0]);
      if (texto.startsWith('UPDATE') && !texto.includes('RETURNING')) {
        return { rows: [], rowCount: sesion ? 1 : 0 };
      }
      return {
        rows: sesion ? [{
          id_sesion: sesion.id_sesion,
          id_usuario: sesion.id_usuario,
          nombre_rol: sesion.nombre_rol,
          debe_cambiar_password: false,
        }] : [],
        rowCount: sesion ? 1 : 0,
      };
    }

    if (texto.includes('FROM security_schema.permiso')) {
      const [rol, recurso, accion] = params;
      const alcance = recurso === 'auditoria' && accion === 'leer' ? PERMISOS[rol] : null;
      return { rows: alcance ? [{ alcance }] : [] };
    }

    if (texto.startsWith('INSERT INTO security_schema.auditoria')) {
      return { rows: [], rowCount: 1 };
    }

    if (texto.includes('COUNT(*)') && texto.includes('security_schema.auditoria')) {
      return { rows: [{ total: 0 }] };
    }

    if (texto.includes('FROM security_schema.auditoria')) {
      return { rows: [] };
    }

    throw new Error(`Consulta SQL no simulada: ${texto.slice(0, 150)}`);
  },
};

require('../src/db/pool').obtenerPool = () => bdFalsa;

const { crearApp } = require('../src/app');

function crearToken(idUsuario, rol) {
  const token = jwt.sign({ sub: idUsuario }, process.env.JWT_SECRET, { expiresIn: '1h' });
  const hash = crypto.createHash('sha256').update(token).digest('hex');
  sesiones.set(hash, { id_sesion: crypto.randomUUID(), id_usuario: idUsuario, nombre_rol: rol });
  return token;
}

async function iniciar() {
  const servidor = crearApp({ pool: bdFalsa }).listen(0, '127.0.0.1');
  await once(servidor, 'listening');
  return {
    base: `http://127.0.0.1:${servidor.address().port}`,
    cerrar: () => new Promise((resolver) => {
      servidor.closeAllConnections?.();
      servidor.close(resolver);
    }),
  };
}

async function pedir(servidor, ruta, token) {
  const r = await fetch(servidor.base + ruta, { headers: { Authorization: `Bearer ${token}` } });
  return { status: r.status, texto: await r.text() };
}

// Solo las lecturas de la bitácora (no el INSERT de la propia auditoría).
const lecturas = () => consultas.filter((c) =>
  c.sql.includes('FROM security_schema.auditoria') && !c.sql.startsWith('INSERT'));

const filtraPorResponsable = (c) => c.sql.includes('e.id_responsable = $');

describe('D16 · GET /auditoria según el rol', () => {
  let servidor;

  before(async () => { servidor = await iniciar(); });
  after(async () => { await servidor.cerrar(); });
  beforeEach(() => { consultas.length = 0; sesiones.clear(); });

  it('Director: ve toda la bitácora, sin filtro por responsable', async () => {
    const r = await pedir(servidor, '/auditoria', crearToken(DIRECTOR, 'Director'));
    assert.equal(r.status, 200);
    assert.ok(lecturas().length > 0);
    assert.ok(lecturas().every((c) => !filtraPorResponsable(c)));
  });

  it('Investigador: 200 y solo los estudios donde es responsable', async () => {
    const r = await pedir(servidor, '/auditoria', crearToken(INVESTIGADOR, 'Investigador'));
    assert.equal(r.status, 200);
    assert.ok(lecturas().length > 0);
    for (const c of lecturas()) {
      assert.ok(filtraPorResponsable(c), 'falta el filtro por responsable');
      assert.ok(c.params.includes(INVESTIGADOR));
    }
  });

  it('Investigador: pedir otro id_estudio no quita el filtro', async () => {
    const r = await pedir(servidor, `/auditoria?id_estudio=${OTRO_ESTUDIO}`,
      crearToken(INVESTIGADOR, 'Investigador'));
    assert.equal(r.status, 200);
    for (const c of lecturas()) {
      assert.ok(filtraPorResponsable(c));
      assert.ok(c.params.includes(INVESTIGADOR));
      assert.ok(c.params.includes(OTRO_ESTUDIO));
    }
  });

  it('Investigador: la exportación CSV también queda limitada', async () => {
    const r = await pedir(servidor, '/auditoria/exportar', crearToken(INVESTIGADOR, 'Investigador'));
    assert.equal(r.status, 200);
    assert.ok(lecturas().length > 0);
    assert.ok(lecturas().every(filtraPorResponsable));
  });

  it('Asistente (sin el permiso): 403 y no se lee la bitácora', async () => {
    const r = await pedir(servidor, '/auditoria', crearToken(ASISTENTE, 'Asistente'));
    assert.equal(r.status, 403);
    assert.equal(lecturas().length, 0);
  });
});
