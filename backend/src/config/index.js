'use strict';
/**
 * Configuración por variables de entorno.
 * Falla al arrancar si falta una variable obligatoria: es mejor no levantar
 * que levantar con una configuración incompleta.
 */
require('dotenv').config();

const OBLIGATORIAS = ['DB_HOST', 'DB_NAME', 'DB_USER', 'DB_PASSWORD'];


// Valores de .env.example: sirven para desarrollo, nunca en producción (Act. 82, Act. 91).
const VALORES_EJEMPLO = {
  JWT_SECRET: 'cambiar_por_un_secreto_largo_y_aleatorio',
  CLAVE_CIFRADO: 'cGxhR2VzRXRpYy1zb2xvLWRlc2Fycm9sbG8tMzJieXQ=',
};
const LARGO_MINIMO_JWT = 32;

/** En producción la API no arranca si un secreto falta, es el de ejemplo o (JWT) es demasiado corto. */
function revisarSecretosProduccion(env) {
  if (env.NODE_ENV !== 'production') return;
  const malas = Object.keys(VALORES_EJEMPLO).filter((k) => !env[k] || env[k] === VALORES_EJEMPLO[k]);
  if (!malas.includes('JWT_SECRET') && env.JWT_SECRET.length < LARGO_MINIMO_JWT) malas.push('JWT_SECRET');
  if (malas.length) {
    const verbo = malas.length > 1 ? 'no pueden' : 'no puede';
    throw new Error(`En producción ${malas.join(' y ')} ${verbo} faltar, ser el valor de ejemplo ni ser corto. `
      + 'Genera valores propios en el .env (ver .env.example).');
  }
}
function cargarConfig(env = process.env) {
  const faltan = OBLIGATORIAS.filter((k) => !env[k]);
  if (faltan.length) {
    throw new Error(`Faltan variables de entorno: ${faltan.join(', ')}. Revisa el archivo .env (ver .env.example).`);
  }
    revisarSecretosProduccion(env);

  return Object.freeze({
    entorno: env.NODE_ENV || 'development',
    puerto: Number(env.PORT) || 3000,
    origenPermitido: env.ORIGEN_PERMITIDO || null,  // lo usa el middleware cors() de seguridad.js
    dominiosPermitidos: (env.DOMINIOS_PERMITIDOS || '').split(',').map((d) => d.trim().toLowerCase()).filter(Boolean),
    db: Object.freeze({
      host: env.DB_HOST,
      port: Number(env.DB_PORT) || 5432,
      database: env.DB_NAME,
      user: env.DB_USER,          // usuario de la APLICACIÓN, no el dueño del esquema
      password: env.DB_PASSWORD,
    }),
    jwt: Object.freeze({
      secreto: env.JWT_SECRET || null,      // lo usa el login de la Actividad 40
      expiraEn: env.JWT_EXPIRA_EN || '8h',
    }),
  });
}

module.exports = { cargarConfig, OBLIGATORIAS , VALORES_EJEMPLO };

