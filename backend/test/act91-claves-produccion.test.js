'use strict';
/** Act. 91 · Act. 82: en producción la API no arranca con los secretos de ejemplo. */
const test = require('node:test');
const assert = require('node:assert');
const { cargarConfig, VALORES_EJEMPLO } = require('../src/config');

const base = { DB_HOST: 'db', DB_NAME: 'plagesetic', DB_USER: 'app', DB_PASSWORD: 'x' };
const propios = { JWT_SECRET: 'a'.repeat(48), CLAVE_CIFRADO: 'b3RyYS1jbGF2ZS1kZS1wcnVlYmEtZGUtMzItYnl0ZXM=' };

test('Producción con JWT_SECRET de ejemplo no arranca', () => {
  assert.throws(() => cargarConfig({ ...base, ...propios, NODE_ENV: 'production', JWT_SECRET: VALORES_EJEMPLO.JWT_SECRET }), /JWT_SECRET/);
});

test('Producción con CLAVE_CIFRADO de ejemplo no arranca', () => {
  assert.throws(() => cargarConfig({ ...base, ...propios, NODE_ENV: 'production', CLAVE_CIFRADO: VALORES_EJEMPLO.CLAVE_CIFRADO }), /CLAVE_CIFRADO/);
});

test('Producción sin secretos o con JWT_SECRET corto no arranca', () => {
  assert.throws(() => cargarConfig({ ...base, NODE_ENV: 'production' }), /JWT_SECRET y CLAVE_CIFRADO/);
  assert.throws(() => cargarConfig({ ...base, ...propios, NODE_ENV: 'production', JWT_SECRET: 'corto' }), /JWT_SECRET/);
});

test('Producción con secretos propios arranca', () => {
  assert.strictEqual(cargarConfig({ ...base, ...propios, NODE_ENV: 'production' }).entorno, 'production');
});

test('Desarrollo acepta los valores de ejemplo', () => {
  assert.strictEqual(cargarConfig({ ...base, ...VALORES_EJEMPLO, NODE_ENV: 'development' }).entorno, 'development');
});

test('El error no muestra el valor del secreto', () => {
  assert.throws(() => cargarConfig({ ...base, ...propios, NODE_ENV: 'production', JWT_SECRET: 'secreto-corto-123' }),
    (e) => !e.message.includes('secreto-corto-123'));
});