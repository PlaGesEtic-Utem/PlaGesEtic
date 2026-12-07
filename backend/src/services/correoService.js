'use strict';
/**
 * H-02 / ADR-003: envío automático del acceso inicial por correo.
 *
 * Queda listo pero APAGADO mientras el UX Lab no defina el dominio de envío ni si el correo
 * lleva la contraseña o un enlace (ADR-003, sección 3). Se enciende solo con variables de entorno:
 *   CORREO_PROVEEDOR=resend
 *   CORREO_API_KEY=...        (secreto: solo en el .env del servidor)
 *   CORREO_REMITENTE="plaGesEtic <no-responder@dominio-autorizado>"
 *
 * Nunca lanza errores: si el envío falla, la cuenta se crea igual y quien la creó entrega
 * la contraseña en persona (ADR-003, sección 5).
 */

const URL_RESEND = 'https://api.resend.com/emails';

function configuracion(env = process.env) {
  const proveedor = (env.CORREO_PROVEEDOR || '').trim().toLowerCase();
  const apiKey = (env.CORREO_API_KEY || '').trim();
  const remitente = (env.CORREO_REMITENTE || '').trim();
  const activo = proveedor === 'resend' && apiKey !== '' && remitente !== '';
  return { activo, proveedor, apiKey, remitente };
}


function fechaLegible(fecha) {
  return new Date(fecha).toLocaleString('es-CL', {
    timeZone: 'America/Santiago', dateStyle: 'long', timeStyle: 'short',
  });
}

function mensajeAcceso({ nombre, passwordTemporal, vence }) {
  return [
    `Hola, ${nombre}:`,
    '',
    'El Observatorio UX de la UTEM creó tu cuenta en plaGesEtic.',
    '',
    `Contraseña temporal: ${passwordTemporal}`,
    `Vence el ${fechaLegible(vence)} (48 horas desde que se generó).`,
    '',
    'Al entrar por primera vez tendrás que elegir tu propia contraseña y configurar la verificación',
    'en dos pasos con una aplicación de autenticación en tu celular.',
    '',
    'Si no esperabas este correo, ignóralo y avísale al Observatorio.',
  ].join('\n');
}


/**
 * Envía el acceso inicial. Devuelve { enviado: true } o { enviado: false, motivo }.
 * `fetchFn` se puede reemplazar en las pruebas para no mandar correos de verdad.
 */
async function enviarAccesoInicial(datos, { env = process.env, fetchFn = globalThis.fetch } = {}) {
  const cfg = configuracion(env);
  if (!cfg.activo) return { enviado: false, motivo: 'CORREO_NO_CONFIGURADO' };

  try {
    const r = await fetchFn(URL_RESEND, {
      method: 'POST',
      headers: { Authorization: `Bearer ${cfg.apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: cfg.remitente,
        to: [datos.correo],
        subject: 'Tu acceso a plaGesEtic',
        text: mensajeAcceso(datos),
      }),
    });
    if (!r.ok) {
      console.error(`[correo] el proveedor respondió ${r.status} al enviar el acceso inicial`);
      return { enviado: false, motivo: 'CORREO_RECHAZADO' };
    }
    return { enviado: true };
  } catch (err) {
    console.error('[correo] no se pudo contactar al proveedor de correo');
    return { enviado: false, motivo: 'CORREO_SIN_CONEXION' };
  }
}

module.exports = { enviarAccesoInicial, configuracion, mensajeAcceso };
