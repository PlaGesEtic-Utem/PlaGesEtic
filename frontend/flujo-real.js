/* ACT80_JUEVES_HELPER */
'use strict';
/* Funciones puras para las correcciones UX del jueves - Actividad 80. */
(function (raiz, fabrica) {
  const modulo = fabrica();
  if (typeof module === 'object' && module.exports) module.exports = modulo;
  if (raiz) raiz.PlaGesAct80Jueves = modulo;
})(typeof window !== 'undefined' ? window : null, function () {
  function fechaLocal(d) {
    return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'),
      String(d.getDate()).padStart(2, '0')].join('-');
  }
  function cuentaVencida(fechaExpiracion, hoy = new Date()) {
    if (!fechaExpiracion) return false;
    const fecha = String(fechaExpiracion).slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) return false;
    return fecha < fechaLocal(hoy); // Valida hasta el fin del dia indicado.
  }
  function estadoCuenta(usuario, hoy = new Date()) {
    if (!usuario.activo) return 'Bloqueada';
    return cuentaVencida(usuario.fecha_expiracion, hoy) ? 'Vencida' : 'Activa';
  }
  function secretoDesdeUri(uri) {
    let u;
    try { u = new URL(uri); } catch (_) { throw new Error('QR MFA invalido.'); }
    if (u.protocol !== 'otpauth:' || u.hostname !== 'totp') {
      throw new Error('Formato del QR MFA no reconocido.');
    }
    const secreto = (u.searchParams.get('secret') || '').trim().toUpperCase();
    if (!/^[A-Z2-7]{16,128}$/.test(secreto)) {
      throw new Error('El QR no incluye una clave MFA valida.');
    }
    return secreto;
  }
  function consultaParticipantes(estado) {
    const p = new URLSearchParams();
    p.set('pagina', String(estado.pagina || 1));
    p.set('limite', String(estado.limite || 20));
    const q = String(estado.q || '').trim();
    if (q) p.set('q', q);
    if (estado.estado) p.set('estado', estado.estado);
    return p.toString();
  }
  function normalizarParticipantes(respuesta, estado) {
    if (Array.isArray(respuesta)) {
      let datos = respuesta.slice();
      const q = String(estado.q || '').trim().toLocaleLowerCase('es');
      if (q) datos = datos.filter(p =>
        String(p.codigo_seudonimo || '').toLocaleLowerCase('es').includes(q));
      if (estado.estado) datos = datos.filter(p => p.estado === estado.estado);
      const limite = estado.limite || 20;
      const pagina = estado.pagina || 1;
      return { datos: datos.slice((pagina - 1) * limite, pagina * limite),
        total: datos.length, pagina, limite, modo: 'compatibilidad' };
    }
    if (!respuesta || !Array.isArray(respuesta.datos) ||
        !Number.isInteger(respuesta.total) || respuesta.total < 0 ||
        !Number.isInteger(respuesta.pagina) || respuesta.pagina < 1 ||
        !Number.isInteger(respuesta.limite) ||
        respuesta.limite < 1 || respuesta.limite > 100) {
      throw new Error('El backend no devolvio el contrato de paginacion de participantes esperado.');
    }
    return { datos: respuesta.datos, total: respuesta.total,
      pagina: respuesta.pagina, limite: respuesta.limite, modo: 'servidor' };
  }
  return { cuentaVencida, estadoCuenta, secretoDesdeUri,
    consultaParticipantes, normalizarParticipantes };
});
/* ACT80_HELPER_INTEGRADO */
/* Utilidades del listado de estudios (Actividad 80). */
(function (raiz, fabrica) {
  const modulo = fabrica();
  if (typeof module === 'object' && module.exports) module.exports = modulo;
  if (raiz) raiz.PlaGesAct80Estudios = modulo;
})(typeof window !== 'undefined' ? window : null, function () {
  'use strict';
  function consulta(s) {
    const p = new URLSearchParams();
    p.set('pagina', String(s.pagina || 1));
    p.set('limite', String(s.limite || 20));
    p.set('orden', s.orden || 'fecha');
    if (s.q && s.q.trim()) p.set('q', s.q.trim());
    if (s.estado) p.set('estado', s.estado);
    p.set('solo_mios', String(Boolean(s.soloMios)));
    return p.toString();
  }
  function normalizar(respuesta, s) {
    if (Array.isArray(respuesta)) {
      // Compatibilidad con el backend que aún no pagina.
      let datos = respuesta.slice();
      const q = String(s.q || '').trim().toLocaleLowerCase('es');
      if (q) datos = datos.filter(e =>
        String(e.codigo_estudio || e.codigo || '').toLocaleLowerCase('es').includes(q) ||
        String(e.nombre || '').toLocaleLowerCase('es').includes(q));
      if (s.estado) datos = datos.filter(e => e.estado === s.estado);
      const total = datos.length;
      const limite = s.limite || 20;
      return {
        datos: datos.slice((s.pagina - 1) * limite, s.pagina * limite),
        total, pagina: s.pagina, limite, modo: 'compatibilidad'
      };
    }
    if (!respuesta || !Array.isArray(respuesta.datos) ||
        !Number.isInteger(respuesta.total) || respuesta.total < 0 ||
        !Number.isInteger(respuesta.pagina) || respuesta.pagina < 1 ||
        !Number.isInteger(respuesta.limite) || respuesta.limite < 1) {
      throw new Error('El servidor no devolvió el contrato de paginación esperado.');
    }
    return {
      datos: respuesta.datos,
      total: respuesta.total,
      pagina: respuesta.pagina,
      limite: respuesta.limite,
      modo: 'servidor'
    };
  }
  return { consulta, normalizar };
});

/* plaGesEtic · Capa que conecta el prototipo navegable v2.3.1 con la API real (SOLO DEMO / DESARROLLO).
 * No cambia el diseño: reemplaza los datos de ejemplo por los de la API en estas pantallas:
 *   A1/A2  ingreso con contraseña + código (o código de recuperación)  → POST /auth/login, /auth/login/mfa
 *   A3     panel con el nombre y rol reales
 *   C1     estudios del usuario                                       → GET  /estudios
 *   C3     participantes de un estudio (solo seudónimos)               → GET  /estudios/{id}/participaciones
 *   B0-B5  alta de participante: busca, y al guardar la decisión del consentimiento registra la identidad cifrada
 *          e inscribe → POST /identidades(/buscar), /estudios/{id}/participaciones
 *   Cerrar sesión                                                      → POST /auth/logout
 *   Cambio obligatorio de contraseña                                  → POST /auth/password
 * Administración y archivos de sesión siguen pendientes de integración; exportaciones y consentimientos PDF usan la API.
 * La experiencia continúa siendo una demo de desarrollo.
 */
(function () {
  'use strict';
  const API = '/api';
  const R2 = { token: null, tmp: null, correo: null, usuario: null, estudios: [],
    participaciones: new Map(), estudioParticipacion: new Map(), idsConsentimiento: new Map(),
    documentos: null, altaProceso: null, confirmacion: null, ficha: null,
    eventoTipo: null, sensible: null, contactoMotivo: null, pantallaAnterior: null };
  const ROLES = ['Director', 'Soporte', 'Investigador', 'Asistente', 'Estudiante', 'Invitado'];

  // ---------- estilos de la capa ----------
  const css = document.createElement('style');
  css.textContent = `
  body>div:first-of-type{display:none!important} #idx{display:none!important}
  #rl-badge{position:fixed;left:12px;bottom:12px;z-index:9999;background:#000B78;color:#fff;font:600 12px Inter,Arial,sans-serif;padding:7px 12px;border-radius:99px;box-shadow:0 4px 14px rgba(0,0,0,.18)}
  #rl-badge i{display:inline-block;width:8px;height:8px;border-radius:50%;background:#B9E20E;margin-right:7px}
  #rl-badge.off i{background:#E5484D}
  #rl-cel{position:fixed;right:16px;bottom:16px;z-index:9999;width:230px;background:#0B0E32;color:#fff;border-radius:22px;padding:16px 16px 14px;font-family:Inter,Arial,sans-serif;box-shadow:0 10px 30px rgba(0,0,0,.35);display:none}
  #rl-cel small{display:block;color:#AEB7FF;font-size:11px}
  #rl-cel .c{font:800 30px/1.2 'Plus Jakarta Sans',Inter,sans-serif;letter-spacing:.12em;margin:6px 0 4px;color:#B9E20E;cursor:pointer}
  #rl-cel .b{height:4px;background:#242A5C;border-radius:9px;overflow:hidden}#rl-cel .b>div{height:100%;background:#B9E20E}
  #rl-toast{position:fixed;top:16px;left:50%;transform:translateX(-50%);z-index:10000;background:#131315;color:#fff;font:500 14px Inter,Arial,sans-serif;padding:10px 16px;border-radius:10px;box-shadow:0 6px 20px rgba(0,0,0,.25);display:none;max-width:90vw}
  #rl-toast.err{background:#B42318}#rl-toast.ok{background:#1C7A3D}
  .rl-busy{opacity:.6;pointer-events:none}
  .rl-pw{position:relative}.rl-pw input{width:100%;padding-right:92px!important}
  .rl-ver{position:absolute;right:8px;top:50%;transform:translateY(-50%);border:0;background:#EEF0FF;color:#1C2FB9;font:600 12.5px Inter,Arial,sans-serif;padding:6px 10px;border-radius:8px;cursor:pointer}
  #rl-qr{position:fixed;inset:0;z-index:10001;background:rgba(11,14,50,.55);display:none;align-items:center;justify-content:center;padding:16px}
  #rl-qr .box{background:#fff;color:#131315;border-radius:18px;max-width:420px;width:100%;padding:22px 22px 18px;font-family:Inter,Arial,sans-serif;box-shadow:0 20px 50px rgba(0,0,0,.3)}
  #rl-qr h3{margin:0 0 4px;font:700 19px 'Plus Jakarta Sans',Inter,sans-serif;color:#000B78}
  #rl-qr p{margin:6px 0;font-size:13.5px;color:#4B4F6B;line-height:1.45}
  #rl-qr .img{display:flex;justify-content:center;margin:12px 0}#rl-qr .img img{width:220px;height:220px;image-rendering:pixelated}
  #rl-qr ol{margin:6px 0 10px;padding-left:20px;font-size:13.5px;line-height:1.5}
  #rl-qr .row{display:flex;justify-content:flex-end;gap:8px}
  #rl-qr button{border:0;border-radius:10px;padding:9px 16px;font:600 14px Inter,Arial,sans-serif;cursor:pointer;background:#000B78;color:#fff}
  .rl-qrlink{display:inline-block;margin:2px 0 8px;border:0;background:none;color:#1C2FB9;font:600 13px Inter,Arial,sans-serif;text-decoration:underline;cursor:pointer;padding:0}
  .rl-ver:hover{background:#DDE2FF}.rl-ver:focus-visible{outline:2px solid #253FF6;outline-offset:2px}`;
  css.textContent += '\n#rl-cel,[data-act="verqr"]{display:none!important}';
  css.textContent += `
    .pbar label:has(#roleSel){display:flex;flex-wrap:wrap;min-width:0;gap:6px}
    .pbar #roleSel{box-sizing:border-box;display:block;flex:0 0 auto;min-width:148px;max-width:100%;height:35px;line-height:1.2;padding:7px 32px 7px 10px;white-space:nowrap}
    select[data-act73-rol]{min-width:148px;max-width:220px;width:100%;box-sizing:border-box;padding-right:38px}
    #act80-part-filtros{margin:12px 0;align-items:end}
    #act80-part-filtros input,#act80-part-filtros select{width:100%;min-width:0}
    @media(max-width:540px){.pbar{gap:8px}.pbar label:has(#roleSel){width:100%;justify-content:flex-start}}
  `;
  document.head.appendChild(css);
  const badge = document.createElement('div'); badge.id = 'rl-badge'; badge.innerHTML = '<i></i>Comprobando conexión…';
  const cel = document.createElement('div'); cel.id = 'rl-cel';
  cel.innerHTML = '<small>Celular simulado · app de autenticación</small><div class="c" title="Clic para copiarlo al campo">------</div><div class="b"><div></div></div><small style="margin-top:6px" id="rl-cel-u"></small>';
  const toastEl = document.createElement('div'); toastEl.id = 'rl-toast';
  const qrEl = document.createElement('div'); qrEl.id = 'rl-qr'; qrEl.setAttribute('role', 'dialog'); qrEl.setAttribute('aria-modal', 'true');
  document.body.append(badge, cel, toastEl, qrEl);

  // ---------- ACT74: enrolamiento MFA real, sin simulador ----------
  let act74MfaEnrolamiento = false;
  let act74MfaEtapa = '';

  async function mostrarQR() {
    if (!act74MfaEnrolamiento || !R2.tmp) return;
    if (typeof qrcode !== 'function') {
      throw new Error('No se cargó qrcode.js. Comprueba el servidor de frontend.');
    }

    const respuesta = await api('POST', '/auth/mfa/enrolar',
      { token_temporal: R2.tmp }, false);
    if (!respuesta.otpauth_uri) throw new Error('La API no entregó otpauth_uri.');

    // Mostrar la clave de configuracion manual solo durante el enrolamiento.
    const claveManual = window.PlaGesAct80Jueves.secretoDesdeUri(respuesta.otpauth_uri);
    const qr = qrcode(0, 'M');
    qr.addData(respuesta.otpauth_uri);
    qr.make();
    act74MfaEtapa = 'qr';

    qrEl.innerHTML = `<div class="box">
      <h3>Activa la verificación en dos pasos</h3>
      <p>Escanea este código con Google Authenticator o Microsoft Authenticator.
        Después escribe el código de 6 dígitos que muestra la aplicación para activar la verificación en dos pasos.</p>
      <div class="img">${qr.createImgTag(6, 8)}</div>
      <p style="font-size:13px"><b>¿No puedes escanear?</b> Añade la cuenta manualmente con esta clave:</p>
      <code id="act80-mfa-clave" style="display:block;overflow-wrap:anywhere;font-size:15px;letter-spacing:.08em;user-select:all;background:#f1f3fc;padding:10px;border-radius:8px">${h(claveManual)}</code>
      <p style="font-size:12px">No compartas esta clave. Solo se muestra mientras configuras MFA.</p>
      <p style="overflow-wrap:anywhere;font-size:12px">Cuenta: ${h(R2.correo)}</p>
      <form id="act74-mfa-form">
        <label for="act74-mfa-codigo">Código actual de 6 dígitos de tu aplicación</label>
        <input id="act74-mfa-codigo" type="text" inputmode="numeric" pattern="[0-9]{6}"
          maxlength="6" autocomplete="one-time-code" required
          style="width:100%;padding:10px;margin-top:6px;box-sizing:border-box">
        <p id="act74-mfa-error" role="alert" aria-live="polite"
          style="min-height:18px;color:#b42318;font-size:13px"></p>
        <div class="row">
          <button type="button" data-act="act74MfaCancelar">Cancelar</button>
          <button id="act74-mfa-guardar" type="submit">Activar MFA</button>
        </div>
      </form>
      <p style="font-size:12px">Este pase vence a los 5 minutos. Si vence, inicia sesión otra vez.</p>
    </div>`;
    qrEl.style.display = 'flex';
  }

  function act74MfaCerrar() {
    qrEl.style.display = 'none';
    qrEl.innerHTML = '';
    act74MfaEtapa = '';
  }

  qrEl.addEventListener('click', (e) => {
    const boton = e.target.closest('[data-act="act74MfaCancelar"], [data-act="act74MfaContinuar"]');
    if (!boton) return;
    e.preventDefault();
    e.stopPropagation();

    if (boton.dataset.act === 'act74MfaCancelar') {
      act74MfaCerrar();
      act74MfaEnrolamiento = false;
      R2.tmp = null;
      R2.correo = null;
      goProto('a1');
      return;
    }

    if (boton.dataset.act === 'act74MfaContinuar' && act74MfaEtapa === 'recuperacion') {
      act74MfaCerrar(); // Borra los códigos del DOM, sin guardarlos en storage.
      goProto('a2');
      toast('MFA activado. Ingresa el código de tu aplicación para iniciar sesión.', 'ok');
    }
  });

  // H-06: las acciones solo leen los códigos mientras están visibles
  // en el diálogo de enrolamiento. No se conservan en storage ni en estado JS.
  qrEl.addEventListener('click', (e) => {
    const boton = e.target.closest('[data-act="act91MfaCopiar"], [data-act="act91MfaDescargar"]');
    if (!boton) return;
    e.preventDefault();
    e.stopPropagation();
    if (act74MfaEtapa !== 'recuperacion') return;
    const codigos = [...qrEl.querySelectorAll('[data-act91-codigo-recuperacion]')]
      .map(el => el.textContent.trim()).filter(Boolean);
    if (!codigos.length) {
      toast('Los códigos ya no están disponibles. No se pueden recuperar desde esta pantalla.', 'err');
      return;
    }
    const textoCodigos = codigos.join('\n') + '\n';
    if (boton.dataset.act === 'act91MfaCopiar') {
      if (!navigator.clipboard?.writeText) {
        toast('El navegador no permite copiar. Puedes descargarlos en su lugar.', 'err');
        return;
      }
      navigator.clipboard.writeText(textoCodigos)
        .then(() => toast('Códigos copiados. Guárdalos en un lugar seguro.', 'ok'))
        .catch(() => toast('No se pudieron copiar. Puedes descargarlos y proteger el archivo.', 'err'));
      return;
    }
    const archivo = new Blob([textoCodigos], { type: 'text/plain;charset=utf-8' });
    const enlace = URL.createObjectURL(archivo);
    const descarga = document.createElement('a');
    descarga.href = enlace;
    descarga.download = 'plagesetic-codigos-recuperacion.txt';
    descarga.style.display = 'none';
    document.body.appendChild(descarga);
    descarga.click();
    descarga.remove();
    setTimeout(() => URL.revokeObjectURL(enlace), 1000);
    toast('Archivo descargado sin cifrado. Protégelo y elimina las copias innecesarias.', 'ok');
  });

  qrEl.addEventListener('submit', (e) => {
    if (e.target?.id !== 'act74-mfa-form') return;
    e.preventDefault();
    e.stopPropagation();
    if (ocupado || !act74MfaEnrolamiento || act74MfaEtapa !== 'qr') return;

    const codigo = (qrEl.querySelector('#act74-mfa-codigo')?.value || '').trim();
    const error = qrEl.querySelector('#act74-mfa-error');
    if (!/^[0-9]{6}$/.test(codigo)) {
      error.textContent = 'Introduce los 6 dígitos de tu aplicación.';
      return;
    }

    conEspera(async () => {
      const boton = qrEl.querySelector('#act74-mfa-guardar');
      if (boton) boton.disabled = true;
      error.textContent = '';
      try {
        const respuesta = await api('POST', '/auth/mfa/confirmar',
          { token_temporal: R2.tmp, codigo }, false);
        if (!respuesta.token_temporal || !Array.isArray(respuesta.codigos_recuperacion)) {
          throw new Error('El servidor confirmó MFA pero faltan los códigos de recuperación.');
        }
        R2.tmp = respuesta.token_temporal;
        act74MfaEnrolamiento = false;
        act74MfaEtapa = 'recuperacion';

        qrEl.innerHTML = `<div class="box">
          <h3>Segundo factor activado</h3>
          <p><b>Guarda ahora estos códigos de recuperación.</b> Se muestran una sola vez.
            Cada código permite recuperar el acceso si pierdes tu aplicación.</p>
          <div style="background:#f1f3fc;padding:12px;border-radius:9px;
            display:grid;grid-template-columns:1fr 1fr;gap:8px;user-select:all">
            ${respuesta.codigos_recuperacion.map(c => `<code data-act91-codigo-recuperacion style="color:#111">${h(c)}</code>`).join('')}
          </div>
          <div class="row" style="flex-wrap:wrap;gap:8px">
            <button type="button" data-act="act91MfaCopiar">Copiar códigos</button>
            <button type="button" data-act="act91MfaDescargar">Descargar .txt</button>
          </div>
          <p style="font-size:12px">Los códigos son secretos y se muestran una sola vez.
            Si los copias, protégelos en el portapapeles; si los descargas, el archivo
            NO está cifrado. Guárdalo en un lugar seguro y bórralo de Descargas
            cuando lo hayas guardado de forma protegida.</p>
          <div class="row"><button type="button" data-act="act74MfaContinuar">
            Ya guardé mis códigos; continuar
          </button></div>
        </div>`;
      } catch (err) {
        error.textContent = err.mensaje || err.message || 'No se pudo activar MFA.';
      } finally {
        if (boton?.isConnected) boton.disabled = false;
      }
    });
  });

  let tt;
  function toast(msg, tipo) { toastEl.textContent = msg; toastEl.className = tipo || ''; toastEl.style.display = 'block'; clearTimeout(tt); tt = setTimeout(() => (toastEl.style.display = 'none'), 4200); }

  // ---------- llamadas a la API ----------
  async function api(metodo, ruta, cuerpo, conToken = true) {
    const cab = { 'Content-Type': 'application/json' };
    if (conToken && R2.token) cab.Authorization = 'Bearer ' + R2.token;
    let r, j = {};
    try { r = await fetch(API + ruta, { method: metodo, headers: cab, cache: 'no-store', body: cuerpo ? JSON.stringify(cuerpo) : undefined }); }
    catch (e) { throw { codigo: 'SIN_RED', mensaje: 'No se pudo conectar con el servidor. Revisa tu conexión e intenta nuevamente.' }; }
    try { j = await r.json(); } catch (e) { /* sin cuerpo */ }
    if (!r.ok) throw Object.assign({ status: r.status }, j.error || { codigo: 'ERROR', mensaje: 'Error ' + r.status });
    return j;
  }

  // FormData: el navegador asigna el boundary; no enviar Content-Type manualmente.
  async function apiArchivo(ruta, datos) {
    let respuesta, cuerpo = {};
    try {
      respuesta = await fetch(API + ruta, {
        method: 'POST',
        cache: 'no-store',
        headers: { Authorization: 'Bearer ' + R2.token },
        body: datos,
      });
    } catch (_) {
      throw { codigo: 'SIN_RED', mensaje: 'No se pudo contactar el servidor.' };
    }
    try { cuerpo = await respuesta.json(); } catch (_) { /* sin JSON */ }
    if (!respuesta.ok) throw Object.assign({ status: respuesta.status },
      cuerpo.error || { codigo: 'ERROR', mensaje: 'Error ' + respuesta.status });
    return cuerpo;
  }

  const h = (v) => String(v == null ? '' : v).replace(/[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const lista = (respuesta) => Array.isArray(respuesta) ? respuesta : (respuesta.datos || []);
  const VERSION_FALTA = 'Este estudio no tiene un documento de consentimiento vigente. Solicita que lo carguen antes de continuar.';

  async function documentosVigentes() {
    const estudio = uuidDe(S.study);
    if (!estudio) throw new Error('Selecciona un estudio activo antes de registrar la decisión.');
    const documentos = lista(await api('GET', '/estudios/' + estudio + '/documentos-consentimiento'));
    const vigente = documentos.find((d) => d.tipo === 'consentimiento' && d.vigente === true);
    if (!vigente || !vigente.version) throw new Error(VERSION_FALTA);
    R2.documentos = { consentimiento: vigente };
  }

  // API del consentimiento: se usa un servicio reutilizable y comprobable por separado.
  const act58 = window.PlaGesActividad58;
  if (!act58) throw new Error('No se cargó actividad58-eventos.js');
  const flujoConsentimiento = window.PlaGesConsentimiento;
  if (!flujoConsentimiento) throw new Error('No se cargó consentimiento-integracion.js');

  api('GET', '/salud', null, false).then(() => { badge.classList.remove('off'); badge.innerHTML = '<i></i>Servidor disponible al iniciar'; }).catch(() => { badge.classList.add('off'); badge.innerHTML = '<i></i>No se pudo comprobar la conexión'; });

  // ---------- celular simulado ----------
  setInterval(async () => {
    const enA2 = typeof cur !== 'undefined' && (cur === 'a2');
    cel.style.display = enA2 && R2.correo ? 'block' : 'none';
    if (!enA2 || !R2.correo) return;
    try {
      const r = await fetch('/codigo?correo=' + encodeURIComponent(R2.correo)); const j = await r.json();
      if (j.codigo) { cel.querySelector('.c').textContent = j.codigo.slice(0, 3) + ' ' + j.codigo.slice(3); cel.querySelector('.b>div').style.width = (j.segundos_restantes / 30 * 100) + '%'; document.getElementById('rl-cel-u').textContent = R2.correo; }
    } catch (e) { /* ignora */ }
  }, 1000);

  cel.querySelector('.c').onclick = () => { const o = document.getElementById('otp'); if (o) o.value = cel.querySelector('.c').textContent.replace(/\s/g, ''); };

  // ---------- datos reales → estructuras del prototipo ----------
  const FECHA = (d) => (d ? String(d).slice(0, 10).split('-').reverse().join('/') : '—');
  const ESTADO = { activo: 'Activo', borrador: 'Borrador', cerrado: 'Cerrado' };

  async function cargarEstudios() {
    const lista = await api('GET', '/estudios');
    R2.estudios = Array.isArray(lista) ? lista : (lista.datos || []);
    const nuevos = [];
    for (const e of R2.estudios) {
      let p = '—';
      try { const ps = await api('GET', '/estudios/' + e.id_estudio + '/participaciones'); p = (Array.isArray(ps) ? ps : ps.datos || []).length; } catch (x) { /* sin permiso de consulta */ }
      const activo = e.estado === 'activo';
      nuevos.push({ id: e.codigo_estudio, n: e.nombre, e: ESTADO[e.estado] || e.estado, cec: activo ? 'Aprobado · estudio activo' : 'Pendiente de aprobación', p, cecOk: activo, _uuid: e.id_estudio });
    }
    STUDIES.length = 0; nuevos.forEach((s) => STUDIES.push(s));
    // El panel cuenta participantes con PARTS: se llena con los reales de todos los estudios visibles.
    PARTS.length = 0;
    for (const s of nuevos) { try { await cargarParticipantes(s.id, true); } catch (x) { /* sin permiso */ } }
    if (STUDIES[0]) S.ceId = STUDIES[0].id;
  }

  const uuidDe = (codigo) => (STUDIES.find((s) => s.id === codigo) || {})._uuid;

  async function cargarParticipantes(codigo, acumular) {
    const id = uuidDe(codigo); if (!id) return;
    const ps = await api('GET', '/estudios/' + id + '/participaciones');
    const filas = Array.isArray(ps) ? ps : ps.datos || [];
    if (!acumular) PARTS.length = 0;
    filas.forEach((p) => {
      if (p.id_participacion && p.codigo_seudonimo) {
        R2.participaciones.set(p.codigo_seudonimo, p.id_participacion);
        R2.estudioParticipacion.set(p.codigo_seudonimo, codigo);
      }
      PARTS.push([p.codigo_seudonimo, p.estado === 'activo' ? 'Activo' : 'Retirado',
        p.estado === 'activo' ? 'ok' : 'err', FECHA(p.fecha_inicio), p.es_menor_al_enrolar ? 'Sí' : 'No']);
    });
  }

  function aplicarUsuario(u) {
    R2.usuario = u;
    const rol = ROLES.includes(u.rol) ? u.rol : 'Investigador';
    S.role = rol; FULL[rol] = u.nombre; NAME[rol] = String(u.nombre).split(' ')[0];
    const sel = document.getElementById('roleSel'); if (sel) sel.value = rol;
  }

  // ---------- pantallas: pequeños ajustes de texto sobre el prototipo ----------
  const a1V = R.a1;
  R.a1 = () => a1V()
    .replace(/<input id="u"[^>]*>/, '<input id="u" type="email" value="" autocomplete="username">')
    .replace(/<input id="pw"[^>]*>/, '<div class="rl-pw"><input id="pw" type="password" value="" autocomplete="current-password"><button type="button" class="rl-ver" data-act="verpw" aria-pressed="false" aria-label="Mostrar contraseña">Mostrar</button></div>')
    .replace(/<label class="chk">[\s\S]*?<\/label>/, '')
    .replace('<button class="lnk" data-act="err">Simular contraseña incorrecta</button>', '')
    .replace('Usuario o contraseña incorrectos.', S.errMsg || 'Usuario o contraseña incorrectos.');

  const a2V = R.a2;
  R.a2 = () => a2V().replace('<button class="lnk" data-go="a2r">', (S.otpErr ? `<div class="msg err" role="alert">${S.otpErr}</div>` : '') + '<button type="button" class="rl-qrlink" data-act="verqr">¿Primera vez? Configura tu celular con un código QR</button><br><button class="lnk" data-go="a2r">');

  const a2rV = R.a2r;
  R.a2r = () => a2rV().replace('<button class="lnk" data-go="a2">', (S.otpErr ? `<div class="msg err" role="alert">${S.otpErr}</div>` : '') + '<button class="lnk" data-go="a2">');

  // Mis estudios: cada fila abre SU estudio (el prototipo esperaba códigos UX-2026-0X)
  const c1V = R.c1;
  R.c1 = () => c1V().replace(/<tr><td><code>([^<]+)<\/code><\/td>([\s\S]*?)<\/tr>/g, (m, id, resto) =>
    `<tr><td><code>${id}</code></td>` + resto
      .replace('<button class="lnk" data-go="c3">Ver</button>', `<button class="lnk" data-act="stuVer" data-id="${id}">Ver participantes</button>`)
      .replace('<button class="lnk" data-go="c2">Editar</button>', `<button class="lnk" data-act="stuEdit" data-id="${id}">Editar</button>`) + '</tr>');

  // Buscador de estudios (C1): filtra las filas por código o nombre, sin llamar a la API
  const c1Base = R.c1;
  R.c1 = () => c1Base().replace('<div class="tw">',
    '<div class="fld"><input id="buscaEst" type="search" placeholder="Buscar por código o nombre"></div><div class="tw">');

  document.addEventListener('input', (e) => {
    if (e.target.id !== 'buscaEst') return;
    const texto = e.target.value.trim().toLowerCase();
    document.querySelectorAll('#app .tw tr').forEach((fila, i) => {
      if (i === 0) return; // la primera fila son los títulos
      fila.style.display = fila.textContent.toLowerCase().includes(texto) ? '' : 'none';
    });
  });

  // Textos de «prototipo» → datos reales
  const shellV = shell;
  shell = function (mc, inner) { return shellV(mc, inner).replace('· nombre ficticio', '· usuario de prueba'); };
  const a3V = R.a3;
  R.a3 = () => a3V().replace(/· PROTOTIPO/gi, '· plaGesEtic');

  const c2V = R.c2;
  R.c2 = () => c2V().replace(btn('Guardar', 'c1', 's'), '<button class="btn s" data-act="estGuardar">Guardar</button>');

  const c3V = R.c3;
  R.c3 = () => {
    const s = STUDIES.find((x) => x.id === S.ceId) || STUDIES[0] || { id: '—', n: '' };
    return c3V()
      .replace(/UX-2026-07 · Usabilidad del portal estudiantil/g, `${s.id} · ${s.n}`)
      .replace(/Activo · Aprobado por el Comité de Ética hasta el 30\/06\/2027/g, `${s.e} · ${s.cec}`)
      .replace('<th>¿Aceptó?</th>', '<th>Estado</th>').replace('<th>Versión firmada</th>', '<th>Inscrito el</th>').replace('<th>Sesiones</th>', '<th>Menor al inscribir</th>');
  };

  // B3: mostrar metadatos verdaderos de la versión vigente. El texto del prototipo
  // NO sustituye al documento aprobado por el CEC, que se firma fuera de esta demo.
  const b3V = R.b3;
  R.b3 = () => {
    let pagina = b3V();
    if (S.recons || !R2.documentos) return pagina;
    const d = R2.documentos.consentimiento;
    const info = `<div class="msg info"><b>Documento vigente de consentimiento:</b>
      versión ${h(d.version)} · huella SHA-256: <code>${h(d.documento_hash || '—')}</code>.</div>
      <div class="msg warn">El texto que aparece a continuación es ilustrativo y no reemplaza
      el PDF aprobado por el Comité de Ética. Presenta el documento original a la persona antes de registrar su decisión.</div>`;
    return pagina.replace(/<div class="msg info">Versión vigente:[\s\S]*?<\/div>/, info);
  };

  // B4: conserva el diseño, pero utiliza la versión real y admite PDF, JPEG y PNG.
  const b4V = R.b4;
  R.b4 = () => {
    let pagina = b4V();
    if (S.recons || !R2.documentos) return pagina;
    const version = R2.documentos.consentimiento.version;
    pagina = pagina.replace(/<label>Versión leída<\/label><input class="auto" readonly value="[^"]*"/,
      `<label>Versión vigente del consentimiento</label><input class="auto" readonly value="${h(version)}"`);
    pagina = pagina.replace(/<label for="ev">Documento firmado \(PDF\)<\/label><input id="ev" type="file" accept=".pdf">/,
      '<label for="ev">Evidencia firmada (obligatoria al aceptar)</label><input id="ev" type="file" accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png">');
    pagina = pagina.replace('Se guarda aparte de los datos del estudio, en una zona protegida.',
      'PDF, JPEG o PNG · máximo 10 MB. Si la persona niega, no debes adjuntar evidencia.');
    if (S.menor) pagina = pagina.replace('<div class="acts">',
      '<div class="msg warn">El alta de menores requiere vincular previamente al representante legal mediante una representación vigente. Esta demo todavía no incorpora ese vínculo: no completes un alta de menor desde aquí.</div><div class="acts">');
    return pagina;
  };

  // B5: mostrar solo el resultado confirmado por la API, no una confirmación ficticia.
  const b5V = R.b5;
  R.b5 = () => {
    if (S.recons || !R2.confirmacion) return b5V();
    const c = R2.confirmacion;
    return shell('b1', `<div class="card">${steps(SB,4)}<div class="check">✓</div>
      <h2 class="t">Decisión registrada</h2><p class="sub">La inscripción y su consentimiento fueron confirmados por la API.</p>
      <div class="tw"><table class="sumtbl" style="min-width:0">
      <tr><td>Código seudónimo</td><td><b>${h(c.codigo)}</b></td></tr>
      <tr><td>Estudio</td><td>${h(c.estudio)}</td></tr>
      <tr><td>Decisión</td><td>${h(c.decision)}</td></tr>
      <tr><td>Versión</td><td>${h(c.version)}</td></tr>
      <tr><td>Estado vigente</td><td>${h(c.estado)}</td></tr></table></div>
      ${c.decision === 'Niega' ? '<div class="msg warn">Consentimiento negado: no se deben realizar sesiones ni recolectar datos de investigación.</div>' : '<div class="msg ok">Consentimiento otorgado y evidencia registrada.</div>'}
      <div class="acts"><button class="btn s" data-act="ficha" data-c="${h(c.codigo)}">Ver ficha</button>
      ${btn('Registrar otra persona', 'b1', 's')}${btn('Volver al panel', 'a3')}</div></div>`);
  };

  // Ficha real: mostrar estado efectivo e historial de eventos, sin datos de identidad.
  R.c6 = () => {
    const c = S.ficha || '';
    const datos = R2.ficha;
    if (!datos || datos.codigo !== c) return shell('c1', `<div class="card wide">
      <h2 class="t">Ficha de consentimiento · ${h(c)}</h2>
      <div class="msg warn">No se pudo cargar la ficha desde la API.</div>
      <div class="acts">${btn('Volver', 'c3', 's')}</div></div>`);
    // H-18: el Director puede consultar la capacidad de identidad, pero la matriz
    // RBAC no le concede leer el historial de consentimientos. No inventar datos.
    if (datos.soloIdentidad) return shell('c1', `<div class="card wide">
      <h2 class="t">Acceso a identidad · ${h(c)}</h2>
      <p class="sub">Consulta de autorización sin exponer nombre, RUT ni correo.</p>
      <div class="msg info">El historial de consentimientos no está disponible para el rol Director en esta pantalla.</div>
      <div class="acts" style="flex-wrap:wrap">${btn('Volver a participantes', 'c3', 's')}
        <button class="btn s" data-act="act58ContactForm">Datos de contacto</button>
        ${datos.puedeDesenmascarar === true
          ? '<button class="btn s" data-act="act58IdentityForm">Desenmascarar (acceso excepcional)</button>' : ''}
      </div></div>`);
    const f = datos.datos;
    const estados = Array.isArray(f.estado_vigente) ? f.estado_vigente : [];
    const historial = Array.isArray(f.historial) ? f.historial : [];
    const evidenciaFirmada = historial.some(e =>
      e.tipo === 'consentimiento' &&
      ['aceptar', 'reconsentir'].includes(e.tipo_evento) &&
      Boolean(e.evidencia_hash));
    const nombreEstado = { otorgado: 'Otorgado', negado: 'Negado', revocado: 'Revocado',
      pendiente_reconsentir: 'Pendiente de reconsentimiento', sin_registro: 'Sin registro' };
    return shell('c1', `<div class="card wide"><h2 class="t">Ficha de consentimiento · ${h(c)}</h2>
      <p class="sub">Información consultada en la API · sin nombre, RUT ni correo.</p>
      <h3>Estado vigente</h3>
      <div class="tw"><table><tr><th>Tipo</th><th>Estado</th><th>Versión</th><th>Fecha</th></tr>
      ${estados.map(e => `<tr><td>${h(e.tipo)}</td><td>${h(nombreEstado[e.estado] || e.estado)}</td>
      <td>${h(e.version || '—')}</td><td>${h(e.fecha ? new Date(e.fecha).toLocaleString('es-CL') : '—')}</td></tr>`).join('')}
      </table></div><h3 style="margin-top:22px">Historial de decisiones</h3>
      <div class="tw"><table><tr><th>Fecha</th><th>Decisión</th><th>Tipo</th><th>Versión</th><th>Huella de evidencia</th></tr>
      ${historial.map(e => `<tr><td>${h(e.fecha ? new Date(e.fecha).toLocaleString('es-CL') : '—')}</td>
      <td>${h(e.tipo_evento)}</td><td>${h(e.tipo)}</td><td>${h(e.version)}</td>
      <td><code>${h(e.evidencia_hash || '—')}</code></td></tr>`).join('')}
      </table></div>${!historial.length ? '<div class="msg info">Todavía no hay decisiones registradas.</div>' : ''}
      ${evidenciaFirmada
        ? '<div class="msg ok" role="status">Evidencia firmada registrada ✓</div>'
        : '<div class="msg info">No hay evidencia firmada registrada en el historial de aceptación o reconsentimiento.</div>'}
      <div class="acts" style="flex-wrap:wrap">${btn('Volver a participantes', 'c3', 's')}
      ${['otorgado', 'pendiente_reconsentir'].includes((estados.find(x => x.tipo === 'consentimiento') || {}).estado)
        ? `<button class="btn s" data-act="act58RetiroForm">Registrar retiro</button>` : ''}
      ${estados.some(x => x.tipo === 'consentimiento' && x.estado &&
          !['revocado', 'sin_registro'].includes(x.estado))
        ? `<button class="btn s" data-act="act58ReconsForm">Reconsentir (nueva versión)</button>` : ''}
      ${['Investigador','Director'].includes(S.role)
        ? `<button class="btn s" data-act="act58ContactForm">Datos de contacto</button>` : ''}
      ${datos.puedeDesenmascarar === true
        ? '<button class="btn s" data-act="act58IdentityForm">Desenmascarar (acceso excepcional)</button>'
        : S.role === 'Investigador' ? '<button class="btn s" data-act="autPedirFicha">Pedir autorización al Director</button>' : ''}
      </div></div>`);
  };

  async function cargarFicha(codigo) {
    const id = R2.participaciones.get(codigo);
    if (!id) throw new Error('No se encontró la participación. Vuelve a cargar la lista del estudio.');
    // El Director no dispone de consentimiento/leer: consultar esa ruta devuelve 403.
    // Mantener sus datos fuera de la vista y verificar la capacidad H-18 por separado.
    const soloIdentidad = S.role === 'Director';
    const datos = soloIdentidad ? null : await api('GET',
      '/participaciones/' + encodeURIComponent(id) + '/consentimientos');
    // H-18: consultar permiso vigente por ficha; ante un error, ocultar la acción.
    let puedeDesenmascarar = false;
    try {
      const permiso = await api('GET', '/participaciones/' + encodeURIComponent(id) +
        '/permiso-desenmascarar');
      puedeDesenmascarar = permiso.permitido === true;
    } catch (_) { /* denegación segura: no mostrar la acción */ }
    R2.ficha = { codigo, datos, puedeDesenmascarar, soloIdentidad };
    S.ficha = codigo;
  }

  async function registrarAlta() {
    if (S.menor) throw new Error('El registro de menores requiere una representación legal vigente. Esta demo aún no permite vincularla.');
    const decision = S.dec.Consentimiento;
    if (!['Acepta', 'Niega'].includes(decision)) throw new Error('Selecciona si la persona acepta o niega.');
    if (!R2.documentos || !R2.documentos.consentimiento) throw new Error(VERSION_FALTA);
    const archivo = document.getElementById('ev')?.files?.[0] || null;
    flujoConsentimiento.validarEvidencia(decision, archivo);
    const d = S.alta || {};
    const estudio = uuidDe(S.study);
    if (!estudio) throw new Error('No se encontró el estudio seleccionado.');
    const nombre = ((d.nom || '') + ' ' + (d.ape || '')).trim();
    const cuerpo = { nombre, correo: d.mail || '', telefono: (d.tel || '').replace(/\s/g, ''), fecha_nacimiento: d.fn || '' };
    if (d.rut) cuerpo.rut = d.rut;
    const clave = estudio; // No conservar RUT ni correo como clave del intento.
    if (R2.altaProceso && R2.altaProceso.clave !== clave) R2.altaProceso = null;
    if (!R2.altaProceso) R2.altaProceso = { clave };
    const proceso = R2.altaProceso;
    const resultado = await flujoConsentimiento.completarAlta({
      estado: proceso,
      obtenerIdentidad: async () => {
        try { return (await api('POST', '/identidades', cuerpo)).ux_lab_id; }
        catch (e) {
          if (e.status !== 409) throw e;
          const q = cuerpo.rut ? { rut: cuerpo.rut } : { correo: cuerpo.correo };
          const b = await api('POST', '/identidades/buscar', q);
          const id = (b.ux_lab_ids || [])[0] || b.ux_lab_id;
          if (!id) throw new Error('La persona ya existe, pero no se encontró su identificador UX Lab.');
          return id;
        }
      },
            inscribir: async (uxLabId) => {
        const alta = await api('POST', '/estudios/' + estudio + '/participaciones', { ux_lab_id: uxLabId });
        R2.reinscripcion = !!(alta && alta.reinscripcion);
        return alta;
      },
      registrar: (idParticipacion) => {
        const form = new FormData();
        form.append('tipo', 'consentimiento');
        form.append('tipo_evento', decision === 'Acepta' ? 'aceptar' : 'negar');
        form.append('version', R2.documentos.consentimiento.version);
        if (decision === 'Acepta') form.append('evidencia', archivo, archivo.name);
        return apiArchivo('/participaciones/' + idParticipacion + '/consentimientos', form);
      }
    });
    S.code = resultado.codigo;
    R2.participaciones.set(resultado.codigo, resultado.idParticipacion);
    R2.estudioParticipacion.set(resultado.codigo, S.study);
    if (resultado.consentimiento.id_consentimiento)
      R2.idsConsentimiento.set(resultado.idParticipacion, resultado.consentimiento.id_consentimiento);
    R2.confirmacion = { codigo: resultado.codigo, estudio: S.study, decision,
      version: R2.documentos.consentimiento.version,
      estado: resultado.consentimiento.estado_vigente };
    S.alta = null; // No retener nombres, RUT ni correo después de finalizar.
    R2.altaProceso = null;
  }

  // ---------- Actividad 58 (jueves): eventos, contacto e identidad ----------
  const tipoActual = () => (R2.ficha?.datos?.estado_vigente || []).find(e => e.tipo === 'consentimiento') || null;
  const fichaActual = () => R2.ficha && R2.ficha.codigo === S.ficha ? R2.ficha : null;
  const idParticipacionActual = () => R2.participaciones.get(S.ficha);
  const avisoD21 = '<div class="msg warn"><b>Privacidad D21:</b> no escribas nombres, RUT, correos ni otros datos identificatorios en el motivo, la observación o la justificación.</div>';

  function borrarSensibles() {
    // Los datos solo viven durante la pantalla que los muestra, nunca en storage/logs.
    R2.sensible = null;
    R2.contactoMotivo = null;
  }

  async function idConsentimientoActual() {
    const id = idParticipacionActual();
    if (!id) throw new Error('No se encontró la participación. Vuelve a cargar sus participantes.');
    const datos = fichaActual()?.datos || {};
    const tipo = tipoActual();
    const encontrado = tipo?.id_consentimiento || datos.id_consentimiento ||
      R2.idsConsentimiento.get(id) || (datos.historial || []).find(e => e.tipo === 'consentimiento')?.id_consentimiento;
    if (encontrado) return encontrado;
    // Solo entrega un UUID opaco; aplica los mismos controles de acceso que la ficha.
    const r = await api('GET', '/participaciones/' + encodeURIComponent(id) + '/consentimientos/identificador');
    if (!r.id_consentimiento) throw new Error('La API no devolvió el identificador del consentimiento.');
    R2.idsConsentimiento.set(id, r.id_consentimiento);
    return r.id_consentimiento;
  }

  async function abrirEvento(tipo) {
    if (!fichaActual()) await cargarFicha(S.ficha);
    if (!tipoActual()) throw new Error('No existe un consentimiento registrado para esta participación.');
    if (tipoActual().estado === 'revocado') throw new Error('El consentimiento está retirado: no admite más eventos.');
    if (tipo === 'retirar' && !['otorgado','pendiente_reconsentir'].includes(tipoActual().estado))
      throw new Error('Solo se puede retirar un consentimiento otorgado o pendiente de nueva versión.');
    R2.eventoTipo = tipo;
    if (tipo === 'reconsentir') {
      const codEstudio = R2.estudioParticipacion.get(S.ficha) || S.ceId;
      const uuid = uuidDe(codEstudio);
      if (!uuid) throw new Error('No se identificó el estudio de la participación.');
      const docs = lista(await api('GET', '/estudios/' + uuid + '/documentos-consentimiento'));
      const actual = docs.find(d => d.tipo === 'consentimiento' && d.vigente === true);
      if (!actual) throw new Error(VERSION_FALTA);
      if (tipoActual().version === actual.version && tipoActual().estado !== 'pendiente_reconsentir')
        throw new Error('Esta persona ya tiene registrada la versión vigente. Primero debe existir una nueva versión aprobada.');
      R2.documentoReconsentimiento = actual;
    }
    goProto('act58evento');
  }

  R.act58evento = () => {
    const retiro = R2.eventoTipo === 'retirar';
    const actual = tipoActual() || {};
    if (!R2.eventoTipo || !fichaActual()) return shell('c1', `<div class="card">No se encontró una ficha válida.${btn('Volver','c6','s')}</div>`);
    const version = retiro ? actual.version : R2.documentoReconsentimiento?.version;
    return shell('c1', `<div class="card"><h2 class="t">${retiro ? 'Registrar retiro' : 'Registrar reconsentimiento'} · ${h(S.ficha)}</h2>
      <p class="sub">${retiro ? 'La persona deja de participar. No es obligatorio que explique por qué.' : 'La persona debe conocer y firmar la nueva versión aprobada antes de continuar.'}</p>
      ${avisoD21}
      ${retiro ? '<div class="msg warn" role="alert">El retiro no se puede deshacer. Se solicitará una confirmación adicional antes de registrarlo.</div>' : ''}
      <div class="msg info">Evento: <b>${retiro?'retirar':'reconsentir'}</b> · Versión: <b>${h(version || '—')}</b>.</div>
      ${!retiro ? `<div class="msg warn">Este texto no sustituye al documento aprobado por el Comité de Ética. Entrega y explica el documento vigente antes de obtener la firma.</div>` : ''}
      <div class="fld"><label for="act58Archivo">${retiro ? 'Evidencia del retiro (opcional)' : 'Evidencia firmada de la nueva versión (obligatoria)'}</label>
      <input type="file" id="act58Archivo" accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png">
      <div class="hint">PDF, JPEG o PNG · máximo 10 MB.</div></div>
      <div class="acts">${btn('Cancelar','c6','s')}
        <button type="button" class="btn p" data-act="act58GuardarEvento">${retiro?'Confirmar retiro':'Guardar reconsentimiento'}</button></div></div>`);
  };

  async function guardarEvento() {
    if (!R2.eventoTipo) throw new Error('Selecciona un evento.');
    const tipo = R2.eventoTipo;
    const archivo = document.getElementById('act58Archivo')?.files?.[0] || null;
    act58.validarEvidenciaEvento(tipo, archivo, flujoConsentimiento.validarEvidencia);
    const version = tipo === 'retirar' ? tipoActual()?.version : R2.documentoReconsentimiento?.version;
    if (!version) throw new Error('No se pudo determinar la versión del documento.');
    const registrado = await act58.ejecutarEventoConfirmado(
      tipo,
      () => window.confirm(
        '¿Confirmas que esta persona desea retirarse del estudio? ' +
        'Esta decisión no se puede deshacer. ' +
        'Selecciona Cancelar para no registrar el retiro.'
      ),
      async () => {
        const id = await idConsentimientoActual();
        const form = new FormData();
        form.append('tipo_evento', tipo);
        form.append('tipo', 'consentimiento');
        form.append('version', version);
        if (archivo) form.append('evidencia', archivo, archivo.name);
        await apiArchivo('/consentimientos/' + encodeURIComponent(id) + '/eventos', form);
      }
    );
    if (!registrado) return;
    await cargarFicha(S.ficha);
    const codigoEstudio = R2.estudioParticipacion.get(S.ficha) || S.ceId;
    // La participación retirada aparece como retirada en C3; otras se recargan igualmente.
    try { await cargarParticipantes(codigoEstudio); } catch (_) { /* la ficha igual se actualizó */ }
    R2.eventoTipo = null;
    R2.documentoReconsentimiento = null;
    toast(tipo === 'retirar' ? 'Retiro registrado.' : 'Reconsentimiento registrado.', 'ok');
    goProto('c6');
  }

  R.act58contact = () => shell('c1', `<div class="card"><h2 class="t">Datos de contacto · ${h(S.ficha || '—')}</h2>
    <p class="sub">Acceso excepcional para el Investigador responsable o el Director. La consulta queda auditada.</p>
    ${avisoD21}
    <div class="fld"><label for="act58Motivo">Motivo del contacto *</label>
    <select id="act58Motivo"><option value="">Selecciona un motivo</option>
    <option value="coordinar_sesion">Coordinar o reprogramar una sesión</option>
    <option value="retiro">Gestión de retiro</option><option value="otro">Otro (requiere detalle)</option></select></div>
    <div class="fld"><label for="act58Detalle">Detalle para «Otro»</label>
    <textarea id="act58Detalle" rows="3" placeholder="Explica el propósito sin datos identificatorios"></textarea></div>
    <div class="acts">${btn('Cancelar','c6','s')}<button class="btn p" data-act="act58ConsultarContacto">Consultar contacto</button></div></div>`);

  async function consultarContacto() {
    const id = idParticipacionActual();
    if (!id) throw new Error('No se encontró la participación.');
    const motivo = val('act58Motivo'), detalle = val('act58Detalle');
    const body = act58.validarMotivo(motivo, detalle);
    const resultado = await api('POST', '/participaciones/' + encodeURIComponent(id) + '/contacto', body);
    R2.sensible = { clase: 'contacto', datos: act58.soloContacto(resultado) };
    R2.contactoMotivo = motivo;
    goProto('act58resultado');
  }

  R.act58identity = () => {
    if (!fichaActual()?.puedeDesenmascarar)
      return shell('c1', `<div class="card"><div class="msg warn" role="alert">No existe una autorización vigente para desenmascarar esta ficha.</div>
        <div class="acts">${btn('Volver', 'c6', 's')}${S.role === 'Investigador' ? '<button class="btn p" data-act="autPedirFicha">Pedir autorización al Director</button>' : ''}</div></div>`);
    const codigoEstudio = R2.estudioParticipacion.get(S.ficha) || S.ceId;
    return shell('c1', `<div class="card"><h2 class="t">Desenmascarar identidad (acceso excepcional)</h2>
    <p class="sub">Solo Director o usuario con autorización especial vigente de «ver_identidad». Toda consulta queda auditada.</p>
    ${avisoD21}
    <div class="msg info">Participante <b>${h(S.ficha)}</b> · estudio <b>${h(codigoEstudio)}</b>.</div>
    <div class="fld"><label for="act58Justificacion">Justificación (mínimo 20 caracteres) *</label>
      <textarea id="act58Justificacion" rows="4" placeholder="Indica el propósito autorizado, sin nombres ni RUT"></textarea></div>
    <div class="acts">${btn('Cancelar', fichaActual() ? 'c6' : 'a3','s')}
      <button class="btn p" data-act="act58Desenmascarar">Solicitar desenmascaramiento</button></div></div>`);
  };

  async function consultarIdentidad() {
    if (!fichaActual()?.puedeDesenmascarar)
      throw new Error('No tienes una autorización vigente para esta consulta.');
    // QA-05: se desenmascara por participante; la página nunca conoce el UX Lab ID antes de tiempo.
    const idParticipacion = idParticipacionActual();
    if (!idParticipacion) throw new Error('No se encontró la participación.');
    const justificacion = act58.validarJustificacion(val('act58Justificacion'));
    const resultado = await api('POST', '/participaciones/' + encodeURIComponent(idParticipacion) + '/desenmascarar',
      { justificacion });
    R2.sensible = { clase: 'identidad', datos: act58.soloIdentidad(resultado) };
    goProto('act58resultado');
  }

  R.act58resultado = () => {
    const datos = R2.sensible;
    if (!datos) return shell('c1', `<div class="card"><h2 class="t">Datos no disponibles</h2>
      <p class="sub">La información se eliminó al salir de la consulta.</p><div class="acts">${btn('Volver al panel','a3')}</div></div>`);
    const campos = datos.clase === 'contacto' ?
      [['codigo_seudonimo','Código seudónimo'],['nombre','Nombre'],['correo','Correo'],['telefono','Teléfono']] :
      [['ux_lab_id','UX Lab ID'],['nombre','Nombre'],['rut','RUT'],['correo','Correo'],['telefono','Teléfono'],['fecha_nacimiento','Fecha de nacimiento']];
    return shell('c1', `<div class="card"><h2 class="t">${datos.clase === 'contacto' ? 'Datos de contacto' : 'Identidad desenmascarada'}</h2>
      <div class="msg warn">Datos sensibles: no copies, compartas ni guardes esta pantalla. Se eliminan al salir.</div>
      <div class="tw"><table class="sumtbl" style="min-width:0">
      ${campos.map(([key, titulo]) => `<tr><td>${titulo}</td><td>${h(datos.datos[key] ?? '—')}</td></tr>`).join('')}</table></div>
      <div class="acts"><button type="button" class="btn p" data-act="act58CerrarSensibles">Cerrar y borrar datos</button></div></div>`);
  };

  // Captura de los botones heredados del prototipo ANTES de que puedan activar sus simulaciones.
  // No se emiten datos personales a consola, storage ni a otros componentes.
  const accionAct58 = async (accion) => {
    try {
      if (accion === 'act58RetiroForm') await abrirEvento('retirar');
      else if (accion === 'act58ReconsForm') await abrirEvento('reconsentir');
      else if (accion === 'act58ContactForm' || accion === 'contacto') { borrarSensibles(); go('act58contact'); }
      else if (accion === 'act58IdentityForm') { borrarSensibles(); go('act58identity'); }
      else if (accion === 'act58GuardarEvento') await guardarEvento();
      else if (accion === 'act58ConsultarContacto' || accion === 'contactOk') await consultarContacto();
      else if (accion === 'act58Desenmascarar') await consultarIdentidad();
      else if (accion === 'act58CerrarSensibles') { borrarSensibles(); go('a3'); }
    } catch (e) { toast(act58.mensajeError(e), 'err'); }
  };

  const accionesAct58 = new Set(['act58RetiroForm','act58ReconsForm','act58ContactForm','contacto',
    'act58IdentityForm','act58GuardarEvento','act58ConsultarContacto','contactOk','act58Desenmascarar',
    'act58CerrarSensibles','retirar']);
  let enviandoAct58 = false;
  window.addEventListener('click', e => {
    const a = e.target.closest('[data-act]');
    if (!a || !accionesAct58.has(a.dataset.act)) return;
    e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation();
    const accion = a.dataset.act;
    if (accion === 'contacto' && a.dataset.c) S.ficha = a.dataset.c;
    if (accion === 'retirar') { accionAct58('act58RetiroForm'); return; }
    if (enviandoAct58) return;
    enviandoAct58 = true;
    document.getElementById('app').classList.add('rl-busy');
    Promise.resolve(accionAct58(accion)).finally(() => {
      enviandoAct58 = false;
      document.getElementById('app').classList.remove('rl-busy');
    });
  }, true);

  // ---------- navegación: donde hay API, se llama antes de cambiar de pantalla ----------
  const goProto = go;
  let ocupado = false;
  async function conEspera(fn) {
    if (ocupado) return; ocupado = true; document.getElementById('app').classList.add('rl-busy');
    try { await fn(); } finally { ocupado = false; document.getElementById('app').classList.remove('rl-busy'); }
  }
  const val = (id) => ((document.getElementById(id) || {}).value || '').trim();

  // ---------- Actividad 73: cambio obligatorio de contrasena ----------
  // Este formulario se abre solamente despues de verificar el MFA.
  // No guarda contrasenas en localStorage, sessionStorage ni en la consola.
  const cambioClave = document.createElement('div');
  cambioClave.id = 'rl-cambio-clave';
  cambioClave.setAttribute('role', 'dialog');
  cambioClave.setAttribute('aria-modal', 'true');
  cambioClave.setAttribute('aria-labelledby', 'rl-cambio-titulo');
  cambioClave.style.cssText = 'display:none;position:fixed;inset:0;z-index:10010;background:rgba(11,14,50,.88);align-items:center;justify-content:center;padding:16px';
  cambioClave.innerHTML = `
    <form id="rl-form-cambio" style="background:#fff;color:#131315;width:100%;max-width:440px;padding:26px;border-radius:16px;font-family:Inter,Arial,sans-serif;box-shadow:0 20px 50px rgba(0,0,0,.3)">
      <h2 id="rl-cambio-titulo" style="color:#000B78;margin:0 0 10px;font-size:21px">Cambio obligatorio de contraseña</h2>
      <p style="font-size:14px;line-height:1.5;margin:0 0 14px">Por seguridad, debes reemplazar tu contraseña temporal antes de usar el sistema.</p>
                <label for="rl-clave-actual" style="display:block;margin-top:14px;font-size:14px">Contraseña temporal</label>
      <div class="rl-pw" style="margin-top:5px"><input id="rl-clave-actual" type="password" autocomplete="current-password" required
        style="width:100%;box-sizing:border-box;padding:10px"><button type="button" class="rl-ver" data-ver="rl-clave-actual" aria-pressed="false" aria-label="Mostrar contraseña">Mostrar</button></div>
      <label for="rl-clave-nueva" style="display:block;margin-top:14px;font-size:14px">Nueva contraseña (mínimo 12 caracteres)</label>
      <div class="rl-pw" style="margin-top:5px"><input id="rl-clave-nueva" type="password" autocomplete="new-password" minlength="12" required
        style="width:100%;box-sizing:border-box;padding:10px"><button type="button" class="rl-ver" data-ver="rl-clave-nueva" aria-pressed="false" aria-label="Mostrar contraseña">Mostrar</button></div>
      <p style="font-size:12px;line-height:1.4;color:#4B4F6B;margin:7px 0 0">Usa al menos 12 caracteres. Debe ser distinta de la contraseña anterior y de tu correo electrónico.</p>
      <label for="rl-clave-confirmar" style="display:block;margin-top:14px;font-size:14px">Confirmar nueva contraseña</label>
      <div class="rl-pw" style="margin-top:5px"><input id="rl-clave-confirmar" type="password" autocomplete="new-password" minlength="12" required
        style="width:100%;box-sizing:border-box;padding:10px"><button type="button" class="rl-ver" data-ver="rl-clave-confirmar" aria-pressed="false" aria-label="Mostrar contraseña">Mostrar</button></div>
      <p id="rl-cambio-error" role="alert" aria-live="polite" style="color:#B42318;font-size:13px;min-height:18px"></p>
      <button id="rl-cambio-guardar" type="submit"
        style="width:100%;background:#000B78;color:#fff;border:0;border-radius:9px;padding:12px;cursor:pointer">Actualizar contraseña</button>
      <button id="rl-cambio-salir" type="button"
        style="width:100%;margin-top:10px;background:#eee;color:#131315;border:0;border-radius:9px;padding:10px;cursor:pointer">Cerrar sesión</button>
    </form>`;
  document.body.appendChild(cambioClave);

  function abrirCambioClave() {
    cambioClave.style.display = 'flex';
    document.getElementById('rl-cambio-error').textContent = '';
    document.getElementById('rl-clave-actual').focus();
  }

  function ocultarCambioClave() {
    cambioClave.querySelector('#rl-form-cambio').reset();
    cambioClave.style.display = 'none';
  }

  cambioClave.querySelector('#rl-form-cambio').addEventListener('submit', async (evento) => {
    evento.preventDefault();
    if (!R2.token || !R2.usuario?.debe_cambiar_password) return;

    const actual = document.getElementById('rl-clave-actual').value;
    const nueva = document.getElementById('rl-clave-nueva').value;
    const confirmar = document.getElementById('rl-clave-confirmar').value;
    const error = document.getElementById('rl-cambio-error');
    const boton = document.getElementById('rl-cambio-guardar');
    error.textContent = '';

    if (nueva.length < 12) {
      error.textContent = 'La nueva contraseña debe tener al menos 12 caracteres.';
      return;
    }
    if (nueva === actual) {
      error.textContent = 'La nueva contraseña debe ser distinta de la temporal.';
      return;
    }
    const correoCuenta = String(R2.usuario?.correo || R2.correo || '').trim().toLowerCase();
    if (correoCuenta && nueva.trim().toLowerCase() === correoCuenta) {
      error.textContent = 'La nueva contraseña debe ser distinta del correo de la cuenta.';
      return;
    }
    if (nueva !== confirmar) {
      error.textContent = 'Las contraseñas nuevas no coinciden.';
      return;
    }

    boton.disabled = true;
    try {
      await api('POST', '/auth/password', { password_actual: actual, password_nueva: nueva });
      R2.usuario.debe_cambiar_password = false;
      ocultarCambioClave();
      try { await cargarEstudios(); } catch (_) { /* El panel se muestra igualmente. */ }
      goProto('a3');
      toast('Contraseña actualizada correctamente.', 'ok');
    } catch (err) {
      error.textContent = err.mensaje || 'No se pudo actualizar la contraseña.';
    } finally {
      boton.disabled = false;
    }
  });

  cambioClave.querySelector('#rl-cambio-salir').addEventListener('click', async () => {
    await go('a1');
    if (!R2.token) ocultarCambioClave();
    else document.getElementById('rl-cambio-error').textContent =
      'No se pudo cerrar la sesión. Inténtalo nuevamente.';
  });

  go = function (id) {
    // Mientras se deba cambiar la contrasena, no se puede acceder a otras pantallas.
    // El backend tambien restringe las rutas hasta completar el cambio.
    if (R2.token && R2.usuario?.debe_cambiar_password && id !== 'a1') {
      abrirCambioClave();
      return;
    }
    if (cur === 'act58resultado' && id !== 'act58resultado') borrarSensibles();
    if (id === 'bdir' || id === 'bid') { borrarSensibles(); return goProto('act58identity'); }
    if (id === 'c8') { borrarSensibles(); return goProto('act58contact'); }
    if (id === 'b6' || id === 'rec') {
      return conEspera(async () => {
        try { await abrirEvento(id === 'b6' ? 'retirar' : 'reconsentir'); }
        catch (e) { toast(act58.mensajeError(e), 'err'); }
      });
    }

    // Paso 1: correo y contraseña
    if (cur === 'a1' && id === 'a2') {
      return conEspera(async () => {
        const correo = val('u').toLowerCase(), password = (document.getElementById('pw') || {}).value || '';
        R2.correo = correo; S.err = false; S.errMsg = '';
        try {
          const r = await api('POST', '/auth/login', { correo, password }, false);
          R2.tmp = r.token_temporal; S.first = false; S.otpErr = '';
          if (r.enrolamiento_requerido) {
            act74MfaEnrolamiento = true;
            try { await mostrarQR(); }
            catch (err) {
              toast(err.mensaje || err.message || 'No se pudo preparar el segundo factor.', 'err');
              if (err.codigo === 'TOKEN_TEMPORAL_INVALIDO') { R2.tmp = null; act74MfaEnrolamiento = false; }
            }
            return;
          }
          act74MfaEnrolamiento = false;
          goProto('a2');
        } catch (e) {
          S.err = true; S.errMsg = e.codigo === 'MFA_PENDIENTE' ? 'Tu cuenta aún no tiene configurada la verificación en dos pasos. Contacta a Soporte.' : e.codigo === 'CREDENCIALES_INVALIDAS' ? 'Correo o contraseña incorrectos.' : e.codigo === 'PASSWORD_TEMPORAL_VENCIDA' ? (e.mensaje || 'Tu contraseña temporal venció: dura 48 horas. Pide al Director o a Soporte que te generen una nueva.') : e.codigo === 'DEMASIADOS_INTENTOS' ? 'Demasiados intentos. Espera un momento antes de volver a ingresar.' : e.codigo === 'SIN_RED' ? e.mensaje : 'No se pudo iniciar sesión. Intenta nuevamente más tarde.';
          render();
        }
      });
    }

    // Paso 2: código de la app o código de recuperación
    if ((cur === 'a2' || cur === 'a2r') && (id === 'a3' || id === 'a2c')) {
      return conEspera(async () => {
        const cuerpo = { token_temporal: R2.tmp };
        if (cur === 'a2') cuerpo.codigo = val('otp').replace(/\s/g, ''); else cuerpo.codigo_recuperacion = val('rc');
        try {
          const r = await api('POST', '/auth/login/mfa', cuerpo, false);
          R2.token = r.token;
          R2.tmp = null;
          S.otpErr = '';
          aplicarUsuario(r.usuario);
          if (r.usuario.debe_cambiar_password) {
            abrirCambioClave();
            return;
          }
          try { await cargarEstudios(); } catch (e) { /* el panel se muestra igual */ }
          toast('Sesión iniciada como ' + r.usuario.nombre + ' (' + r.usuario.rol + ')', 'ok');
          goProto('a3');
        } catch (e) {
          if (e.codigo === 'TOKEN_TEMPORAL_INVALIDO') { S.err = true; S.errMsg = e.mensaje; return goProto('a1'); }
          S.otpErr = e.codigo === 'CODIGO_INVALIDO' ? 'El código no es correcto. Revisa el celular y vuelve a intentar.' : (e.mensaje || 'No se pudo verificar.');
          render();
        }
      });
    }

    // Cerrar sesión (menú lateral)
    if (id === 'a1' && R2.token) {
      return conEspera(async () => {
        try {
          // Esperar la confirmación del backend antes de cerrar la sesión local.
          await api('POST', '/auth/logout');

          // Eliminar los datos de autenticación y de la sesión anterior.
          R2.token = null;
          R2.tmp = null;
          R2.correo = null;
          R2.usuario = null;
          R2.estudios = [];

          // Limpiar datos relacionados con participantes y consentimientos.
          R2.participaciones.clear();
          R2.estudioParticipacion.clear();
          R2.idsConsentimiento.clear();
          borrarSensibles();

          R2.eventoTipo = null;
          R2.documentos = null;
          R2.altaProceso = null;
          R2.confirmacion = null;
          R2.ficha = null;
          R2.pantallaAnterior = null;
          S.alta = null;
          S.err = false;
          ocultarCambioClave();

          // Volver al ingreso solamente después del cierre exitoso.
          goProto('a1');
          toast('Sesión cerrada correctamente.', 'ok');
        } catch (e) {
          toast(
            e.mensaje || 'No se pudo cerrar la sesión. Inténtalo nuevamente.',
            'err'
          );
        }
      });
    }

    // Sin sesión real no se entra a pantallas internas
    if (!R2.token && !id.startsWith('a')) { toast('Primero inicia sesión.', 'err'); return goProto('a1'); }

    // Estudios y participantes
    if (id === 'c1') return conEspera(async () => { try { await cargarEstudios(); } catch (e) { toast(e.mensaje || 'No se pudieron cargar los estudios. Intenta nuevamente.', 'err'); } goProto('c1'); });
    if (id === 'c3') return conEspera(async () => { try { await cargarParticipantes(S.ceId); } catch (e) { toast(e.mensaje || 'No se pudieron cargar los participantes. Intenta nuevamente.', 'err'); return; } goProto('c3'); });
    if (id === 'b3' && !S.recons) {
      return conEspera(async () => {
        try { await documentosVigentes(); goProto('b3'); }
        catch (e) { toast(e.mensaje || e.message || 'No se pudo consultar el consentimiento vigente.', 'err'); }
      });
    }
    if (id === 'c6') {
      return conEspera(async () => {
        try { await cargarFicha(S.ficha); goProto('c6'); }
        catch (e) { toast(e.mensaje || e.message || 'No se pudo abrir la ficha.', 'err'); }
      });
    }

    // B4: inscribir y luego guardar la decisión con la evidencia requerida.
    // Si falla el segundo POST se conserva el UUID en memoria: no se repite la inscripción.
    if (cur === 'b4' && id === 'b5' && !S.recons) {
      return conEspera(async () => {
        try {
          await registrarAlta();
                    toast(R2.reinscripcion
            ? 'La persona ya había participado en este estudio y se retiró. Quedó inscrita de nuevo, con un código nuevo.'
            : 'Participación y consentimiento registrados correctamente.', 'ok');
          R2.reinscripcion = false;
          goProto('b5');
        } catch (e) {
          const detalle = e.mensaje || e.message || 'No se pudo registrar el consentimiento.';
          toast(e.codigo === 'YA_PARTICIPA' ? 'La persona ya tiene una participación activa en este estudio. Revisa su ficha antes de intentar otra alta.': detalle, 'err');
        }
      });
    }
    return goProto(id);
  };

  document.addEventListener('click', (e) => {
    if (e.target.closest('[data-act="b0ok"]')) {
      R2.altaProceso = null; R2.confirmacion = null; R2.documentos = null;
    }
  }, true);

  document.addEventListener('click', (e) => { if (e.target.closest('[data-act="verqr"]')) { e.preventDefault(); e.stopImmediatePropagation(); mostrarQR(); } }, true);

  // Act80: al corregir un dato o reintentar, quitar el aviso anterior.
  document.addEventListener('input', (e) => {
    const id = e.target?.id;
    if (id === 'u' || id === 'pw') {
      S.err = false;
      S.errMsg = '';
      const aviso = document.querySelector('#app .msg.err[role="alert"]');
      if (aviso) aviso.remove();
    } else if (id === 'otp' || id === 'rc') {
      S.otpErr = '';
      const aviso = document.querySelector('#app .msg.err[role="alert"]');
      if (aviso) aviso.remove();
    } else if (id === 'act74-mfa-codigo') {
      const aviso = qrEl.querySelector('#act74-mfa-error');
      if (aviso) aviso.textContent = '';
    } else if (['act73Tipo', 'act73Version', 'act73Archivo'].includes(id)) {
      const aviso = document.getElementById('act73Error');
      if (aviso) aviso.textContent = '';
    }
  }, true);
  document.addEventListener('change', (e) => {
    if (['act73Tipo', 'act73Version', 'act73Archivo'].includes(e.target?.id)) {
      const aviso = document.getElementById('act73Error');
      if (aviso) aviso.textContent = '';
    }
  }, true);

  // Mostrar / ocultar contraseña

  document.addEventListener('click', (e) => {
        const b = e.target.closest('[data-act="verpw"], [data-ver]'); if (!b) return;
    e.preventDefault(); e.stopImmediatePropagation();
    const pw = document.getElementById(b.dataset.ver || 'pw'); if (!pw) return;
    const ver = pw.type === 'password'; pw.type = ver ? 'text' : 'password';
    b.textContent = ver ? 'Ocultar' : 'Mostrar'; b.setAttribute('aria-pressed', String(ver));
    b.setAttribute('aria-label', ver ? 'Ocultar contraseña' : 'Mostrar contraseña'); pw.focus();
  }, true);

  // Buscar persona existente (RUT o correo) sin mostrar datos personales
  document.addEventListener('click', async (e) => {
    const a = e.target.closest('[data-act="buscar"]'); if (!a) return;
    e.preventDefault(); e.stopImmediatePropagation();
    const q = val('brut'); const out = document.getElementById('bres'); if (!q) return;
    try {
      const r = await api('POST', '/identidades/buscar', q.includes('@') ? { correo: q.toLowerCase() } : { rut: q });
      const ids = r.ux_lab_ids || (r.ux_lab_id ? [r.ux_lab_id] : []);
      out.innerHTML = r.existe || ids.length ? `Ya existe: <b>${ids.join(', ')}</b>. Se inscribirá sin duplicarla.` : 'No existe: completa sus datos para registrarla.';
    } catch (err) { out.textContent = err.mensaje || 'No se pudo buscar.'; }
  }, true);

  window.addEventListener('hashchange', () => {
    if (location.hash !== '#act58resultado' && R2.sensible) {
      borrarSensibles();
      if (cur === 'act58resultado') go('a3');
    }
  });

  // Guardar estudio (C2): si el código ya existe, lo edita; si no, lo crea.
  // Devuelve el código guardado, o null si no se pudo.
  async function guardarEstudio() {
    const codigo = val('cc');
    if (!codigo) { toast('Escribe el código del estudio.', 'err'); return null; }
    // Los campos obligatorios de creación coinciden con el contrato real de la API.
    if (S.estudioNuevo && !val('cn')) {
      toast('Escribe el nombre del estudio.', 'err'); return null;
    }
    if (S.estudioNuevo && !val('fi')) {
      toast('Indica la fecha de inicio del estudio.', 'err'); return null;
    }
    const idExistente = uuidDe(codigo);
    // En un estudio nuevo no se permite reutilizar un código: terminaría editando otro estudio
    if (S.estudioNuevo && idExistente) {
      toast(`Ya existe un estudio con el código ${codigo}. Usa otro código o edítalo desde Mis estudios.`, 'err');
      return null;
    }
    const datos = {};
    if (val('cn')) datos.nombre = val('cn');
    if (val('cd')) datos.descripcion = val('cd');
    if (val('fi')) datos.fecha_inicio = val('fi');
    if (val('rh')) datos.retencion_hasta = val('rh');
    let guardado = null;
    await conEspera(async () => {
      try {
        let creado = null;
        if (idExistente) await api('PATCH', '/estudios/' + idExistente, datos);
        else creado = await api('POST', '/estudios', { codigo_estudio: codigo, ...datos });
        await cargarEstudios();
        // Si la lista viene paginada y el nuevo no quedó en la primera página, se agrega igual
        const c = creado && (creado.datos || creado);
        if (c && c.id_estudio && !STUDIES.some((s) => s.id === codigo)) {
          STUDIES.unshift({ id: codigo, n: datos.nombre || codigo, e: 'Borrador', cec: 'Pendiente de aprobación', p: 0, cecOk: false, _uuid: c.id_estudio });
        }
        S.estudioNuevo = false;
        toast('Estudio guardado.', 'ok');
        guardado = codigo;
      } catch (err) {
        toast(err.mensaje || 'No se pudo guardar el estudio.', 'err');
      }
    });
    return guardado;
  }

  document.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-act="estGuardar"]'); if (!b) return;
    e.preventDefault(); e.stopImmediatePropagation();
    if (await guardarEstudio()) goProto('c1');
  }, true);

  // H-22: «+ Nuevo estudio» abría el formulario con los datos de otro estudio (STUDIES[2])
  // y «Ver participantes» salía sin guardar. Ahora el formulario parte vacío y el botón
  // de avance guarda primero y después sigue con el estudio recién creado.
  // Va en window para correr antes que el manejador del prototipo (que usa document).
  window.addEventListener('click', (e) => {
    const a = e.target.closest('[data-go],[data-act]'); if (!a) return;
    const accion = a.dataset.act || '';
    if (accion === 'stuNew') {
      e.preventDefault(); e.stopImmediatePropagation();
      S.estudioNuevo = true;
      go('c2');
      return;
    }
    // Cualquier otra navegación (Cancelar, menú, Editar) sale del modo «nuevo»
    if (!accion.startsWith('estGuardar')) S.estudioNuevo = false;
  }, true);

  const c2AntesNuevo = R.c2;
  R.c2 = () => {
    const h = c2AntesNuevo();
    if (!S.estudioNuevo) return h;
    const destino = S.role === 'Investigador' ? 'c2e' : 'c1';
    const textoBoton = destino === 'c2e' ? 'Guardar y seguir: aprobación ética' : 'Guardar y volver a la lista';
    return h
      .replace(/<input id="cc" value="[^"]*">/, '<input id="cc" value="" placeholder="Ej.: EST-11" autocomplete="off">')
      .replace(/<input id="cn" value="[^"]*">/, '<input id="cn" value="" autocomplete="off">')
      .replace('<div class="grid2">',
        '<p class="hint" id="act91-u19-leyenda">Los campos marcados con * son obligatorios.</p><div class="grid2">')
      .replace(/(<input id="cc"[^>]*)(>)/, '$1 required aria-describedby="act91-u19-leyenda"$2')
      .replace(/(<input id="cn"[^>]*)(>)/, '$1 required aria-describedby="act91-u19-leyenda"$2')
      .replace(/(<input id="fi"[^>]*)(>)/, '$1 required aria-describedby="act91-u19-leyenda"$2')
      .replace(/<div class="msg (ok|warn)">[\s\S]*?<\/div>/,
        '<div class="msg info">Estudio nuevo: al guardarlo queda en <b>borrador</b>. Para activarlo hay que registrar la aprobación del Comité de Ética en el paso siguiente.</div>')
      .replace(/<button class="btn p" data-go="(c3|c2e)"[^>]*>[^<]*<\/button>/,
        `<button class="btn p" data-act="estGuardarSeguir" data-destino="${destino}">${textoBoton}</button>`);
  };

  document.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-act="estGuardarSeguir"]'); if (!b) return;
    e.preventDefault(); e.stopImmediatePropagation();
    const destino = b.dataset.destino || 'c1';
    const codigo = await guardarEstudio();
    if (!codigo) return;
    S.ceId = codigo;
    go(destino);
  }, true);

  // ---------- ACT73_DOCUMENTOS_REAL: versiones PDF de consentimiento ----------
  // Se reemplazan solamente d1/d2; no se simulan archivos de sesiones.
  const ACT73_MAX_PDF = 10 * 1024 * 1024;
  const ACT73_VERSION_RE = /^[A-Za-z0-9][A-Za-z0-9._-]{0,19}$/;
  let act73Documentos = [];
  let act73EstudioConsultado = null;
  let act73ErrorConsulta = '';
  let act73PuedeCargar = false;
  let act73PermisoConsultado = false;

  async function consultarDocumentosAct73(codigo) {
    act73Documentos = [];
    act73EstudioConsultado = codigo;
    act73ErrorConsulta = '';
    act73PuedeCargar = false;
    act73PermisoConsultado = false;
    const id = uuidDe(codigo);
    if (!id) return;
    try {
      act73Documentos = lista(await api('GET', '/estudios/' + encodeURIComponent(id) + '/documentos-consentimiento'));
      // H-20: la capacidad depende de la membresía vigente, no solo del rol visible.
      const permisos = await api('GET', '/estudios/' + encodeURIComponent(id) + '/permisos-actuales');
      act73PuedeCargar = permisos.puede_cargar === true;
      act73PermisoConsultado = true;
    } catch (e) {
      act73ErrorConsulta = e.mensaje || 'No se pudieron consultar los documentos del estudio.';
    }
  }

  R.d2 = () => {
    const estudio = STUDIES.find(s => s.id === S.fstudy);
    const docs = act73EstudioConsultado === S.fstudy ? act73Documentos : [];
    const error = act73EstudioConsultado === S.fstudy ? act73ErrorConsulta : '';
    const opciones = STUDIES.map(s => `<option value="${h(s.id)}" ${s.id === S.fstudy ? 'selected' : ''}>${h(s.id)} · ${h(s.n)}</option>`).join('');
    const permiteCarga = estudio && estudio.e !== 'Cerrado' && act73PermisoConsultado && act73PuedeCargar;
    return shell('d2', `<div class="card wide">
      <h2 class="t">Documentos de consentimiento</h2>
      <p class="sub">Versiones PDF registradas en la API. Los audios, videos y archivos de sesiones no se administran desde este módulo.</p>
      <div class="fld" style="max-width:580px"><label for="act73Estudio">Estudio</label>
        <select id="act73Estudio"><option value="">Selecciona un estudio</option>${opciones}</select></div>
      ${!estudio ? '<div class="msg info">Selecciona un estudio para consultar sus documentos.</div>' :
        error ? `<div class="msg err" role="alert">${h(error)}</div>` :
        !docs.length ? '<div class="msg info">No hay documentos registrados para este estudio.</div>' :
        `<div class="tw"><table><tr><th>Tipo</th><th>Versión</th><th>Estado</th><th>Huella SHA-256</th></tr>
        ${docs.map(d => `<tr><td>${h(d.tipo || '—')}</td><td>${h(d.version || '—')}</td>
          <td>${d.vigente ? '<span class="pill ok">Vigente</span>' : '<span class="pill n">Anterior</span>'}</td>
          <td><code style="overflow-wrap:anywhere">${h(d.documento_hash || '—')}</code></td></tr>`).join('')}
        </table></div>`}
      ${estudio?.e === 'Cerrado' ? '<div class="msg warn">Estudio cerrado: no se pueden subir nuevas versiones.</div>' : ''}
      ${estudio && estudio.e !== 'Cerrado' && !error && act73PermisoConsultado && !act73PuedeCargar
        ? '<div class="msg warn" role="alert">No tienes permiso de carga en este estudio. Solicita acceso al Investigador responsable antes de subir documentos.</div>' : ''}
      ${estudio && estudio.e !== 'Cerrado' && !error && !act73PermisoConsultado
        ? '<div class="msg warn" role="alert">No se pudo verificar el permiso de carga; por seguridad se deshabilitó la subida.</div>' : ''}
      <div class="acts"><span></span>
        ${permiteCarga ? '<button type="button" class="btn p" data-go="d1">+ Nueva versión PDF</button>' : ''}
      </div>
    </div>`);
  };

  R.d1 = () => {
    const estudio = STUDIES.find(s => s.id === S.fstudy);
    if (!estudio) return shell('d2', `<div class="card"><h2 class="t">Selecciona primero un estudio</h2>${btn('Volver', 'd2', 's')}</div>`);
    if (!act73PermisoConsultado || !act73PuedeCargar || estudio.e === 'Cerrado')
      return shell('d2', `<div class="card"><div class="msg warn" role="alert">No tienes permiso para subir documentos en el estudio seleccionado.</div>${btn('Volver', 'd2', 's')}</div>`);
    return shell('d2', `<div class="card">
      <h2 class="t">Subir nueva versión de consentimiento</h2>
      <p class="sub">Estudio: <b>${h(estudio.id)}</b> · ${h(estudio.n)}</p>
      <div class="msg info">El nuevo PDF reemplaza la versión vigente del mismo tipo, pero mantiene su registro histórico.</div>
      <form id="act73-form-doc">
        <div class="fld"><label for="act73Tipo">Tipo</label><select id="act73Tipo" required>
          <option value="consentimiento">Consentimiento</option><option value="asentimiento">Asentimiento</option></select></div>
        <div class="fld"><label for="act73Version">Nueva versión (por ejemplo v1.2)</label>
          <input id="act73Version" placeholder="v1.2" maxlength="20" required autocomplete="off">
          <div class="hint">1 a 20 caracteres: letras, números, punto, guion y guion bajo.</div></div>
        <div class="fld"><label for="act73Archivo">Archivo PDF</label>
          <input id="act73Archivo" type="file" accept=".pdf,application/pdf" required>
          <div class="hint">Solo PDF de hasta 10 MB. El servidor revisa también su contenido.</div></div>
        <p id="act73Error" role="alert" style="color:#B42318;font-size:13px"></p>
        <div class="acts">${btn('Cancelar', 'd2', 's')}
          <button type="submit" class="btn p">Subir versión</button></div>
      </form>
    </div>`);
  };

  document.addEventListener('change', e => {
    if (e.target?.id !== 'act73Estudio') return;
    S.fstudy = e.target.value || null;
    conEspera(async () => {
      await consultarDocumentosAct73(S.fstudy);
      goProto('d2');
    });
  });

  document.addEventListener('submit', e => {
    if (e.target?.id !== 'act73-form-doc') return;
    e.preventDefault();
    if (ocupado) return;
    const uuid = uuidDe(S.fstudy);
    const tipo = document.getElementById('act73Tipo').value;
    const version = document.getElementById('act73Version').value.trim();
    const archivo = document.getElementById('act73Archivo').files[0];
    const salida = document.getElementById('act73Error');
    salida.textContent = '';
    if (!R2.token || !uuid) { salida.textContent = 'Selecciona un estudio e inicia sesión.'; return; }
    if (!act73PermisoConsultado || !act73PuedeCargar ||
        !['Director', 'Investigador', 'Asistente'].includes(S.role)) {
      salida.textContent = 'No tienes permiso de carga en este estudio.'; return;
    }
    if (!['consentimiento', 'asentimiento'].includes(tipo)) { salida.textContent = 'Selecciona un tipo válido.'; return; }
    if (!ACT73_VERSION_RE.test(version)) { salida.textContent = 'Versión inválida: hasta 20 caracteres, letras, números, punto o guion.'; return; }
    if (!archivo) { salida.textContent = 'Selecciona un archivo PDF.'; return; }
    if (!/\.pdf$/i.test(archivo.name) || (archivo.type && archivo.type !== 'application/pdf')) {
      salida.textContent = 'Solo se admiten archivos PDF.'; return;
    }
    if (archivo.size === 0 || archivo.size > ACT73_MAX_PDF) {
      salida.textContent = 'El PDF debe tener contenido y no superar los 10 MB.'; return;
    }
    const form = new FormData();
    form.append('tipo', tipo);
    form.append('version', version);
    form.append('archivo', archivo, archivo.name);
    conEspera(async () => {
      try {
        await apiArchivo('/estudios/' + encodeURIComponent(uuid) + '/documentos-consentimiento', form);
        await consultarDocumentosAct73(S.fstudy);
        goProto('d2');
        toast('Nueva versión registrada correctamente.', 'ok');
      } catch (err) {
        const mensaje = err.codigo === 'VERSION_DUPLICADA' ? 'Esa versión ya existe para este tipo de documento.' :
          err.codigo === 'ARCHIVO_MUY_GRANDE' ? 'El PDF supera 10 MB.' :
          err.status === 403 ? 'No tienes permiso de carga en este estudio.' :
          (err.mensaje || 'No se pudo subir el documento.');
        const aviso = document.getElementById('act73Error');
        if (aviso) aviso.textContent = mensaje;
        else toast(mensaje, 'err');
      }
    });
  }, true);

  const act73GoAnterior = go;
  go = function (id) {
    if (id === 'a1') {
      act73Documentos = []; act73EstudioConsultado = null; act73ErrorConsulta = '';
      act73PuedeCargar = false; act73PermisoConsultado = false;
      return act73GoAnterior(id);
    }
    if (!['d1', 'd2'].includes(id) || !R2.token || R2.usuario?.debe_cambiar_password)
      return act73GoAnterior(id);
    if (id === 'd2') return conEspera(async () => {
      await consultarDocumentosAct73(S.fstudy);
      goProto('d2');
    });
    const estudio = STUDIES.find(s => s.id === S.fstudy);
    if (!estudio) { toast('Selecciona primero un estudio.', 'err'); return go('d2'); }
    if (estudio.e === 'Cerrado') { toast('No se puede cargar en un estudio cerrado.', 'err'); return; }
    if (!act73PermisoConsultado || !act73PuedeCargar) {
      toast('No tienes permiso de carga en este estudio o no se pudo verificar.', 'err'); return;
    }
    return goProto('d1');
  };


  // ---------- ACT73_EXPORTACIONES_REAL: API real y ZIP autenticado ----------
  // Sin endpoint de listado global: se guardan solo IDs de esta sesion;
  // otro usuario autorizado puede consultar una solicitud con su UUID.
  const act73ExpConocidas = new Map();
  let act73ExpUltima = null;
  let act73ExpSeleccionada = null;
  const act73ExpUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  const act73ExpEstados = {
    solicitada: 'Pendiente de aprobación',
    aprobada: 'Aprobada, preparando paquete',
    lista: 'Lista para descargar',
    rechazada: 'Rechazada',
    vencida: 'Vencida'
  };
  const act73ExpTextoEstado = e => act73ExpEstados[e] || String(e || '—');
  const act73ExpFecha = f => f ? new Date(f).toLocaleString('es-CL') : '—';
  const act73ExpNombreProp = {
    analisis: 'Análisis',
    informe: 'Informe',
    publicacion: 'Publicación'
  };

  // H-12: orientacion sobre el uso previsto de los datos.
  const act73ExpAyudaProp = {
    analisis: 'Para analizar los datos del estudio.',
    informe: 'Para elaborar un informe de resultados del estudio.',
    publicacion: 'Para preparar una publicación de resultados de investigación.'
  };

  function act73ExpGuardar(x) {
    if (!x || !act73ExpUuid.test(x.id_exportacion || '')) {
      throw new Error('La API no entregó un identificador de exportación válido.');
    }
    act73ExpConocidas.set(x.id_exportacion, x);
    return x;
  }

  // Identificadores internos no son nombres para mostrar en la interfaz.
  // El UUID completo sigue disponible para copiarlo cuando la API lo exige.
  function act80ExpReferencia(x) {
    return x.codigo_exportacion ||
      ('Solicitud ' + String(x.id_exportacion || '').slice(0, 8).toUpperCase());
  }
  function act80ExpCopiar(x) {
    return `<button type="button" class="lnk" data-act="act80ExpCopiarId"
      data-id="${h(x.id_exportacion)}">Copiar ID para consultas</button>`;
  }

  function act73ExpListaHTML() {
    const items = Array.from(act73ExpConocidas.values());
    if (!items.length) {
      return '<div class="msg info">No hay solicitudes consultadas en esta sesión. Puedes solicitar una nueva o buscar una existente por su identificador.</div>';
    }
    return `<div class="tw"><table>
      <thead><tr><th>Código</th><th>Propósito</th><th>Fecha</th><th>Estado</th><th>Acciones</th></tr></thead>
      <tbody>${items.map(x => `<tr>
        <td><code>${h(act80ExpReferencia(x))}</code></td>
        <td>${h(act73ExpNombreProp[x.proposito] || x.proposito)}</td>
        <td>${h(act73ExpFecha(x.fecha_solicitud))}</td>
        <td>${h(act73ExpTextoEstado(x.estado))}</td>
        <td>
          <button type="button" class="lnk" data-act="act73ExpVer"
            data-id="${h(x.id_exportacion)}">Consultar</button>
          ${x.estado === 'lista' ? ` · <button type="button" class="lnk"
            data-act="act73ExpBajar" data-id="${h(x.id_exportacion)}">Descargar ZIP</button>` : ''}
        </td>
      </tr>`).join('')}</tbody></table></div>`;
  }

  function act73ExpEstudios() {
    const actual = [S.fstudy, S.study, S.ceId]
      .find(c => STUDIES.some(s => s.id === c)) || '';
    return '<option value="">Selecciona un estudio</option>' +
      STUDIES.map(s => `<option value="${h(s.id)}" ${s.id === actual ? 'selected' : ''}>
        ${h(s.id)} · ${h(s.n)}</option>`).join('');
  }

  R.d3 = () => shell('d3', `<div class="card">
    <h2 class="t">Solicitar exportación de datos</h2>
    <p class="sub">Solicita un paquete de datos desidentificados para el estudio seleccionado.</p>
    <div class="msg info" id="act73-exp-zip" role="note">
      <b>¿Qué contiene la descarga?</b>
      <p>Recibirás un archivo <b>.ZIP</b> con dos documentos:</p>
      <ul>
        <li><b>participantes.csv:</b> código E- de cada participación elegible,
          estado del consentimiento y mes de inscripción.</li>
        <li><b>LEEME.txt:</b> propósito, cantidad de personas y explicación
          de las medidas de desidentificación.</li>
      </ul>
      <p>No incluye nombres, RUT, datos de contacto ni archivos originales
        de sesiones. La desidentificación reduce el riesgo, pero no garantiza
        anonimato total.</p>
    </div>
    <form id="act73-exp-solicitar">
      <div class="fld">
        <label for="act73-exp-estudio">Estudio</label>
        <select id="act73-exp-estudio" required>${act73ExpEstudios()}</select>
      </div>
      <div class="fld">
        <label for="act73-exp-proposito">¿Para qué utilizarás los datos?</label>
        <select id="act73-exp-proposito" required
          aria-describedby="act73-exp-ayuda">
          <option value="analisis">Análisis</option>
          <option value="informe">Informe</option>
          <option value="publicacion">Publicación</option>
        </select>
        <div class="hint" id="act73-exp-ayuda" role="status"
          aria-live="polite">${h(act73ExpAyudaProp.analisis)}</div>
      </div>
      <div class="msg info">La versión actual no admite filtros personalizados.
        No se exportan nombres, RUT, contacto ni archivos originales.</div>
      <div class="acts">
        <button type="button" class="btn s" data-go="d6">Mis solicitudes</button>
        <button type="submit" class="btn p">Solicitar exportación (.ZIP)</button>
      </div>
    </form></div>`);

  R.d4 = () => {
    const x = act73ExpUltima && act73ExpConocidas.get(act73ExpUltima);
    if (!x) {
      return shell('d4', `<div class="card">
        <h2 class="t">Sin solicitud reciente</h2>
        <p class="sub">Crea una solicitud para ver su resultado.</p>
        <div class="acts">${btn('Solicitar exportación', 'd3')}</div></div>`);
    }
    return shell('d4', `<div class="card">
      <div class="check">✓</div>
      <h2 class="t">Solicitud registrada en la API</h2>
      <p class="sub">${x.estado === 'solicitada'
        ? 'Pendiente de la decisión del Investigador responsable.'
        : 'Consulta su estado y descarga el paquete cuando esté disponible.'}</p>
      <div class="big">${h(act80ExpReferencia(x))}</div>
      <div class="tw"><table class="sumtbl" style="min-width:0">
        <tr><td>Identificador para consultas</td>
          <td><code>${h(act80ExpReferencia(x))}</code> · ${act80ExpCopiar(x)}</td></tr>
        <tr><td>Propósito</td><td>${h(act73ExpNombreProp[x.proposito] || x.proposito)}</td></tr>
        <tr><td>Estado</td><td>${h(act73ExpTextoEstado(x.estado))}</td></tr>
        <tr><td>Vencimiento</td><td>${h(act73ExpFecha(x.fecha_vencimiento))}</td></tr>
      </table></div>
      <div class="hint">Conserva el identificador si otra persona autorizada debe aprobarla:
        la API todavía no ofrece un listado global de solicitudes.</div>
      <div class="acts">
        ${btn('Ver solicitudes', 'd6', 's')}
        ${x.estado === 'lista' ? `<button type="button" class="btn p"
          data-act="act73ExpBajar" data-id="${h(x.id_exportacion)}">
          Descargar ZIP</button>` : ''}
      </div></div>`);
  };

  R.d6 = () => shell('d6', `<div class="card wide">
    <h2 class="t">Exportaciones del estudio</h2>
    <p class="sub">Se muestran solicitudes creadas o consultadas en esta sesión.
      El backend no dispone aún de un endpoint para listar todas las exportaciones.</p>
    ${act73ExpListaHTML()}
    <div class="fld" style="margin-top:18px">
      <label for="act73-exp-buscar">Consultar solicitud por ID de seguimiento</label>
      <input id="act73-exp-buscar" type="text" autocomplete="off"
        placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx">
      <div class="hint">Si alguien te compartió una solicitud, pega aquí su identificador completo.
        El servidor solo permite consultar solicitudes propias o del
        Investigador responsable, con los permisos correspondientes.</div>
    </div>
    <div class="acts">
      <button type="button" class="btn s" data-act="act73ExpBuscar" data-enter>Consultar ID</button>
      ${btn('Nueva solicitud', 'd3')}
    </div></div>`);

  R.d7 = () => {
    const x = act73ExpSeleccionada && act73ExpConocidas.get(act73ExpSeleccionada);
    if (!x) {
      return shell('d7', `<div class="card"><h2 class="t">Selecciona una solicitud</h2>
        <div class="acts">${btn('Volver', 'd6', 's')}</div></div>`);
    }
    return shell('d7', `<div class="card">
      <h2 class="t">Revisar solicitud · ${h(act80ExpReferencia(x))}</h2>
      <p class="sub">La aprobación está reservada al Investigador responsable del estudio.</p>
      <div class="tw"><table class="sumtbl" style="min-width:0">
        <tr><td>Referencia</td><td><code>${h(act80ExpReferencia(x))}</code> · ${act80ExpCopiar(x)}</td></tr>
        <tr><td>Propósito</td><td>${h(act73ExpNombreProp[x.proposito] || x.proposito)}</td></tr>
        <tr><td>Estado</td><td>${h(act73ExpTextoEstado(x.estado))}</td></tr>
        <tr><td>Solicitada el</td><td>${h(act73ExpFecha(x.fecha_solicitud))}</td></tr>
        <tr><td>Vence</td><td>${h(act73ExpFecha(x.fecha_vencimiento))}</td></tr>
      </table></div>
      ${x.estado === 'solicitada' ? `<div class="fld" style="margin-top:16px">
        <label for="act73-exp-motivo">Motivo de la decisión (mínimo 5 caracteres)</label>
        <textarea id="act73-exp-motivo" rows="3"
          placeholder="Explica la aprobación o rechazo, sin datos personales"></textarea>
      </div>` : ''}
      <div class="acts">
        ${btn('Volver', 'd6', 's')}
        ${x.estado === 'solicitada' && S.role === 'Investigador' ? `
          <button type="button" class="btn s"
            data-act="act73ExpDecidir" data-decision="rechazar">Rechazar</button>
          <button type="button" class="btn p"
            data-act="act73ExpDecidir" data-decision="aprobar">Aprobar</button>` : ''}
        ${x.estado === 'lista' ? `<button type="button" class="btn p"
          data-act="act73ExpBajar" data-id="${h(x.id_exportacion)}">Descargar ZIP</button>` : ''}
      </div></div>`);
  };

  async function act73ExpConsultar(id) {
    if (!act73ExpUuid.test(id)) {
      throw new Error('Escribe un identificador UUID válido.');
    }
    return act73ExpGuardar(
      await api('GET', '/exportaciones/' + encodeURIComponent(id))
    );
  }

  async function act73ExpDescargar(id) {
    const x = await act73ExpConsultar(id);
    if (x.estado !== 'lista') {
      throw new Error('La exportación no está disponible para descarga: ' +
        act73ExpTextoEstado(x.estado));
    }

    let respuesta;
    try {
      respuesta = await fetch(
        API + '/exportaciones/' + encodeURIComponent(id) + '/descarga',
        {
          method: 'GET',
          headers: { Authorization: 'Bearer ' + R2.token },
          cache: 'no-store'
        }
      );
    } catch (_) {
      throw new Error('No se pudo conectar con la API.');
    }

    if (!respuesta.ok) {
      let detalle = {};
      try { detalle = await respuesta.json(); } catch (_) {}
      throw new Error(detalle.error?.mensaje ||
        'La descarga fue rechazada por la API (HTTP ' + respuesta.status + ').');
    }

    const zip = await respuesta.blob();
    if (!zip.size) throw new Error('La API devolvió un archivo vacío.');

    const nombre = String(x.codigo_exportacion || 'exportacion')
      .replace(/[^A-Za-z0-9_-]/g, '') + '.zip';

    const enlace = URL.createObjectURL(zip);
    try {
      const a = document.createElement('a');
      a.href = enlace;
      a.download = nombre;
      document.body.appendChild(a);
      a.click();
      a.remove();
    } finally {
      setTimeout(() => URL.revokeObjectURL(enlace), 30000);
    }
    toast('Descarga ZIP iniciada.', 'ok');
  }

  // H-12: actualiza la ayuda cuando cambia el proposito.
  document.addEventListener('change', e => {
    if (e.target?.id !== 'act73-exp-proposito') return;

    const ayuda = document.getElementById('act73-exp-ayuda');
    if (ayuda) {
      ayuda.textContent = act73ExpAyudaProp[e.target.value] ||
        'Selecciona un propósito válido.';
    }
  });

  document.addEventListener('submit', e => {
    if (e.target?.id !== 'act73-exp-solicitar') return;
    e.preventDefault();
    e.stopImmediatePropagation();

    if (ocupado || !R2.token || R2.usuario?.debe_cambiar_password) return;

    const codigo = document.getElementById('act73-exp-estudio')?.value || '';
    const proposito = document.getElementById('act73-exp-proposito')?.value || '';
    const uuid = uuidDe(codigo);

    if (!uuid) {
      toast('Selecciona un estudio disponible.', 'err');
      return;
    }
    if (!['analisis', 'informe', 'publicacion'].includes(proposito)) {
      toast('Selecciona un propósito válido.', 'err');
      return;
    }

    conEspera(async () => {
      try {
        const x = act73ExpGuardar(
          await api('POST',
            '/estudios/' + encodeURIComponent(uuid) + '/exportaciones',
            { proposito, filtros: {} })
        );
        act73ExpUltima = x.id_exportacion;
        S.fstudy = codigo;
        goProto('d4');
        toast('Solicitud creada en la API.', 'ok');
      } catch (err) {
        toast(err.mensaje || err.message || 'No se pudo solicitar la exportación.', 'err');
      }
    });
  }, true);

  const act73ExpAcciones = new Set([
    'act73ExpBuscar', 'act73ExpVer', 'act73ExpDecidir', 'act73ExpBajar'
  ]);

  document.addEventListener('click', e => {
    const boton = e.target.closest('[data-act]');
    if (!boton || !act73ExpAcciones.has(boton.dataset.act)) return;

    e.preventDefault();
    e.stopImmediatePropagation();

    if (ocupado || !R2.token || R2.usuario?.debe_cambiar_password) return;

    const accion = boton.dataset.act;
    const id = accion === 'act73ExpBuscar'
      ? (document.getElementById('act73-exp-buscar')?.value || '').trim()
      : accion === 'act73ExpDecidir'
        ? act73ExpSeleccionada
        : boton.dataset.id;

    conEspera(async () => {
      try {
        if (accion === 'act73ExpBajar') {
          await act73ExpDescargar(id);
          return;
        }

        if (accion === 'act73ExpDecidir') {
          if (S.role !== 'Investigador') {
            throw new Error('Solo el Investigador responsable puede decidir.');
          }

          const motivo =
            (document.getElementById('act73-exp-motivo')?.value || '').trim();
          const decision = boton.dataset.decision;

          if (motivo.length < 5) {
            throw new Error('El motivo debe tener al menos 5 caracteres.');
          }
          if (!['aprobar', 'rechazar'].includes(decision)) {
            throw new Error('Decisión inválida.');
          }

          const respuesta = await api('PATCH',
              '/exportaciones/' + encodeURIComponent(id) + '/aprobacion',
              { decision, motivo });
            act73ExpGuardar(respuesta.exportacion || respuesta);
          toast('Decisión registrada por la API.', 'ok');
          goProto('d7');
          return;
        }

        const x = await act73ExpConsultar(id);
        act73ExpSeleccionada = x.id_exportacion;
        goProto('d7');
      } catch (err) {
        toast(err.mensaje || err.message || 'Operación no disponible.', 'err');
      }
    });
  }, true);

  const act73ExpGoAnterior = go;
  go = function(id) {
    if (id === 'a1') {
      const salida = act73ExpGoAnterior(id);
      Promise.resolve(salida).then(() => {
        if (!R2.token) {
          act73ExpConocidas.clear();
          act73ExpUltima = null;
          act73ExpSeleccionada = null;
        }
      });
      return salida;
    }

    if (!['d3', 'd4', 'd6', 'd7'].includes(id) ||
        !R2.token || R2.usuario?.debe_cambiar_password) {
      return act73ExpGoAnterior(id);
    }
    return goProto(id);
  };

  // ---------- ACT73_CUENTAS_REAL: administración de cuentas mediante API ----------
  let act73Usuarios = [];
  let act73MfaAviso = null;
  const act73Roles = ['Director', 'Soporte', 'Investigador', 'Asistente', 'Estudiante', 'Invitado'];
  const act73FechaCorta = f => f ? String(f).slice(0, 10) : '—';

  // La contraseña temporal solo se muestra una vez, sin guardarla en storage.
  const act73ClaveDialogo = document.createElement('div');
  act73ClaveDialogo.id = 'act73-clave-dialogo';
  act73ClaveDialogo.setAttribute('role', 'dialog');
  act73ClaveDialogo.setAttribute('aria-modal', 'true');
  act73ClaveDialogo.style.cssText = 'display:none;position:fixed;inset:0;background:rgba(11,14,50,.85);z-index:10020;align-items:center;justify-content:center;padding:16px';
  act73ClaveDialogo.innerHTML = `<div style="background:#fff;border-radius:16px;padding:24px;width:100%;max-width:440px;color:#131315;font-family:Inter,Arial,sans-serif">
    <h2 style="color:#000B78;margin:0 0 10px">Contraseña temporal</h2>
    <p id="act73-clave-cuenta" style="overflow-wrap:anywhere"></p>
    <div class="msg warn" role="alert" style="margin:12px 0"><b>Atención: esta contraseña se muestra una sola vez.</b> Cópiala antes de cerrar y entrégala por un canal seguro. No la envíes por correo.</div>
    <div id="act73-clave-valor" style="font-size:20px;font-weight:700;letter-spacing:.04em;padding:12px;background:#f2f3fa;border-radius:8px;user-select:all;overflow-wrap:anywhere"></div>
    <p id="act73-clave-estado" role="status" aria-live="polite" style="font-size:13px"></p>
    <div class="acts" style="margin-top:18px">
      <button type="button" id="act73-clave-copiar" class="btn s">Copiar contraseña</button>
      <button type="button" id="act73-clave-cerrar" class="btn p">Ya la guardé; cerrar</button>
    </div>
  </div>`;

  document.body.appendChild(act73ClaveDialogo);

  function act73OcultarClave() {
    act73ClaveDialogo.querySelector('#act73-clave-valor').textContent = '';
    act73ClaveDialogo.querySelector('#act73-clave-cuenta').textContent = '';
    act73ClaveDialogo.querySelector('#act73-clave-estado').textContent = '';
    act73ClaveDialogo.style.display = 'none';
  }

  function act73MostrarClave(correo, clave) {
    act73ClaveDialogo.querySelector('#act73-clave-cuenta').textContent = 'Cuenta: ' + correo;
    act73ClaveDialogo.querySelector('#act73-clave-valor').textContent = clave;
    act73ClaveDialogo.querySelector('#act73-clave-estado').textContent = '';
    act73ClaveDialogo.style.display = 'flex';
    act73ClaveDialogo.querySelector('#act73-clave-cerrar').focus();
  }

  act73ClaveDialogo.querySelector('#act73-clave-copiar')
    .addEventListener('click', async () => {
      const estado = act73ClaveDialogo.querySelector('#act73-clave-estado');
      const clave = act73ClaveDialogo.querySelector('#act73-clave-valor').textContent;

      if (!clave) {
        estado.textContent = 'No hay contraseña disponible para copiar.';
        return;
      }

      try {
        if (!navigator.clipboard?.writeText) {
          throw new Error('Portapapeles no disponible');
        }

        await navigator.clipboard.writeText(clave);
        estado.textContent = 'Contraseña copiada. Entrégala por un canal seguro.';
      } catch (_) {
        estado.textContent = 'No se pudo copiar automáticamente. Selecciona la contraseña y cópiala manualmente.';
      }
    });

  act73ClaveDialogo.querySelector('#act73-clave-cerrar')
    .addEventListener('click', act73OcultarClave);

  const act73AdminPermitido = () =>
    R2.token && !R2.usuario?.debe_cambiar_password &&
    ['Director', 'Soporte'].includes(S.role);

  const act73PantallaCuentas = () => S.role === 'Soporte' ? 'e3' : 'e1';

  async function act73CargarUsuarios() {
    act73Usuarios = lista(await api('GET', '/usuarios'));
  }

  function act73FilaUsuario(u) {
    const estadoVisual = window.PlaGesAct80Jueves.estadoCuenta(u);
    const puedeGestionar = S.role === 'Director' || u.nombre_rol !== 'Director';
    const esPropio = u.correo?.toLowerCase() === R2.usuario?.correo?.toLowerCase();
    const esDirector = S.role === 'Director';

    const opcionesRol = act73Roles
      .filter(r => esDirector || r !== 'Director')
      .map(r => `<option value="${h(r)}" ${r === u.nombre_rol ? 'selected' : ''}>${h(r)}</option>`)
      .join('');

    return `<tr data-act73-user="${h(u.id_usuario)}">
      <td><b>${h(u.nombre)}</b><div class="hint">${h(u.correo)}</div></td>
      <td>${puedeGestionar && !esPropio
        ? `<select data-act73-rol="1" aria-label="Rol de ${h(u.correo)}">${opcionesRol}</select>
           <button type="button" class="lnk" data-act="act73UserRol"
             data-id="${h(u.id_usuario)}">Guardar rol</button>`
        : h(u.nombre_rol)}</td>
      <td><span class="pill ${estadoVisual === 'Activa' ? 'ok' : 'err'}">${h(estadoVisual)}</span></td>
      <td>${u.mfa_activo ? 'Configurado' : 'Pendiente'}</td>
      <td>${h(act73FechaCorta(u.fecha_expiracion))}</td>
      <td>${puedeGestionar && !esPropio ? `
        <button type="button" class="lnk" data-act="act73UserBloqueo"
          data-id="${h(u.id_usuario)}"
          data-activo="${u.activo ? 'false' : 'true'}">
          ${u.activo ? 'Bloquear' : 'Activar'}
        </button> ·
        <button type="button" class="lnk" data-act="act73UserClave"
          data-id="${h(u.id_usuario)}">Restablecer clave</button> ·
        <button type="button" class="lnk" data-act="act73UserMfa"
          data-id="${h(u.id_usuario)}">Reiniciar MFA</button>
        ` : 'Sin permisos'}
      </td>
    </tr>`;
  }

  function act73RenderUsuarios(pantalla) {
    const titulo = pantalla === 'e3' ? 'Cuentas de usuario' : 'Usuarios y roles';

    return shell(pantalla, `<div class="card wide">
      <div class="top" style="margin:0 0 14px">
        <div>
          <h2 class="t">${titulo}</h2>
          <p class="sub" style="margin:0">
            Cuentas obtenidas de la API real. Los cambios se auditan en el servidor.
          </p>
        </div>
        ${btn('+ Nueva cuenta', 'e2')}
      </div>

      ${act73MfaAviso ? `<div id="act73-mfa-aviso" class="msg ok" role="status" aria-live="polite">
        <b>MFA reiniciado correctamente.</b>
        La cuenta <b>${h(act73MfaAviso)}</b> deberá configurar nuevamente
        su aplicación autenticadora en su próximo inicio de sesión.
      </div>` : ''}

      <div class="fld" style="display:flex;flex-wrap:wrap;gap:12px;align-items:flex-end;margin-bottom:14px">
        <label style="flex:2;min-width:190px" for="act73-buscar">Buscar por nombre o correo
          <input id="act73-buscar" type="search" autocomplete="off"
            placeholder="Escribe un nombre o correo">
        </label>
        <label style="flex:1;min-width:145px" for="act73-filtro-rol">Filtrar por rol
          <select id="act73-filtro-rol"><option value="">Todos los roles</option>
            ${act73Roles.map(rol => `<option value="${h(rol)}">${h(rol)}</option>`).join('')}
          </select>
        </label>
        <label style="flex:1;min-width:145px" for="act73-filtro-estado">Filtrar por estado
          <select id="act73-filtro-estado"><option value="">Todos los estados</option>
            <option value="Activa">Activa</option><option value="Bloqueada">Bloqueada</option>
            <option value="Vencida">Vencida</option>
          </select>
        </label>
      </div>
      <p id="act73-cuentas-contador" class="hint" role="status" aria-live="polite">
        ${act73Usuarios.length} cuentas disponibles
      </p>
      <div class="tw"><table>
        <thead><tr>
          <th>Nombre / correo</th><th>Rol</th><th>Estado</th>
          <th>MFA</th><th>Vence</th><th>Acciones</th>
        </tr></thead>
        <tbody id="act73-cuentas-filas">${act73Usuarios.map(act73FilaUsuario).join('') ||
          '<tr><td colspan="6">No hay cuentas disponibles.</td></tr>'}
          <tr id="act73-sin-resultados" style="display:none"><td colspan="6">No hay cuentas que coincidan con los filtros.</td></tr>
        </tbody>
      </table></div>

      <div class="hint" style="margin-top:12px">
        Solo Director puede administrar cuentas de Director.
        Restablecer una contraseña o reiniciar MFA puede cerrar sesiones activas.
      </div>
    </div>`);
  }

  R.e1 = () => act73RenderUsuarios('e1');
  R.e3 = () => act73RenderUsuarios('e3');

  // H-01, U11 y U21: búsquedas y filtros locales sobre cuentas reales, sin UUID visible.
  function act73AplicarFiltros() {
    const campo = document.getElementById('act73-buscar');
    if (!campo) return;
    const texto = campo.value.trim().toLocaleLowerCase('es');
    const rol = document.getElementById('act73-filtro-rol')?.value || '';
    const estado = document.getElementById('act73-filtro-estado')?.value || '';
    let visibles = 0;
    document.querySelectorAll('#act73-cuentas-filas tr[data-act73-user]').forEach(fila => {
      const usuario = act73Usuarios.find(u => u.id_usuario === fila.dataset.act73User);
      if (!usuario) { fila.style.display = 'none'; return; }
      const coincideNombre = [usuario.nombre, usuario.correo]
        .some(valor => String(valor || '').toLocaleLowerCase('es').includes(texto));
      const coincideRol = !rol || usuario.nombre_rol === rol;
      const coincideEstado = !estado || window.PlaGesAct80Jueves.estadoCuenta(usuario) === estado;
      const mostrar = coincideNombre && coincideRol && coincideEstado;
      fila.style.display = mostrar ? '' : 'none';
      if (mostrar) visibles += 1;
    });
    const contador = document.getElementById('act73-cuentas-contador');
    if (contador) contador.textContent = visibles + ' de ' + act73Usuarios.length + ' cuentas';
    const vacio = document.getElementById('act73-sin-resultados');
    if (vacio) vacio.style.display = visibles === 0 && act73Usuarios.length > 0 ? '' : 'none';
  }

  document.addEventListener('input', e => {
    if (e.target?.id === 'act73-buscar') act73AplicarFiltros();
  });
  document.addEventListener('change', e => {
    if (['act73-filtro-rol', 'act73-filtro-estado'].includes(e.target?.id))
      act73AplicarFiltros();
  });

  R.e2 = () => shell('e2', `<div class="card">
    <h2 class="t">Crear cuenta</h2>
    <p class="sub">
      La API entrega una contraseña temporal que se muestra una sola vez.
    </p>

    <form id="act73-user-form">
      <div class="fld">
        <label for="act73-user-nombre">Nombre</label>
        <input id="act73-user-nombre" required maxlength="150" autocomplete="off">
      </div>
      <div class="fld">
        <label for="act73-user-correo">Correo</label>
        <input id="act73-user-correo" type="email" required autocomplete="off">
      </div>
      <div class="fld">
        <label for="act73-user-rol">Rol</label>
        <select id="act73-user-rol">
          ${act73Roles
            .filter(r => S.role === 'Director' || r !== 'Director')
            .map(r => `<option value="${h(r)}">${h(r)}</option>`)
            .join('')}
        </select>
      </div>
      <div class="fld">
        <label for="act73-user-fin">
          Fecha de término (requerida para roles temporales)
        </label>
        <input id="act73-user-fin" type="date">
        <div class="hint">
          El servidor valida qué roles necesitan fecha de expiración.
        </div>
      </div>
      <div class="acts">
        <button class="btn s" type="button"
          data-go="${act73PantallaCuentas()}">Cancelar</button>
        <button type="submit" class="btn p">Crear cuenta</button>
      </div>
    </form>
  </div>`);

  document.addEventListener('submit', e => {
    if (e.target?.id !== 'act73-user-form') return;

    e.preventDefault();
    e.stopImmediatePropagation();

    if (ocupado || !act73AdminPermitido()) return;

    const nombre = (document.getElementById('act73-user-nombre')?.value || '').trim();
    const correo = (document.getElementById('act73-user-correo')?.value || '')
      .trim().toLowerCase();
    const rol = document.getElementById('act73-user-rol')?.value || '';
    const fecha = document.getElementById('act73-user-fin')?.value || '';

    if (!nombre || !correo || !act73Roles.includes(rol)) {
      return toast('Completa los campos obligatorios.', 'err');
    }

    conEspera(async () => {
      try {
        const creado = await api('POST', '/usuarios', {
          nombre,
          correo,
          rol,
          ...(fecha ? { fecha_expiracion: fecha } : {})
        });

        try {
          await act73CargarUsuarios();
          goProto(act73PantallaCuentas());
        } catch (_) {
          toast('Cuenta creada; no se pudo actualizar el listado.', 'err');
        }

        if (creado.password_temporal) {
          act73MostrarClave(creado.correo || correo, creado.password_temporal);
        } else {
          toast('Cuenta creada sin contraseña temporal en la respuesta.', 'err');
        }
      } catch (err) {
        toast(err.mensaje || err.message || 'No se pudo crear la cuenta.', 'err');
      }
    });
  }, true);

  const act73AccionesUsuario = new Set([
    'act73UserBloqueo',
    'act73UserClave',
    'act73UserMfa',
    'act73UserRol'
  ]);

  document.addEventListener('click', e => {
    const boton = e.target.closest('[data-act]');
    if (!boton || !act73AccionesUsuario.has(boton.dataset.act)) return;

    e.preventDefault();
    e.stopImmediatePropagation();

    if (ocupado || !act73AdminPermitido()) return;

    const user = act73Usuarios.find(u => u.id_usuario === boton.dataset.id);

    if (!user) {
      return toast('La cuenta ya no está disponible. Actualiza el listado.', 'err');
    }

    if (S.role !== 'Director' && user.nombre_rol === 'Director') {
      return toast('No tienes permiso para administrar Director.', 'err');
    }

    const accion = boton.dataset.act;
    const cuerpo =
      accion === 'act73UserBloqueo' ? { activo: boton.dataset.activo === 'true' } :
      accion === 'act73UserClave' ? { restablecer_password: true } :
      accion === 'act73UserMfa' ? { reiniciar_mfa: true } :
      { rol: boton.closest('tr')?.querySelector('select[data-act73-rol]')?.value };

    if (
      accion === 'act73UserRol' &&
      (!act73Roles.includes(cuerpo.rol) || cuerpo.rol === user.nombre_rol)
    ) {
      return toast('Selecciona un rol diferente.', 'err');
    }

    const textoAccion =
      accion === 'act73UserBloqueo' ? (cuerpo.activo ? 'activar' : 'bloquear') :
      accion === 'act73UserClave' ? 'restablecer la contraseña de' :
      accion === 'act73UserMfa' ? 'reiniciar el MFA de' :
      'cambiar el rol de';

    if (!confirm(`¿Confirmas ${textoAccion} ${user.correo}?`)) return;

    conEspera(async () => {
      try {
        const actualizado = await api(
          'PATCH',
          '/usuarios/' + encodeURIComponent(user.id_usuario),
          cuerpo
        );

        act73MfaAviso = accion === 'act73UserMfa' ? user.correo : null;

        try {
          await act73CargarUsuarios();
          goProto(act73PantallaCuentas());
        } catch (_) {
          toast('Cambio aplicado; no se pudo actualizar el listado.', 'err');
        }

        if (actualizado.password_temporal) {
          act73MostrarClave(user.correo, actualizado.password_temporal);
        } else if (accion === 'act73UserMfa') {
          toast('MFA reiniciado. La persona deberá configurarlo nuevamente al iniciar sesión.', 'ok');
        } else {
          toast('Cambio aplicado en la API.', 'ok');
        }
      } catch (err) {
        toast(err.mensaje || err.message || 'No se pudo actualizar la cuenta.', 'err');
      }
    });
  }, true);

  const act73CuentasGoAnterior = go;

  go = function(id) {
    if (id === 'a1') {
      const salida = act73CuentasGoAnterior(id);

      Promise.resolve(salida).then(() => {
        if (!R2.token) {
          act73Usuarios = [];
          act73MfaAviso = null;
          act73OcultarClave();
        }
      });

      return salida;
    }

    if (!['e1', 'e2', 'e3'].includes(id)) {
      return act73CuentasGoAnterior(id);
    }

    if (!act73AdminPermitido()) {
      toast('Solo Director y Soporte pueden administrar cuentas.', 'err');
      return;
    }

    if (id === 'e2') return goProto('e2');

    return conEspera(async () => {
      try {
        await act73CargarUsuarios();
        goProto(id);
      } catch (err) {
        toast(
          err.mensaje || err.message || 'No se pudieron consultar las cuentas.',
          'err'
        );
      }
    });
  };

  // ---------- ACT73_ASIGNAR_ESTUDIO_REAL: asignación mínima de usuarios ----------
  const act73AsigUuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  let act73AsigEstudio = null;
  let act73AsigMiembros = [];
  let act73AsigResponsable = null;

  async function act73AsigConsultar(codigo) {
    const id = uuidDe(codigo);
    if (!id) throw new Error('Selecciona un estudio válido.');
    const [respuesta, estudio] = await Promise.all([
      api('GET', '/estudios/' + encodeURIComponent(id) + '/membresias'),
      api('GET', '/estudios/' + encodeURIComponent(id))
    ]);
    act73AsigMiembros = lista(respuesta);
    act73AsigResponsable = estudio?.id_responsable || null;
    act73AsigEstudio = codigo;
  }

  R.c4 = () => {
    const codigo = act73AsigEstudio || S.ceId;
    const estudio = STUDIES.find(s => s.id === codigo);

    return shell('c1', `<div class="card wide">
      <h2 class="t">Asignar usuario a un estudio</h2>
      <p class="sub">Consulta las membresías reales y asigna una cuenta existente.
        El servidor verifica los permisos del Investigador.</p>

      <div class="fld" style="max-width:580px">
        <label for="act73-asig-estudio">Estudio</label>
        <select id="act73-asig-estudio">
          ${STUDIES.map(s =>
            `<option value="${h(s.id)}" ${s.id === codigo ? 'selected' : ''}>
              ${h(s.id)} · ${h(s.n)}
            </option>`
          ).join('')}
        </select>
      </div>

      ${estudio ? `<div class="msg info">
        Estudio: <b>${h(estudio.id)} · ${h(estudio.n)}</b>
      </div>` : ''}

      <h3 style="font-size:16px;margin:18px 0 8px">Integrantes actuales</h3>
      <div class="tw"><table>
        <tr><th>Nombre</th><th>Rol</th><th>Consultar</th><th>Cargar</th><th>Modificar</th><th>Descargar</th><th>Exportar</th><th>Vence</th><th>Acciones</th></tr>
        ${act73AsigMiembros.map(m => {
          // Sin confirmación del responsable, bloquear preventivamente la edición.
          const esResponsable = !act73AsigResponsable ||
            m.id_usuario === act73AsigResponsable;
          return `<tr data-responsable="${esResponsable}">
          <td>${h(m.nombre)}<div class="hint">${h(m.correo)}</div></td>
          <td>${h(m.nombre_rol)}</td>
          <td><input type="checkbox" data-perm="puede_consultar" ${m.puede_consultar ? 'checked' : ''} disabled aria-label="Consultar"></td>
          <td><input type="checkbox" data-perm="puede_cargar" ${m.puede_cargar ? 'checked' : ''} ${esResponsable ? 'disabled' : ''} aria-label="Cargar"></td>
          <td><input type="checkbox" data-perm="puede_modificar" ${m.puede_modificar ? 'checked' : ''} ${esResponsable ? 'disabled' : ''} aria-label="Modificar"></td>
          <td><input type="checkbox" data-perm="puede_descargar" ${m.puede_descargar ? 'checked' : ''} ${esResponsable ? 'disabled' : ''} aria-label="Descargar"></td>
          <td><input type="checkbox" data-perm="puede_exportar" ${m.puede_exportar ? 'checked' : ''} ${esResponsable ? 'disabled' : ''} aria-label="Exportar"></td>
          <td>${h(m.fecha_fin ? String(m.fecha_fin).slice(0, 10) : '—')}</td>
          <td>${esResponsable
            ? '<span class="hint">Permisos del responsable: no se editan desde aquí.</span>'
            : `<button type="button" class="btn s" data-act="act73GuardarPermisos" data-id="${h(m.id_membresia)}">Guardar permisos</button>`}</td>
        </tr>`; }).join('') ||
        '<tr><td colspan="9">No hay membresías vigentes visibles.</td></tr>'}
      </table></div>

      <h3 style="font-size:16px;margin:20px 0 8px">Nueva asignación</h3>

      <form id="act73-asig-form">
        <div class="fld">
          <label for="act73-asig-usuario">Correo de la cuenta existente</label>
          <input id="act73-asig-usuario" type="email" required maxlength="254"
            autocomplete="off" placeholder="persona@ejemplo.cl">
          <div class="hint">
            Ingresa el correo institucional de una cuenta ya creada. El sistema
            identificará la cuenta sin pedir códigos técnicos y mostrará su nombre y rol.
          </div>
        </div>

        <div class="fld">
          <label for="act73-asig-fin">Acceso hasta (opcional)</label>
          <input id="act73-asig-fin" type="date">
        </div>

        <fieldset class="fld" id="act73-permisos-nuevo">
          <legend>Permisos de la nueva asignación</legend>
          <div style="display:flex;flex-wrap:wrap;gap:14px">
            <label><input type="checkbox" checked disabled> Consultar (obligatorio)</label>
            <label><input type="checkbox" id="act73-nuevo-cargar"> Cargar</label>
            <label><input type="checkbox" id="act73-nuevo-modificar"> Modificar</label>
            <label><input type="checkbox" id="act73-nuevo-descargar"> Descargar</label>
            <label><input type="checkbox" id="act73-nuevo-exportar"> Exportar</label>
          </div>
        </fieldset>

        <div class="acts">
          ${btn('Volver', 'c3', 's')}
          <button type="submit" class="btn p">
            Asignar a este estudio
          </button>
        </div>
      </form>
    </div>`);
  };

  // H-21: editar los permisos de una membresia vigente.
  document.addEventListener('click', e => {
    const boton = e.target.closest('[data-act="act73GuardarPermisos"]');
    if (!boton) return;
    e.preventDefault();
    e.stopPropagation();
    e.stopImmediatePropagation();

    if (ocupado || !R2.token || S.role !== 'Investigador' ||
        R2.usuario?.debe_cambiar_password) return;

    const idMembresia = boton.dataset.id;
    const idEstudio = uuidDe(act73AsigEstudio);
    const fila = boton.closest('tr');
    if (fila?.dataset.responsable === 'true') {
      toast('Los permisos del responsable no se modifican desde esta pantalla.', 'err');
      return;
    }

    if (!act73AsigUuidRe.test(idMembresia) || !idEstudio || !fila) {
      toast('No se pudo identificar la membresía.', 'err');
      return;
    }

    const permisos = { puede_consultar: true };
    for (const clave of ['puede_cargar', 'puede_modificar',
      'puede_descargar', 'puede_exportar']) {
      const casilla = fila.querySelector('[data-perm="' + clave + '"]');
      if (!casilla) {
        toast('Falta una casilla de permisos.', 'err');
        return;
      }
      permisos[clave] = casilla.checked;
    }

    if (!confirm('¿Guardar estos cambios de permisos?')) return;

    conEspera(async () => {
      try {
        await api('PATCH',
          '/estudios/' + encodeURIComponent(idEstudio) +
          '/membresias/' + encodeURIComponent(idMembresia),
          permisos);
        await act73AsigConsultar(act73AsigEstudio);
        goProto('c4');
        toast('Permisos actualizados correctamente.', 'ok');
      } catch (err) {
        toast(err.mensaje || err.message ||
          'No se pudieron actualizar los permisos.', 'err');
      }
    });
  }, true);

  document.addEventListener('change', e => {
    if (e.target?.id !== 'act73-asig-estudio' ||
        ocupado || S.role !== 'Investigador') return;

    const codigo = e.target.value;

    conEspera(async () => {
      try {
        await act73AsigConsultar(codigo);
        S.ceId = codigo;
        goProto('c4');
      } catch (err) {
        toast(err.mensaje || err.message ||
          'No fue posible cargar las membresías.', 'err');
      }
    });
  });

  document.addEventListener('submit', e => {
    if (e.target?.id !== 'act73-asig-form') return;

    e.preventDefault();
    e.stopImmediatePropagation();

    if (ocupado || !R2.token || S.role !== 'Investigador' ||
        R2.usuario?.debe_cambiar_password) return;

    const usuario =
      (document.getElementById('act73-asig-usuario')?.value || '').trim().toLowerCase();
    const fin =
      document.getElementById('act73-asig-fin')?.value || '';

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(usuario)) {
      return toast('Introduce un correo de cuenta válido.', 'err');
    }

    const idEstudio = uuidDe(act73AsigEstudio);

    if (!idEstudio) {
      return toast('Estudio no disponible.', 'err');
    }

    const permisos = {
      puede_consultar: true,
      puede_cargar: Boolean(document.getElementById('act73-nuevo-cargar')?.checked),
      puede_modificar: Boolean(document.getElementById('act73-nuevo-modificar')?.checked),
      puede_descargar: Boolean(document.getElementById('act73-nuevo-descargar')?.checked),
      puede_exportar: Boolean(document.getElementById('act73-nuevo-exportar')?.checked)
    };

    if (!confirm('¿Asignar este usuario con los permisos seleccionados?')) {
      return;
    }

    conEspera(async () => {
      try {
        await api(
          'POST',
          '/estudios/' + encodeURIComponent(idEstudio) + '/membresias',
          {
            correo_usuario: usuario,
            ...permisos,
            ...(fin ? { fecha_fin: fin } : {})
          }
        );

        await act73AsigConsultar(act73AsigEstudio);
        goProto('c4');
        toast('Usuario asignado al estudio correctamente.', 'ok');
      } catch (err) {
        toast(err.mensaje || err.message ||
          'No se pudo asignar el usuario.', 'err');
      }
    });
  }, true);

  const act73AsigGoAnterior = go;

  go = function(id) {
    if (id === 'a1') {
      const salida = act73AsigGoAnterior(id);

      Promise.resolve(salida).then(() => {
        if (!R2.token) {
          act73AsigEstudio = null;
          act73AsigMiembros = [];
        }
      });

      return salida;
    }

    if (id !== 'c4') return act73AsigGoAnterior(id);

    if (S.role !== 'Investigador' || !R2.token ||
        R2.usuario?.debe_cambiar_password) {
      toast('Solo el Investigador autorizado puede asignar usuarios.', 'err');
      return;
    }

    return conEspera(async () => {
      try {
        await act73AsigConsultar(S.ceId || STUDIES[0]?.id);
        goProto('c4');
      } catch (err) {
        toast(err.mensaje || err.message ||
          'No se pudo consultar el equipo.', 'err');
      }
    });
  };


  // ---------- ACT91_D16_AUDITORIA_REAL ----------
  // Auditoria real: nunca utilizar los registros AUD del prototipo.
  const act91AuditRoles = ['Director', 'Investigador'];
  const act91AuditLimite = 50;
  const act91AuditUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

  const act91AuditAcciones = [
    ['crear', 'Crear'],
    ['leer', 'Consultar'],
    ['actualizar', 'Modificar'],
    ['eliminar', 'Eliminar'],
    ['descargar', 'Descargar'],
    ['exportar', 'Exportar'],
    ['desenmascarar', 'Ver identidad'],
    ['aprobar', 'Aprobar'],
    ['rechazar', 'Rechazar'],
    ['revocar', 'Revocar'],
    ['login_exitoso', 'Ingreso correcto'],
    ['login_fallido', 'Ingreso fallido'],
    ['cierre_sesion', 'Cerrar sesión']
  ];

  const act91AuditFiltrosVacios = () => ({
    accion: '',
    resultado: '',
    id_usuario: '',
    id_estudio: '',
    desde: '',
    hasta: ''
  });

  let act91AuditFiltros = act91AuditFiltrosVacios();
  let act91AuditDesplazamiento = 0;
  let act91AuditDatos = [];
  let act91AuditTotal = 0;
  let act91AuditError = '';
  let act91AuditNombresEquipo = new Map();

  // Nombres legibles en la bitácora. Solo se usan directorios ya autorizados
  // para el rol; sin acceso a ellos se muestra un texto neutral, no un UUID.
  function act91AuditNombreUsuario(id) {
    if (!id) return 'Intento sin cuenta';
    if (id === R2.usuario?.id_usuario) return R2.usuario.nombre || 'Mi cuenta';
    const cuenta = S.role === 'Director'
      ? act73Usuarios.find(u => u.id_usuario === id) : null;
    return cuenta?.nombre || act91AuditNombresEquipo.get(id) || 'Cuenta no identificada';
  }
  function act91AuditNombreEstudio(id) {
    if (!id) return '—';
    const estudio = STUDIES.find(e => e._uuid === id);
    return estudio?.id || 'Estudio no identificado';
  }

  function act91AuditFecha(valor) {
    if (!valor || Number.isNaN(Date.parse(valor))) return '—';
    return new Date(valor).toLocaleString('es-CL', {
      timeZone: 'America/Santiago'
    });
  }

  function act91AuditParametros(conPagina) {
    const parametros = new URLSearchParams();

    for (const clave of [
      'accion', 'resultado', 'id_usuario', 'id_estudio', 'desde', 'hasta'
    ]) {
      if (act91AuditFiltros[clave]) {
        parametros.set(clave, act91AuditFiltros[clave]);
      }
    }

    if (conPagina) {
      parametros.set('limite', String(act91AuditLimite));
      parametros.set('desplazamiento', String(act91AuditDesplazamiento));
    }

    return parametros.toString();
  }

  async function act91AuditCargar() {
    const respuesta = await api('GET', '/auditoria?' + act91AuditParametros(true));

    if (!respuesta || !Array.isArray(respuesta.datos) ||
        !respuesta.paginacion ||
        !Number.isInteger(respuesta.paginacion.total) ||
        respuesta.paginacion.total < 0 ||
        !Number.isInteger(respuesta.paginacion.limite) ||
        !Number.isInteger(respuesta.paginacion.desplazamiento)) {
      throw new Error('La API devolvió un formato de auditoría inesperado.');
    }

    // Para Investigador, los nombres de miembros se consultan solo en estudios
    // visibles y autorizados por la API de membresías; no se descifran identidades.
    act91AuditNombresEquipo.clear();
    if (S.role === 'Investigador') {
      const estudios = [...new Set(respuesta.datos.map(a => a.id_estudio).filter(Boolean))];
      await Promise.all(estudios.map(async id => {
        try {
          const miembros = lista(await api('GET',
            '/estudios/' + encodeURIComponent(id) + '/membresias'));
          for (const m of miembros) {
            if (m.id_usuario && m.nombre) act91AuditNombresEquipo.set(m.id_usuario, m.nombre);
          }
        } catch (_) { /* Sin permiso de membresía: nombre no disponible. */ }
      }));
    }
    act91AuditDatos = respuesta.datos;
    act91AuditTotal = respuesta.paginacion.total;
    act91AuditError = '';
  }

  R.e5 = () => {
    if (!R2.token || !act91AuditRoles.includes(S.role)) {
      return shell('a3',
        '<div class="card"><h2>Acceso no autorizado</h2>' +
        '<p>No tienes permiso para consultar el registro de actividad.</p></div>');
    }

    const alcance = S.role === 'Investigador'
      ? 'Únicamente eventos de los estudios donde eres responsable.'
      : 'Eventos autorizados de todo el sistema.';

    const inicio = act91AuditTotal
      ? act91AuditDesplazamiento + 1 : 0;
    const termino = Math.min(
      act91AuditDesplazamiento + act91AuditDatos.length,
      act91AuditTotal
    );
    const pagina = Math.floor(
      act91AuditDesplazamiento / act91AuditLimite
    ) + 1;
    const paginas = Math.max(
      1, Math.ceil(act91AuditTotal / act91AuditLimite)
    );

    return shell('e5', `<div class="card wide">
      <h2 class="t">Registro de actividad</h2>
      <p class="sub">${h(alcance)}
        La bitácora es de solo lectura.</p>

      <form id="act91AuditForm">
        <div class="grid2">
          <div class="fld">
            <label for="act91AuditAccion">Qué se hizo</label>
            <select id="act91AuditAccion">
              <option value="">Todas las acciones</option>
              ${act91AuditAcciones.map(([valor, nombre]) =>
                `<option value="${h(valor)}"
                  ${act91AuditFiltros.accion === valor ? 'selected' : ''}>
                  ${h(nombre)}
                </option>`).join('')}
            </select>
          </div>

          <div class="fld">
            <label for="act91AuditResultado">Resultado</label>
            <select id="act91AuditResultado">
              <option value="">Todos los resultados</option>
              <option value="exito"
                ${act91AuditFiltros.resultado === 'exito' ? 'selected' : ''}>
                Correcto
              </option>
              <option value="error"
                ${act91AuditFiltros.resultado === 'error' ? 'selected' : ''}>
                Error
              </option>
            </select>
          </div>

          <div class="fld">
            <label for="act91AuditUsuario">Usuario</label>
            <select id="act91AuditUsuario">
              <option value="">Todos los usuarios</option>
              ${(S.role === 'Director'
                ? act73Usuarios : R2.usuario?.id_usuario ? [{
                    id_usuario: R2.usuario.id_usuario,
                    nombre: R2.usuario.nombre || 'Mi cuenta',
                    correo: R2.usuario.correo || ''
                  }] : [])
                .map(u => `<option value="${h(u.id_usuario)}"
                    ${act91AuditFiltros.id_usuario === u.id_usuario ? 'selected' : ''}>
                    ${h(u.nombre || u.correo || 'Cuenta')}
                  </option>`).join('')}
            </select>
          </div>

          <div class="fld">
            <label for="act91AuditEstudio">Estudio</label>
            <select id="act91AuditEstudio">
              <option value="">Todos los estudios</option>
              ${STUDIES.filter(e => e._uuid).map(e => `
                <option value="${h(e._uuid)}"
                  ${act91AuditFiltros.id_estudio === e._uuid ? 'selected' : ''}>
                  ${h(e.id)} · ${h(e.n)}
                </option>`).join('')}
            </select>
          </div>

          <div class="fld">
            <label for="act91AuditDesde">Desde</label>
            <input id="act91AuditDesde" type="date"
              value="${h(act91AuditFiltros.desde)}">
          </div>

          <div class="fld">
            <label for="act91AuditHasta">Hasta</label>
            <input id="act91AuditHasta" type="date"
              value="${h(act91AuditFiltros.hasta)}">
          </div>
        </div>

        <div class="acts">
          <button type="button" class="btn s"
            data-act="act91AuditLimpiar">Limpiar filtros</button>
          <button type="submit" class="btn p">Aplicar filtros</button>
        </div>
      </form>

      ${act91AuditError
        ? `<div class="msg err" role="alert">${h(act91AuditError)}</div>`
        : ''}

      <div class="top" style="margin:18px 0 10px">
        <div>
          <b>Mostrando ${inicio}–${termino}
            de ${act91AuditTotal} registros</b>
          <div class="hint">Los resultados se consultan al servidor.</div>
        </div>
        <button type="button" class="btn s"
          data-act="act91AuditExportar">Exportar CSV</button>
      </div>

      <div class="tw">
        <table>
          <thead>
            <tr>
              <th>Fecha y hora</th>
              <th>Usuario</th>
              <th>Acción</th>
              <th>Entidad</th>
              <th>Estudio</th>
              <th>Resultado</th>
              <th>Motivo</th>
            </tr>
          </thead>
          <tbody>
            ${act91AuditDatos.map(a => `<tr>
              <td>${h(act91AuditFecha(a.fecha_hora))}</td>
              <td>${h(act91AuditNombreUsuario(a.id_usuario))}</td>
              <td>${h(a.accion || '—')}</td>
              <td>${h(a.entidad || '—')}</td>
              <td>${h(act91AuditNombreEstudio(a.id_estudio))}</td>
              <td>${h(a.resultado === 'exito' ? 'Correcto'
                : a.resultado === 'error' ? 'Error'
                : a.resultado || '—')}</td>
              <td>${a.justificacion
                ? h(a.justificacion)
                : '<span title="No se requiere motivo para esta acción" aria-label="No se requiere motivo para esta acción">—</span>'}</td>
            </tr>`).join('') ||
              `<tr><td colspan="7">${
                act91AuditError
                  ? 'No se pudieron cargar los eventos.'
                  : 'No hay eventos que coincidan con los filtros.'
              }</td></tr>`}
          </tbody>
        </table>
      </div>

      <p class="hint">El símbolo «—» en Motivo significa
        que no se requiere motivo para esa acción.</p>

      <div class="acts">
        <button type="button" class="btn s"
          data-act="act91AuditAnterior"
          ${act91AuditDesplazamiento === 0 ? 'disabled' : ''}>
          Anterior
        </button>
        <span class="hint">Página ${pagina} de ${paginas}</span>
        <button type="button" class="btn s"
          data-act="act91AuditSiguiente"
          ${termino >= act91AuditTotal ? 'disabled' : ''}>
          Siguiente
        </button>
      </div>

      <div class="acts">
        <span class="hint">Exportar CSV descarga los registros
          que coinciden con los filtros aplicados, no solo esta página.
          El servidor limita la exportación a 10.000 registros.</span>
        <button type="button" class="btn s"
          data-act="act91AuditActualizar">Actualizar registro</button>
      </div>
    </div>`);
  };

  // El Investigador recibe acceso visible a su propia auditoria.
  if (!MENU.Investigador.some(item => item[1] === 'e5')) {
    MENU.Investigador.push(['Registro de actividad', 'e5']);
  }

  if (!QUICK.Investigador.includes('e5')) {
    QUICK.Investigador.push('e5');
  }

  async function act91AuditAbrir() {
    if (S.role === 'Director') {
      try { await act73CargarUsuarios(); }
      catch (_) { act73Usuarios = []; } // No inventar identidades si falla el directorio.
    }
    act91AuditDatos = [];
    act91AuditTotal = 0;
    act91AuditError = '';

    try {
      await act91AuditCargar();
    } catch (err) {
      act91AuditError = err.status === 403
        ? 'Tu cuenta no tiene acceso a la bitácora. Comprueba los permisos de auditoría de tu rol.'
        : (err.mensaje || err.message ||
          'No se pudo consultar el registro de actividad.');
    }

    goProto('e5');
  }

  function act91AuditLeerFiltros() {
    const obtener = id =>
      (document.getElementById(id)?.value || '').trim();

    const nuevos = {
      accion: obtener('act91AuditAccion'),
      resultado: obtener('act91AuditResultado'),
      id_usuario: obtener('act91AuditUsuario'),
      id_estudio: obtener('act91AuditEstudio'),
      desde: obtener('act91AuditDesde'),
      hasta: obtener('act91AuditHasta')
    };

    if (nuevos.accion &&
        !act91AuditAcciones.some(([clave]) => clave === nuevos.accion)) {
      throw new Error('Selecciona una acción válida.');
    }

    if (nuevos.resultado &&
        !['exito', 'error'].includes(nuevos.resultado)) {
      throw new Error('Selecciona un resultado válido.');
    }

    if (nuevos.id_usuario && !act91AuditUuid.test(nuevos.id_usuario)) {
      throw new Error('El identificador de usuario debe ser un UUID válido.');
    }

    if (nuevos.id_estudio && !act91AuditUuid.test(nuevos.id_estudio)) {
      throw new Error('El identificador del estudio debe ser un UUID válido.');
    }

    if (nuevos.desde && nuevos.hasta && nuevos.desde > nuevos.hasta) {
      throw new Error('La fecha Desde no puede ser posterior a Hasta.');
    }

    return nuevos;
  }

  async function act91AuditExportar() {
    const parametros = act91AuditParametros(false);
    const ruta = API + '/auditoria/exportar' +
      (parametros ? '?' + parametros : '');

    let respuesta;

    try {
      respuesta = await fetch(ruta, {
        method: 'GET',
        headers: { Authorization: 'Bearer ' + R2.token },
        cache: 'no-store'
      });
    } catch (_) {
      throw new Error('No se pudo conectar con la API de auditoría.');
    }

    if (!respuesta.ok) {
      let detalle = {};
      try { detalle = await respuesta.json(); } catch (_) {}

      throw new Error(
        detalle.error?.mensaje ||
        'La exportación CSV fue rechazada (HTTP ' + respuesta.status + ').'
      );
    }

    const tipo = respuesta.headers.get('content-type') || '';
    if (!tipo.toLowerCase().includes('text/csv')) {
      throw new Error('El servidor no devolvió un archivo CSV válido.');
    }

    const archivo = await respuesta.blob();
    if (!archivo.size) throw new Error('El CSV recibido está vacío.');

    const enlace = URL.createObjectURL(archivo);

    try {
      const a = document.createElement('a');
      a.href = enlace;
      a.download = 'auditoria.csv';
      document.body.appendChild(a);
      a.click();
      a.remove();
    } finally {
      setTimeout(() => URL.revokeObjectURL(enlace), 30000);
    }

    toast('Descarga de auditoría CSV iniciada.', 'ok');
  }

  const act91AuditGoAnterior = go;

  go = function(id) {
    if (id === 'a1') {
      act91AuditDatos = [];
      act91AuditTotal = 0;
      act91AuditError = '';
      act91AuditDesplazamiento = 0;
      act91AuditFiltros = act91AuditFiltrosVacios();
      return act91AuditGoAnterior(id);
    }

    if (id !== 'e5') return act91AuditGoAnterior(id);

    if (!R2.token || !act91AuditRoles.includes(S.role) ||
        R2.usuario?.debe_cambiar_password) {
      toast('No tienes permiso para consultar el registro.', 'err');
      return;
    }

    return conEspera(act91AuditAbrir);
  };

  document.addEventListener('submit', e => {
    if (e.target?.id !== 'act91AuditForm') return;

    e.preventDefault();
    e.stopPropagation();
    e.stopImmediatePropagation();

    if (ocupado || !R2.token ||
        !act91AuditRoles.includes(S.role)) return;

    try {
      act91AuditFiltros = act91AuditLeerFiltros();
      act91AuditDesplazamiento = 0;
      conEspera(act91AuditAbrir);
    } catch (err) {
      toast(err.message, 'err');
    }
  }, true);

  const act91AuditAccionesUI = new Set([
    'act91AuditActualizar',
    'act91AuditLimpiar',
    'act91AuditAnterior',
    'act91AuditSiguiente',
    'act91AuditExportar'
  ]);

  document.addEventListener('click', e => {
    const boton = e.target.closest('[data-act]');
    if (!boton || !act91AuditAccionesUI.has(boton.dataset.act)) return;

    e.preventDefault();
    e.stopPropagation();
    e.stopImmediatePropagation();

    if (ocupado || !R2.token ||
        !act91AuditRoles.includes(S.role)) return;

    const accion = boton.dataset.act;

    if (accion === 'act91AuditLimpiar') {
      act91AuditFiltros = act91AuditFiltrosVacios();
      act91AuditDesplazamiento = 0;
      // Limpiar los seis controles antes de volver a solicitar el listado.
      for (const id of ['act91AuditAccion', 'act91AuditResultado',
        'act91AuditUsuario', 'act91AuditEstudio', 'act91AuditDesde', 'act91AuditHasta']) {
        const campo = document.getElementById(id);
        if (campo) campo.value = '';
      }
      conEspera(act91AuditAbrir);
      return;
    }

    if (accion === 'act91AuditAnterior') {
      if (!act91AuditDesplazamiento) return;
      act91AuditDesplazamiento = Math.max(
        0, act91AuditDesplazamiento - act91AuditLimite
      );
      conEspera(act91AuditAbrir);
      return;
    }

    if (accion === 'act91AuditSiguiente') {
      if (act91AuditDesplazamiento + act91AuditLimite >= act91AuditTotal) {
        return;
      }
      act91AuditDesplazamiento += act91AuditLimite;
      conEspera(act91AuditAbrir);
      return;
    }

    if (accion === 'act91AuditExportar') {
      conEspera(async () => {
        try {
          await act91AuditExportar();
        } catch (err) {
          toast(err.message || 'No se pudo descargar el CSV.', 'err');
        }
      });
      return;
    }

    conEspera(act91AuditAbrir);
  }, true);

  // Arranque: siempre desde el ingreso
  S.err = false; goProto('a1');
  // Actividad 80: búsqueda y paginación de estudios desde el servidor.
  // La API conserva una respuesta de lista para las peticiones sin "pagina".
  const act80Helper = window.PlaGesAct80Estudios;
  if (!act80Helper) throw new Error('Falta act80-estudios.js');

  const act80Estado = {
    q: '', estado: '', soloMios: false, orden: 'fecha',
    pagina: 1, limite: 20, total: 0, datos: [],
    modo: '', error: '', cargando: false, iniciado: false,
    resumenesConsentimiento: new Map(),
    cecPorEstudio: new Map(),
    secuencia: 0, espera: null
  };
  let act80SesionAnterior = R2.token;

  function act80Pintar() {
    if (document.getElementById('buscaEst')) {
      const activo = document.activeElement;
      const recuperarFoco = activo && activo.id === 'buscaEst';
      const inicio = recuperarFoco ? activo.selectionStart : null;
      goProto('c1');
      if (recuperarFoco) {
        const nuevo = document.getElementById('buscaEst');
        if (nuevo) {
          nuevo.focus();
          try {
            if (inicio !== null) nuevo.setSelectionRange(inicio, inicio);
          } catch (_) { /* Algunas entradas search no admiten selección. */ }
        }
      }
    }
  }

  async function act80Consultar() {
    const n = ++act80Estado.secuencia;
    const tokenConsultado = R2.token;
    act80Estado.resumenesConsentimiento.clear();
    act80Estado.cecPorEstudio.clear();
    act80Estado.cargando = true;
    act80Estado.error = '';
    try {
      const ruta = '/estudios?' + act80Helper.consulta(act80Estado);
      const respuesta = await api('GET', ruta);
      if (n !== act80Estado.secuencia) return;
      const resultado = act80Helper.normalizar(respuesta, act80Estado);
      act80Estado.datos = resultado.datos;
      act80Estado.total = resultado.total;
      act80Estado.pagina = resultado.pagina;
      act80Estado.modo = resultado.modo;
      R2.estudios = resultado.datos;
      for (const e of resultado.datos) {
        const codigo = e.codigo_estudio || e.codigo;
        if (!codigo || !e.id_estudio) continue;
        const anterior = STUDIES.find(s => s.id === codigo);
        const info = {
          id: codigo, n: e.nombre, e: ESTADO[e.estado] || e.estado,
          cec: e.estado === 'activo' ? 'Estudio activo' : 'Pendiente de aprobación',
          cecOk: e.estado === 'activo', _uuid: e.id_estudio
        };
        if (anterior) Object.assign(anterior, info);
        else STUDIES.push({ ...info, p: '—' });
      }

      // U07: resumen autorizado para cada estudio visible, no solo para su página
      // de participantes. Las fallas individuales NO bloquean el listado.
      if (S.role === 'Investigador') {
        const resumenes = await Promise.all(resultado.datos.map(async e => {
          if (!e.id_estudio) return null;
          try {
            const resumen = await api('GET',
              '/estudios/' + encodeURIComponent(e.id_estudio) +
              '/participaciones/resumen-consentimientos');
            const campos = ['total', 'otorgado', 'pendiente_reconsentir',
              'negado', 'revocado', 'sin_registro'];
            if (!resumen || !campos.every(campo =>
              Number.isInteger(resumen[campo]) && resumen[campo] >= 0)) return null;
            return [e.id_estudio, resumen];
          } catch (_) {
            return null; // Sin autorización o sin resumen: nunca simular un 0.
          }
        }));
        if (n !== act80Estado.secuencia || tokenConsultado !== R2.token) return;
        for (const entrada of resumenes) {
          if (entrada) act80Estado.resumenesConsentimiento.set(entrada[0], entrada[1]);
        }
      }

      // Estado CEC real: nunca inferirlo de si el estudio está activo.
      if (['Investigador', 'Director'].includes(S.role)) {
        const aprobaciones = await Promise.all(resultado.datos.map(async e => {
          if (!e.id_estudio) return null;
          try {
            const protocolos = lista(await api('GET',
              '/estudios/' + encodeURIComponent(e.id_estudio) + '/protocolos'));
            // QA-15: se muestra la aprobación vigente si hay una; si no, la última registrada
            // (la API ordena por fecha_registro DESC). Así una aprobación antigua no tapa a la vigente.
            const hoy = new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Santiago' });
            const vigente = protocolos.find(p => act91CecEstado(p, hoy) === 'Vigente');
            return [e.id_estudio, vigente || protocolos[0] || null];
          } catch (_) {
            return null; // Permiso o red: mostrar «No disponible», no «Pendiente».
          }
        }));
        if (n !== act80Estado.secuencia || tokenConsultado !== R2.token) return;
        for (const entrada of aprobaciones) {
          if (entrada) act80Estado.cecPorEstudio.set(entrada[0], entrada[1]);
        }
      }
    } catch (error) {
      if (n !== act80Estado.secuencia) return;
      act80Estado.error = error.mensaje || error.message || 'No se pudieron consultar los estudios.';
      act80Estado.datos = [];
      act80Estado.total = 0;
    } finally {
      if (n === act80Estado.secuencia) {
        act80Estado.cargando = false;
        act80Pintar();
      }
    }
  }

  function act80ReiniciarBusqueda() {
    act80Estado.pagina = 1;
    ++act80Estado.secuencia; // invalida respuestas anteriores
    clearTimeout(act80Estado.espera);
    act80Estado.espera = setTimeout(act80Consultar, 300);
  }

  function act80Esc(s) { return h(String(s == null ? '' : s)); }

  // QA-15: estado de una aprobación según sus fechas, no solo «aprobado».
  function act91CecEstado(p, hoy) {
    if (!p || p.estado_cec !== 'aprobado') return p && p.estado_cec ? p.estado_cec : 'Sin estado';
    const aprobacion = String(p.fecha_aprobacion_cec || '').slice(0, 10);
    const vencimiento = String(p.fecha_vencimiento_cec || '').slice(0, 10);
    if (aprobacion && aprobacion > hoy) return 'Aún no vigente';
    if (vencimiento && vencimiento < hoy) return 'Vencida';
    return 'Vigente';
  }

  function act80Tabla() {
    const filas = act80Estado.datos.map(e => {
      const codigo = e.codigo_estudio || e.codigo;
      const previo = STUDIES.find(s => s.id === codigo) || {};
      const nombre = e.nombre || previo.n || '—';
      const estado = ESTADO[e.estado] || e.estado || '—';
      const participantes = previo.p == null ? '—' : previo.p;
      const cecConsultado = act80Estado.cecPorEstudio.has(e.id_estudio);
      const protocolo = act80Estado.cecPorEstudio.get(e.id_estudio);
      const estadoCEC = cecConsultado
        ? !protocolo ? 'Sin aprobación registrada' : (() => {
            const vencimiento = String(protocolo.fecha_vencimiento_cec || '').slice(0, 10);
            const hoy = new Intl.DateTimeFormat('en-CA', {
              timeZone: 'America/Santiago', year: 'numeric', month: '2-digit', day: '2-digit'
            }).format(new Date());
            const vigencia = act91CecEstado(protocolo, hoy);
            const estado = vigencia === 'Vencida' ? 'Aprobación vencida'
              : vigencia === 'Aún no vigente' ? 'Aprobación aún no vigente'
              : (protocolo.estado_cec || 'Sin estado');
            return estado.charAt(0).toUpperCase() + estado.slice(1) +
              (vencimiento ? ' · vence ' + vencimiento : '');
          })()
        : 'No disponible';

      const esInvestigador = S.role === 'Investigador';
      const resumen = esInvestigador
        ? act80Estado.resumenesConsentimiento.get(e.id_estudio) : null;
      const descripcionResumen = resumen
        ? 'Otorgados ' + resumen.otorgado + ' de ' + resumen.total +
          ' · Pendientes: ' + resumen.pendiente_reconsentir +
          ' · Negados: ' + resumen.negado +
          ' · Revocados: ' + resumen.revocado +
          ' · Sin registro: ' + resumen.sin_registro
        : 'El resumen de consentimientos no está disponible.';
      const indicadorConsentimientos = resumen
        ? '<span title="' + act80Esc(descripcionResumen) + '" aria-label="' +
          act80Esc(descripcionResumen) + '">' +
          act80Esc(resumen.otorgado + '/' + resumen.total + ' otorgados') +
          '</span>'
        : '<span title="' + act80Esc(descripcionResumen) + '">No disponible</span>';
      const esActivo = e.estado === 'activo';
      const esCerrado = e.estado === 'cerrado';
      const puedeEditar = S.role === 'Investigador' && !esCerrado;
      const puedeCerrar = S.role === 'Director' && esActivo;
      return `<tr><td><code>${act80Esc(codigo)}</code></td>` +
        `<td>${act80Esc(nombre)}</td>` +
        `<td><span class="pill ${esActivo ? 'ok' : esCerrado ? 'err' : 'n'}">${act80Esc(estado)}</span></td>` +
        `<td>${act80Esc(estadoCEC)}</td>` +
        `<td>${act80Esc(participantes)}</td>${esInvestigador ? `<td>${indicadorConsentimientos}</td>` : ''}<td>` +
        (puedeEditar ? `<button class="lnk" data-act="stuEdit" data-id="${act80Esc(codigo)}">Editar</button> · ` : '') +
        `<button class="lnk" data-act="stuVer" data-id="${act80Esc(codigo)}">Ver participantes</button>` +
        (puedeCerrar ? ` · <button class="lnk" data-act="closeSel" data-id="${act80Esc(codigo)}">Cerrar</button>` : '') +
        '</td></tr>';
    }).join('');

    const textoVacio = act80Estado.cargando ? 'Consultando estudios…' :
      act80Estado.error ? 'No se pudieron cargar los resultados.' :
      'No se encontraron estudios con estos filtros.';
    return `<div class="tw"><table><thead><tr><th>Código</th><th>Estudio</th><th>Estado</th>` +
      `<th>Comité de Ética</th><th>Participantes</th>${S.role === 'Investigador' ? '<th>Consentimientos</th>' : ''}<th>Acciones</th></tr></thead>` +
      `<tbody>${filas || `<tr><td colspan="${S.role === 'Investigador' ? 7 : 6}">${textoVacio}</td></tr>`}</tbody></table></div>`;
  }

  const act80C1Anterior = R.c1;
  R.c1 = () => {
    if (act80SesionAnterior !== R2.token) {
      act80SesionAnterior = R2.token;
      clearTimeout(act80Estado.espera);
      ++act80Estado.secuencia;
      act80Estado.resumenesConsentimiento.clear();
      act80Estado.cecPorEstudio.clear();
      Object.assign(act80Estado, { q: '', estado: '', soloMios: false, pagina: 1, total: 0, datos: [], modo: '', error: '', cargando: false, iniciado: false });
    }
    const html = act80C1Anterior();
    const inputOriginal = /<div class="fld"><input id="buscaEst"[^>]*><\/div>/;
    const tablaOriginal = /<div class="tw"><table>[\s\S]*?<\/table><\/div>/;
    if (!inputOriginal.test(html) || !tablaOriginal.test(html)) {
      return html; // No interrumpir otras pantallas ante cambios del prototipo.
    }
    const opciones = [['', 'Todos los estados'], ['activo', 'Activo'],
      ['borrador', 'Borrador'], ['cerrado', 'Cerrado']];
    const filtros = `<div class="grid2" style="margin:12px 0">` +
      `<div class="fld"><label for="buscaEst">Buscar por código o nombre</label>` +
      `<input id="buscaEst" type="search" value="${act80Esc(act80Estado.q)}" placeholder="Buscar estudios" autocomplete="off"></div>` +
      `<div class="fld"><label for="act80Estado">Estado</label><select id="act80Estado">` +
      opciones.map(([v, t]) => `<option value="${v}" ${act80Estado.estado === v ? 'selected' : ''}>${t}</option>`).join('') +
      '</select></div></div>' +
      `<div class="acts" style="flex-wrap:wrap;gap:12px">` +
      `<label><input id="act80SoloMios" type="checkbox" ${act80Estado.soloMios ? 'checked' : ''}> Solo mis estudios</label>` +
      `<button type="button" class="btn s" data-act="act80Limpiar">Borrar búsqueda</button></div>`;
    const inicio = act80Estado.datos.length ? (act80Estado.pagina - 1) * act80Estado.limite + 1 : 0;
    const fin = act80Estado.datos.length ? Math.min(act80Estado.pagina * act80Estado.limite, act80Estado.total) : 0;
    const rango = act80Estado.total
      ? `Mostrando ${inicio}–${fin} de ${act80Estado.total}`
      : 'Mostrando 0 de 0';
    const maxPaginas = Math.max(1, Math.ceil(act80Estado.total / act80Estado.limite));
    const pie = `<div class="acts" style="justify-content:space-between;flex-wrap:wrap;gap:8px;margin-top:12px">` +
      `<span aria-live="polite">${rango}${act80Estado.cargando ? ' · Cargando…' : ''}</span>` +
      `<div><button type="button" class="btn s" data-act="act80Anterior" ${act80Estado.pagina <= 1 ? 'disabled' : ''}>Anterior</button> ` +
      `<button type="button" class="btn s" data-act="act80Siguiente" ${act80Estado.pagina >= maxPaginas ? 'disabled' : ''}>Siguiente</button></div></div>` +
      (act80Estado.modo === 'compatibilidad' ?
        '<p class="hint">Modo temporal: el backend todavía devuelve una lista sin paginar. Los filtros se aplican localmente hasta que se integre la API de búsqueda.</p>' : '') +
      (act80Estado.error ? `<div class="msg err" role="alert">${act80Esc(act80Estado.error)}</div>` : '');
    if (!act80Estado.iniciado) {
      act80Estado.iniciado = true;
      Promise.resolve().then(act80Consultar);
    }
    return html.replace(inputOriginal, filtros).replace(tablaOriginal, act80Tabla() + pie);
  };

  // Interceptar antes del buscador local antiguo para evitar filtrados duplicados.
  document.addEventListener('input', e => {
    if (e.target && e.target.id === 'buscaEst') {
      e.stopImmediatePropagation();
      act80Estado.q = e.target.value;
      act80ReiniciarBusqueda();
    }
  }, true);
  document.addEventListener('change', e => {
    if (!e.target) return;
    if (e.target.id === 'act80Estado') {
      act80Estado.estado = e.target.value;
      act80ReiniciarBusqueda();
    } else if (e.target.id === 'act80SoloMios') {
      act80Estado.soloMios = e.target.checked;
      act80ReiniciarBusqueda();
    }
  }, true);
  document.addEventListener('click', e => {
    const boton = e.target.closest('[data-act]');
    if (!boton) return;
    const accion = boton.dataset.act;
    if (!['act80Anterior', 'act80Siguiente', 'act80Limpiar'].includes(accion)) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (accion === 'act80Limpiar') {
      act80Estado.q = '';
      act80Estado.estado = '';
      act80Estado.soloMios = false;
      act80ReiniciarBusqueda();
    } else {
      const paginas = Math.max(1, Math.ceil(act80Estado.total / act80Estado.limite));
      act80Estado.pagina = Math.max(1, Math.min(paginas,
        act80Estado.pagina + (accion === 'act80Siguiente' ? 1 : -1)));
      clearTimeout(act80Estado.espera);
      act80Consultar();
    }
  }, true);

  document.addEventListener('click', async (e) => {
    const boton = e.target.closest('[data-act="act80ExpCopiarId"]');
    if (!boton) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    try {
      await navigator.clipboard.writeText(boton.dataset.id);
      toast('Identificador copiado. Compártelo solo con personas autorizadas.', 'ok');
    } catch (_) {
      toast('No se pudo copiar. Usa un navegador que permita el portapapeles.', 'err');
    }
  }, true);

  // ---------- Act80 jueves: busqueda y paginacion de participantes (C3) ----------
  const act80Jueves = window.PlaGesAct80Jueves;
  if (!act80Jueves) throw new Error('Falta Act80 jueves en flujo-real.js.');
  const act80Part = {
    estudio: null, token: null, q: '', estado: '', pagina: 1, limite: 20,
    total: 0, datos: [], modo: '', error: '', cargando: false,
    secuencia: 0, espera: null
  };

  // U07: estado efímero del resumen de consentimientos por estudio.
  let act91LunesResumen = null;
  let act91LunesResumenEstudio = null;

  function act80PartReiniciarEstudio() {
    act91LunesResumen = null;
    act91LunesResumenEstudio = null;
    clearTimeout(act80Part.espera);
    ++act80Part.secuencia;
    Object.assign(act80Part, {
      estudio: S.ceId, token: R2.token, q: '', estado: '', pagina: 1,
      total: 0, datos: [], modo: '', error: '', cargando: false
    });
  }

  function act80PartPintar() {
    if (cur !== 'c3' || S.tab === 's' ||
        !document.getElementById('act80PartBuscar')) return;
    const actual = document.activeElement;
    const foco = actual?.id === 'act80PartBuscar';
    const pos = foco ? actual.selectionStart : null;
    goProto('c3');
    if (foco) {
      const nuevo = document.getElementById('act80PartBuscar');
      nuevo?.focus();
      if (pos !== null) {
        try { nuevo?.setSelectionRange(pos, pos); } catch (_) { /* search */ }
      }
    }
  }

  async function act80PartConsultar() {
    const n = ++act80Part.secuencia;
    const estudioSolicitado = S.ceId;
    const tokenSolicitado = R2.token;
    const uuid = uuidDe(estudioSolicitado);
    if (!uuid) {
      act80Part.error = 'No se pudo identificar el estudio seleccionado.';
      act80Part.datos = [];
      act80Part.total = 0;
      PARTS.length = 0;
      act80PartPintar();
      return;
    }
    act80Part.cargando = true;
    act80Part.error = '';
    try {
      const url = '/estudios/' + encodeURIComponent(uuid) + '/participaciones?' +
        act80Jueves.consultaParticipantes(act80Part);
      const resultado = act80Jueves.normalizarParticipantes(
        await api('GET', url), act80Part);
      if (n !== act80Part.secuencia || estudioSolicitado !== S.ceId ||
          tokenSolicitado !== R2.token) return;
      Object.assign(act80Part, {
        datos: resultado.datos, total: resultado.total,
        pagina: resultado.pagina, limite: resultado.limite, modo: resultado.modo
      });
      PARTS.length = 0;
      for (const p of resultado.datos) {
        if (!p.codigo_seudonimo) continue;
        if (p.id_participacion) {
          R2.participaciones.set(p.codigo_seudonimo, p.id_participacion);
          R2.estudioParticipacion.set(p.codigo_seudonimo, estudioSolicitado);
        }
        PARTS.push([p.codigo_seudonimo, p.estado === 'activo' ? 'Activo' : 'Retirado',
          p.estado === 'activo' ? 'ok' : 'err', FECHA(p.fecha_inicio),
          p.es_menor_al_enrolar ? 'Sí' : 'No']);
      }
      // U07: agregación sobre todas las participaciones del estudio, no solo
      // sobre la página de resultados. No consulta nombres ni identidades.
      if (['Investigador', 'Asistente', 'Director'].includes(S.role)) {
        try {
          const resumen = await api('GET', '/estudios/' + encodeURIComponent(uuid) +
            '/participaciones/resumen-consentimientos');
          if (n === act80Part.secuencia && estudioSolicitado === S.ceId &&
              tokenSolicitado === R2.token) {
            act91LunesResumen = resumen;
            act91LunesResumenEstudio = estudioSolicitado;
          }
        } catch (_) {
          // Un error de resumen no debe bloquear la consulta de participantes.
          act91LunesResumen = null;
          act91LunesResumenEstudio = estudioSolicitado;
        }
      } else {
        act91LunesResumen = null;
        act91LunesResumenEstudio = null;
      }
    } catch (err) {
      if (n !== act80Part.secuencia || estudioSolicitado !== S.ceId ||
          tokenSolicitado !== R2.token) return;
      act80Part.error = err.mensaje || err.message || 'No fue posible consultar participantes.';
      act80Part.datos = [];
      act80Part.total = 0;
      PARTS.length = 0;
    } finally {
      if (n === act80Part.secuencia) {
        act80Part.cargando = false;
        act80PartPintar();
      }
    }
  }

  function act80PartReiniciarBusqueda() {
    act80Part.pagina = 1;
    ++act80Part.secuencia;
    clearTimeout(act80Part.espera);
    act80Part.espera = setTimeout(act80PartConsultar, 300);
  }

  const act80C3Original = R.c3;
  R.c3 = () => {
    const html = act80C3Original();
    if (S.tab === 's') return html;
    const tablaRe = /<div class="tw"><table><tr><th>Código<\/th><th>Estado<\/th>[\s\S]*?<\/table><\/div>/;
    if (!tablaRe.test(html)) return html; // p.ej. bloqueo por etica.
    const opciones = [['', 'Todos los estados'], ['activo', 'Activo'], ['retirado', 'Retirado']];
    const filtros = `<div id="act80-part-filtros" class="grid2">` +
      `<div class="fld"><label for="act80PartBuscar">Buscar por código P-</label>` +
      `<input type="search" id="act80PartBuscar" value="${h(act80Part.q)}" placeholder="P-…" autocomplete="off"></div>` +
      `<div class="fld"><label for="act80PartEstado">Estado</label>` +
      `<select id="act80PartEstado">${opciones.map(([v,t]) =>
        `<option value="${v}" ${act80Part.estado === v ? 'selected' : ''}>${t}</option>`).join('')}</select></div>` +
      `</div><div class="acts"><button type="button" class="btn s" data-act="act80PartLimpiar">Limpiar filtros</button></div>`;
    const inicio = act80Part.datos.length ? (act80Part.pagina - 1) * act80Part.limite + 1 : 0;
    const fin = act80Part.datos.length ?
      Math.min(act80Part.pagina * act80Part.limite, act80Part.total) : 0;
    const maxPagina = Math.max(1, Math.ceil(act80Part.total / act80Part.limite));
    const pie = `<div class="acts" style="justify-content:space-between;flex-wrap:wrap;gap:8px;margin-top:12px">` +
      `<span aria-live="polite">${act80Part.total ? `Mostrando ${inicio}–${fin} de ${act80Part.total}` : 'Mostrando 0 de 0'}${act80Part.cargando ? ' · Cargando…' : ''}</span>` +
      `<div><button type="button" class="btn s" data-act="act80PartAnterior" ${act80Part.pagina <= 1 ? 'disabled' : ''}>Anterior</button> ` +
      `<button type="button" class="btn s" data-act="act80PartSiguiente" ${act80Part.pagina >= maxPagina ? 'disabled' : ''}>Siguiente</button></div></div>` +
      (act80Part.modo === 'compatibilidad' ?
        '<p class="hint">Modo temporal: los participantes se filtran localmente hasta integrar la paginación del backend.</p>' : '') +
      (act80Part.error ? `<div class="msg err" role="alert">${h(act80Part.error)}</div>` : '');
    const columnas = ['Investigador', 'Asistente', 'Director'].includes(S.role) ? 5 : 4;
    return html.replace(tablaRe, tabla => {
      const vacio = !act80Part.datos.length ?
        `<tr><td colspan="${columnas}">${act80Part.error ? 'No se pudo cargar la lista.' :
        'No hay participantes que coincidan con estos filtros.'}</td></tr>` : '';
      return filtros + tabla.replace('</table>', vacio + '</table>') + pie;
    });
  };

  const act80GoJuevesAnterior = go;
  go = function (id) {
    if (id === 'a1' && !R2.token) act80PartReiniciarEstudio();
    if (id !== 'c3' || !R2.token || R2.usuario?.debe_cambiar_password ||
        S.tab === 's') return act80GoJuevesAnterior(id);
    if (act80Part.estudio !== S.ceId || act80Part.token !== R2.token) {
      act80PartReiniciarEstudio();
    }
    return conEspera(async () => {
      await act80PartConsultar();
      goProto('c3');
    });
  };

  document.addEventListener('input', e => {
    if (e.target?.id !== 'act80PartBuscar') return;
    act80Part.q = e.target.value;
    act80PartReiniciarBusqueda();
  }, true);
  document.addEventListener('change', e => {
    if (e.target?.id !== 'act80PartEstado') return;
    act80Part.estado = e.target.value;
    act80PartReiniciarBusqueda();
  }, true);
  document.addEventListener('click', e => {
    const boton = e.target.closest('[data-act]');
    const accion = boton?.dataset.act;
    if (!['act80PartLimpiar','act80PartAnterior','act80PartSiguiente'].includes(accion)) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (accion === 'act80PartLimpiar') {
      act80Part.q = '';
      act80Part.estado = '';
      act80PartReiniciarBusqueda();
      // Reflejar limpieza inmediatamente en los controles sin borrar resultados antes de consultar.
      const input = document.getElementById('act80PartBuscar');
      const select = document.getElementById('act80PartEstado');
      if (input) input.value = '';
      if (select) select.value = '';
    } else {
      const ultima = Math.max(1, Math.ceil(act80Part.total / act80Part.limite));
      act80Part.pagina = Math.max(1, Math.min(ultima,
        act80Part.pagina + (accion === 'act80PartSiguiente' ? 1 : -1)));
      clearTimeout(act80Part.espera);
      act80PartConsultar();
    }
  }, true);


  // ---------- ACT91_CEC_REAL: aprobación ética con API ----------
  let act91CecCodigo = '';
  let act91CecAprobaciones = [];
  const ACT91_CEC_MAX = 10 * 1024 * 1024;

  async function act91CecCargar() {
    const uuid = uuidDe(act91CecCodigo);
    if (!uuid) throw new Error('No se encontró el estudio seleccionado.');

    const respuesta = await api(
      'GET', '/estudios/' + encodeURIComponent(uuid) + '/protocolos'
    );
    act91CecAprobaciones = lista(respuesta);
    S.ceId = act91CecCodigo;
    goProto('act91cec');
  }

  async function act91CecAbrir(codigo) {
    if (!R2.token || !['Investigador', 'Director'].includes(S.role)) {
      throw new Error('Solo el Investigador responsable o el Director pueden registrar aprobaciones.');
    }
    if (!uuidDe(codigo)) {
      throw new Error('Selecciona un estudio válido.');
    }
    act91CecCodigo = codigo;
    await act91CecCargar();
  }

  const act91CecVistaEstudios = R.c1;
  R.c1 = () => {
    const vista = act91CecVistaEstudios();
    // El Director no tiene «Editar», pero también registra la aprobación del CEC y activa el estudio.
    if (S.role === 'Director') {
      return vista.replace(
        /(<button class="lnk" data-act="stuVer" data-id="([^"]+)">Ver participantes<\/button>)/g,
        '<button type="button" class="lnk" data-act="act91CecAbrir" data-id="$2">Aprobación CEC</button> · $1'
      );
    }
    return vista.replace(
      /(<button class="lnk" data-act="stuEdit" data-id="([^"]+)">Editar<\/button>)/g,
      '$1 · <button type="button" class="lnk" data-act="act91CecAbrir" data-id="$2">Aprobación CEC</button>'
    );
  };

  const act91CecVistaEdicion = R.c2;
  R.c2 = () => act91CecVistaEdicion().replace(
    'El Director registra la resolución del CEC en el paso siguiente.',
    'El Investigador autorizado registra la aprobación del CEC con su evidencia en el paso siguiente.'
  );

  R.act91cec = () => {
    const estudio = STUDIES.find(s => s.id === act91CecCodigo);
    if (!estudio) return shell('c1',
      '<div class="card"><h2>Estudio no disponible</h2></div>');

    const filas = act91CecAprobaciones.map(p => `
      <tr>
        <td>${h(p.version)}</td>
        <td>${h(p.codigo_aprobacion_cec || '—')}</td>
        <td>${h(String(p.fecha_aprobacion_cec || '').slice(0, 10))}</td>
        <td>${h(String(p.fecha_vencimiento_cec || '').slice(0, 10))}</td>
        <td>${h(act91CecEstado(p, new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Santiago' })))}</td>
      </tr>
    `).join('');

    const activo = estudio.e === 'Activo';
    const hoy = new Date();
    const fechaHoy = [
      hoy.getFullYear(),
      String(hoy.getMonth() + 1).padStart(2, '0'),
      String(hoy.getDate()).padStart(2, '0')
    ].join('-');
    const puedeActivar = !activo && estudio.e !== 'Cerrado' &&
      act91CecAprobaciones.some(p => {
        const aprobacion = String(p.fecha_aprobacion_cec || '').slice(0, 10);
        const vencimiento = String(p.fecha_vencimiento_cec || '').slice(0, 10);
        return p.estado_cec === 'aprobado' && aprobacion && vencimiento &&
          aprobacion <= fechaHoy && vencimiento >= fechaHoy;
      });

    return shell('c1', `<div class="card wide">
      <h2 class="t">Aprobación del Comité de Ética</h2>
      <p class="sub">${h(estudio.id)} · ${h(estudio.n)}</p>

      <div class="msg info">
        Estado actual: <b>${h(estudio.e)}</b>.
        El estudio solo puede activarse con una aprobación del CEC vigente.
      </div>

      <h3>Aprobaciones registradas</h3>
      ${act91CecAprobaciones.length ? `
        <div class="tw"><table>
          <thead><tr>
            <th>Versión</th><th>Código CEC</th>
            <th>Aprobación</th><th>Vencimiento</th><th>Estado</th>
          </tr></thead>
          <tbody>${filas}</tbody>
        </table></div>
      ` : '<div class="msg warn">Este estudio todavía no tiene aprobaciones del CEC registradas.</div>'}

      ${activo ? '<div class="msg ok">El estudio ya está activo.</div>' : ''}

      ${puedeActivar ? `
        <div class="acts">
          <button type="button" class="btn p" data-act="act91CecActivar">
            Activar estudio
          </button>
        </div>
      ` : ''}

      ${!activo && estudio.e !== 'Cerrado' ? `
        <h3 style="margin-top:22px">Registrar aprobación del CEC</h3>
        <form id="act91-cec-form">
          <div class="grid2">
            <div class="fld">
              <label for="act91-cec-version">Versión del protocolo *</label>
              <input id="act91-cec-version" name="version"
                maxlength="20" required placeholder="1.0">
            </div>
            <div class="fld">
              <label for="act91-cec-codigo">Código de aprobación CEC *</label>
              <input id="act91-cec-codigo" name="codigo_aprobacion_cec"
                maxlength="50" required>
            </div>
            <div class="fld">
              <label for="act91-cec-fecha">Fecha de aprobación *</label>
              <input id="act91-cec-fecha" name="fecha_aprobacion_cec"
                type="date" required>
            </div>
            <div class="fld">
              <label for="act91-cec-vencimiento">Fecha de vencimiento *</label>
              <input id="act91-cec-vencimiento" name="fecha_vencimiento_cec"
                type="date" required>
            </div>
          </div>
          <div class="fld">
            <label for="act91-cec-evidencia">Evidencia de aprobación *</label>
            <input id="act91-cec-evidencia" name="evidencia"
              type="file" accept=".pdf,.jpg,.jpeg,.png" required>
            <div class="hint">PDF, JPEG o PNG válido. Máximo 10 MB.</div>
          </div>
          <div class="acts">
            <button class="btn p" type="submit">
              Registrar aprobación
            </button>
          </div>
        </form>
      ` : ''}

      <div class="acts">
        ${btn('Volver a mis estudios', 'c1', 's')}
      </div>
    </div>`);
  };

  document.addEventListener('click', e => {
    const boton = e.target.closest('[data-act]');
    const accion = boton?.dataset.act;
    if (!['act91CecAbrir', 'act91CecActivar'].includes(accion)) return;

    e.preventDefault();
    e.stopImmediatePropagation();

    if (ocupado) return;
    conEspera(async () => {
      try {
        if (accion === 'act91CecAbrir') {
          await act91CecAbrir(boton.dataset.id);
          return;
        }

        const uuid = uuidDe(act91CecCodigo);
        if (!uuid) throw new Error('Estudio no encontrado.');

        if (!confirm('¿Confirmas que deseas activar este estudio?')) return;

        await api('POST', '/estudios/' + encodeURIComponent(uuid) + '/activar');
        await cargarEstudios();
        await act80Consultar(); // Refresca la lista paginada, sin recargar el navegador.
        await act91CecCargar();
        toast('Estudio activado correctamente.', 'ok');
      } catch (err) {
        toast(err.mensaje || err.message || 'No se pudo completar la operación.', 'err');
      }
    });
  }, true);

  // Cerrar estudio (Director): antes solo cambiaba la lista en pantalla; ahora lo guarda la API.
  document.addEventListener('click', e => {
    const boton = e.target.closest('[data-act="closeOk"]');
    if (!boton) return;

    e.preventDefault();
    e.stopImmediatePropagation();

    if (ocupado) return;
    const motivo = (document.getElementById('cm')?.value || '').trim();
    let cerrado = false;
    conEspera(async () => {
      try {
        if (motivo.length < 10) throw new Error('Escribe el motivo del cierre (al menos 10 caracteres).');
        const uuid = uuidDe(S.closeId);
        if (!uuid) throw new Error('Estudio no encontrado.');
        if (!confirm('¿Confirmas que deseas cerrar el estudio ' + S.closeId + '? No se podrá volver a abrir.')) return;

        await api('POST', '/estudios/' + encodeURIComponent(uuid) + '/cerrar', { motivo });
        await cargarEstudios();
        await act80Consultar(); // Refresca la lista paginada, como en Activar.
        cerrado = true;
      } catch (err) {
        toast(err.mensaje || err.message || 'No se pudo cerrar el estudio.', 'err');
      }
    }).then(() => {
      // go('c1') también usa conEspera: se llama cuando la espera anterior ya terminó.
      if (!cerrado) return;
      go('c1');
      toast('Estudio cerrado correctamente.', 'ok');
    });
  }, true);

  document.addEventListener('submit', e => {
    if (e.target?.id !== 'act91-cec-form') return;

    e.preventDefault();
    e.stopImmediatePropagation();

    if (ocupado) return;

    const formulario = e.target;
    const datos = new FormData(formulario);
    const archivo = datos.get('evidencia');
    const aprobacion = String(datos.get('fecha_aprobacion_cec') || '');
    const vencimiento = String(datos.get('fecha_vencimiento_cec') || '');

    if (!(archivo instanceof File) || !archivo.size ||
        archivo.size > ACT91_CEC_MAX ||
        !/\.(pdf|jpe?g|png)$/i.test(archivo.name)) {
      toast('Adjunta un PDF, JPEG o PNG válido de hasta 10 MB.', 'err');
      return;
    }

    // QA-01: la aprobación no puede tener fecha futura (el backend también lo rechaza).
    const hoyLocal = new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Santiago' });
    if (aprobacion > hoyLocal) {
      toast('La fecha de aprobación del CEC no puede ser posterior a hoy.', 'err');
      return;
    }

    if (vencimiento <= aprobacion) {
      toast('El vencimiento debe ser posterior a la aprobación.', 'err');
      return;
    }

    conEspera(async () => {
      try {
        const uuid = uuidDe(act91CecCodigo);
        if (!uuid) throw new Error('No se encontró el estudio.');

        await apiArchivo(
          '/estudios/' + encodeURIComponent(uuid) + '/protocolos',
          datos
        );

        await act91CecCargar();
        toast('Aprobación del CEC registrada correctamente.', 'ok');
      } catch (err) {
        toast(err.mensaje || err.message || 'No se pudo registrar la aprobación.', 'err');
      }
    });
  }, true);

  const act91CecGoAnterior = go;
  go = function(id) {
    if (id === 'c2e' && R2.token && S.role === 'Investigador') {
      return conEspera(async () => {
        try {
          await act91CecAbrir(S.ceId);
        } catch (err) {
          toast(err.mensaje || err.message || 'No se pudo abrir la aprobación del CEC.', 'err');
        }
      });
    }
    return act91CecGoAnterior(id);
  };

  // ---------- ACT91_PEDIDOS_REAL: listado desde el backend ----------
  let act91ExpEstudio = '';
  let act91ExpItems = [];
  let act91ExpError = '';

  const act91ExpPrioridad = x => x.estado === 'solicitada' ? 0 : 1;

  function act91ExpOrdenar(datos) {
    return [...datos].sort((a, b) =>
      act91ExpPrioridad(a) - act91ExpPrioridad(b) ||
      new Date(b.fecha_solicitud || 0) - new Date(a.fecha_solicitud || 0)
    );
  }

  async function act91ExpCargar(codigo) {
    const uuid = uuidDe(codigo);
    if (!uuid) throw new Error('Selecciona un estudio válido.');

    act91ExpEstudio = codigo;
    act91ExpError = '';
    act91ExpItems = [];

    const respuesta = await api('GET',
      '/estudios/' + encodeURIComponent(uuid) + '/exportaciones');

    const datos = Array.isArray(respuesta) ? respuesta :
      Array.isArray(respuesta?.datos) ? respuesta.datos : null;

    if (!datos) {
      throw new Error('El servidor no devolvió una lista válida de pedidos.');
    }

    act91ExpItems = act91ExpOrdenar(datos.map(act73ExpGuardar));
    goProto('d6');
  }

  const act91ExpD3Anterior = R.d3;
  R.d3 = () => act91ExpD3Anterior()
    .replace('Solicitar exportación de datos', 'Pedir datos nuevos')
    .replace('Mis solicitudes', 'Ver pedidos')
    .replace('Solicitar exportación</button>', 'Pedir datos</button>');

  const act91ExpD4Anterior = R.d4;
  R.d4 = () => act91ExpD4Anterior()
    .replace('Solicitud registrada en la API', 'Pedido registrado')
    .replace(
      /<div class="hint">Conserva el identificador[\s\S]*?<\/div>/,
      '<div class="hint">El Investigador responsable puede revisar este pedido en la pantalla «Pedidos de datos».</div>'
    );

  const act91ExpD7Anterior = R.d7;
  R.d7 = () => act91ExpD7Anterior()
    .replace('Revisar solicitud ·', 'Ver pedido ·');

  R.d6 = () => {
    const opciones = STUDIES.map(s =>
      `<option value="${h(s.id)}"
        ${s.id === act91ExpEstudio ? 'selected' : ''}>
        ${h(s.id)} · ${h(s.n)}
      </option>`
    ).join('');

    const filas = act91ExpItems.map(x => `
      <tr>
        <td><code>${h(act80ExpReferencia(x))}</code></td>
        <td>${h(act73ExpNombreProp[x.proposito] || x.proposito)}</td>
        <td>${h(act73ExpFecha(x.fecha_solicitud))}</td>
        <td>${h(act73ExpTextoEstado(x.estado))}</td>
        <td>
          <button type="button" class="lnk"
            data-act="act73ExpVer"
            data-id="${h(x.id_exportacion)}">Ver pedido</button>
          ${x.estado === 'lista' ? `
            · <button type="button" class="lnk"
              data-act="act73ExpBajar"
              data-id="${h(x.id_exportacion)}">Descargar ZIP</button>
          ` : ''}
        </td>
      </tr>
    `).join('');

    return shell('d6', `<div class="card wide">
      <h2 class="t">Pedidos de datos</h2>
      <p class="sub">
        Consulta los pedidos de cada estudio.
        Los pendientes de aprobación aparecen primero.
      </p>

      <div class="fld">
        <label for="act91-exp-estudio">Seleccionar estudio</label>
        <select id="act91-exp-estudio">
          ${opciones || '<option value="">Sin estudios disponibles</option>'}
        </select>
      </div>

      ${act91ExpError ? `
        <div class="msg err" role="alert">
          ${h(act91ExpError)}
        </div>
      ` : ''}

      ${filas ? `
        <div class="tw"><table>
          <thead><tr>
            <th>Código</th>
            <th>Propósito</th>
            <th>Fecha</th>
            <th>Estado</th>
            <th>Acciones</th>
          </tr></thead>
          <tbody>${filas}</tbody>
        </table></div>
      ` : !act91ExpError ? `
        <div class="msg info">
          No hay pedidos de datos disponibles para este estudio.
        </div>
      ` : ''}

      <div class="acts">
        ${btn('Pedir datos nuevos', 'd3')}
        <button type="button" class="btn s"
          data-act="act91ExpActualizar">Actualizar pedidos</button>
      </div>
    </div>`);
  };

  const act91ExpGoAnterior = go;
  go = function(id) {
    if (id !== 'd6' || !R2.token ||
        R2.usuario?.debe_cambiar_password) {
      return act91ExpGoAnterior(id);
    }

    return conEspera(async () => {
      try {
        const codigo = act91ExpEstudio ||
          S.fstudy || S.ceId || STUDIES[0]?.id;

        await act91ExpCargar(codigo);
      } catch (err) {
        act91ExpError = err.mensaje || err.message ||
          'No se pudieron consultar los pedidos.';
        goProto('d6');
      }
    });
  };

  document.addEventListener('change', e => {
    if (e.target?.id !== 'act91-exp-estudio' || ocupado) return;

    conEspera(async () => {
      try {
        await act91ExpCargar(e.target.value);
      } catch (err) {
        act91ExpError = err.mensaje || err.message ||
          'No se pudieron consultar los pedidos.';
        goProto('d6');
      }
    });
  }, true);

  document.addEventListener('click', e => {
    const boton = e.target.closest('[data-act="act91ExpActualizar"]');
    if (!boton) return;

    e.preventDefault();
    e.stopImmediatePropagation();

    if (ocupado) return;
    go('d6');
  }, true);

  // H-05: Enter avanza como si se presionara el botón de la pantalla.
  // Orden: el botón junto al campo (ej. «Buscar»), el marcado con data-enter y el botón principal.
  // Dentro de un <form> no hace nada: ahí el navegador ya envía con Enter.
  function botonVisible(zona, selector) {
    return [...zona.querySelectorAll(selector)].find((b) => !b.disabled && b.offsetParent !== null) || null;
  }
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' || e.isComposing || e.shiftKey || e.ctrlKey || e.altKey || e.metaKey) return;
    let campo = e.target;
    // En las pantallas de elegir una opción (estudio, acepta o niega) o de leer el documento,
    // el foco suele quedar fuera de un campo: Enter igual sigue con el botón principal.
    if (campo === document.body) {
      const tarjeta = document.querySelector('.card');
      if (!tarjeta || !tarjeta.querySelector('.opt, .reader')) return;
      campo = tarjeta;
    }
    if (!(campo instanceof HTMLElement) || campo.closest('form')) return;
    // En una opción ya marcada, Enter sigue; en una sin marcar, Enter la marca (comportamiento normal).
    if (campo.matches('.opt') && campo.getAttribute('aria-pressed') !== 'true') return;
    if (campo.matches('button:not(.opt), a, textarea, [contenteditable]')) return;
        if (campo instanceof HTMLInputElement &&
        ['checkbox', 'radio', 'button', 'submit', 'reset', 'search'].includes(campo.type)) return;
    // En un campo de archivo vacío, Enter abre el explorador; si ya tiene archivo, sigue.
    if (campo instanceof HTMLInputElement && campo.type === 'file' && !campo.files.length) return;
    const zona = campo.closest('.card, .box');
    if (!zona) return;
    const vecino = [campo.closest('.fld'), campo.closest('.grid2')]
      .filter((z) => z && z !== zona && zona.contains(z))
      .map((z) => botonVisible(z, 'button.btn')).find(Boolean);
    const boton = vecino || botonVisible(zona, '[data-enter]') || botonVisible(zona, '.btn.p');
    if (!boton) return;
    e.preventDefault();
    boton.click();
  });

  // U04: acceso directo desde el estudio activo; el registro sigue el
  // mismo flujo B0-B5 y todas las validaciones de la API.
  const act91LunesParticipantesOriginal = R.c3;
  R.c3 = () => {
    const html = act91LunesParticipantesOriginal();
    const estudio = STUDIES.find(s => s.id === S.ceId);
    if (!R2.token || !['Investigador', 'Asistente', 'Director'].includes(S.role) ||
        !estudio || S.tab === 's') return html;
    const resumen = act91LunesResumenEstudio === S.ceId ? act91LunesResumen : null;
    const resumenHtml = resumen ?
      `<div class="msg info" role="status"><b>Resumen de consentimientos del estudio</b>
        <p>Total: <b>${h(resumen.total)}</b> · Otorgados: <b>${h(resumen.otorgado)}</b> ·
        Pendientes de reconsentimiento: <b>${h(resumen.pendiente_reconsentir)}</b> ·
        Negados: <b>${h(resumen.negado)}</b> · Revocados: <b>${h(resumen.revocado)}</b> ·
        Sin registro: <b>${h(resumen.sin_registro)}</b>.</p>
        <p class="hint">Incluye todas las participaciones de este estudio, no solo esta página.
          Resume el consentimiento, no el asentimiento de menores.</p>
      </div>` :
      '<div class="hint">No se pudo consultar el resumen de consentimientos de este estudio.</div>';
    const puedeRegistrar = estudio.e === 'Activo' && estudio.cecOk === true;
    const boton = puedeRegistrar ?
      '<div class="acts" style="justify-content:flex-start">' +
      '<button type="button" class="btn p" data-act="act91LunesAgregarParticipante">' +
      '+ Agregar participante a este estudio</button></div>' : '';
    return html.replace(/(<h2 class="t">[^<]*<\/h2>)/,
      '$1' + resumenHtml + boton);
  };

  document.addEventListener('click', e => {
    const boton = e.target.closest('[data-act="act91LunesAgregarParticipante"]');
    if (!boton) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    const estudio = STUDIES.find(s => s.id === S.ceId);
    if (!R2.token || !['Investigador', 'Asistente', 'Director'].includes(S.role) ||
        !estudio || estudio.e !== 'Activo' || estudio.cecOk !== true) {
      toast('Solo puedes registrar participantes en un estudio activo y aprobado.', 'err');
      return;
    }
    S.b0pick = estudio.id;
    go('b0');
  }, true);

  // U13 y U19: ayudas accesibles para tablas que realmente desbordan
  // y marcas visibles de campos obligatorios; no altera valores de formularios.
  function act91LunesAyudas() {
    for (const tabla of document.querySelectorAll('#app .tw')) {
      const anterior = tabla.previousElementSibling;
      const aviso = anterior?.classList.contains('act91-u13-ayuda') ? anterior : null;
      const desborda = tabla.clientWidth > 0 && tabla.scrollWidth > tabla.clientWidth + 2;
      if (desborda && !aviso) {
        const ayuda = document.createElement('p');
        ayuda.className = 'hint act91-u13-ayuda';
        ayuda.setAttribute('role', 'note');
        ayuda.textContent = 'Esta tabla tiene más columnas. Desplázala horizontalmente para verlas todas, incluidas las acciones.';
        tabla.before(ayuda);
      } else if (!desborda && aviso) {
        aviso.remove();
      }
    }
    for (const campo of document.querySelectorAll('#app input[required], #app select[required], #app textarea[required], #rl-qr input[required]')) {
      if (!campo.id) continue;
      const etiqueta = document.querySelector('label[for="' + campo.id + '"]');
      if (!etiqueta || etiqueta.querySelector('.act91-u19-obligatorio') ||
          etiqueta.textContent.includes('*')) continue;
      const asterisco = document.createElement('span');
      asterisco.className = 'act91-u19-obligatorio';
      asterisco.style.color = 'var(--err, #B42318)';
      asterisco.textContent = ' *';
      asterisco.setAttribute('aria-label', 'obligatorio');
      etiqueta.append(asterisco);
    }
  }

  let act91LunesAyudasPendientes = false;
  function act91LunesProgramarAyudas() {
    if (act91LunesAyudasPendientes) return;
    act91LunesAyudasPendientes = true;
    requestAnimationFrame(() => {
      act91LunesAyudasPendientes = false;
      act91LunesAyudas();
    });
  }
  const act91LunesRaiz = document.getElementById('app');
  if (act91LunesRaiz) {
    const observador = new MutationObserver(act91LunesProgramarAyudas);
    observador.observe(act91LunesRaiz, { childList: true, subtree: true });
    observador.observe(qrEl, { childList: true, subtree: true });
  }
  window.addEventListener('resize', act91LunesProgramarAyudas);
  act91LunesProgramarAyudas();

  // ---------- QA-05: autorizaciones «ver datos personales» ----------
  // El Investigador responsable pide para un participante de su estudio; el Director aprueba o rechaza.
  // Reemplaza los pedidos de ejemplo del prototipo (AUTHS) por los reales.
  const AUT_DIAS = 30;
  const aut = { lista: [], participantes: [], estudio: '', pre: null };
  AUTHS.length = 0; // nunca mostrar pedidos de ejemplo

  const autHoy = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Santiago' });
  function autMasDias(fecha, dias) {
    const d = new Date(fecha + 'T12:00:00Z');
    d.setUTCDate(d.getUTCDate() + dias);
    return d.toISOString().slice(0, 10);
  }
  const AUT_ESTADO = { pendiente: 'Pendiente', aprobada: 'Aprobada', rechazada: 'Rechazada', vencida: 'Vencida' };
  const AUT_CLASE = { pendiente: 'n', aprobada: 'ok', rechazada: 'err', vencida: 'err' };
  const autPill = (e) => `<span class="pill ${AUT_CLASE[e] || 'n'}">${h(AUT_ESTADO[e] || e)}</span>`;
  const autFecha = (v) => String(v || '').slice(0, 10) || '—';

  async function autCargar() {
    aut.lista = lista(await api('GET', '/autorizaciones'));
    // El contador «Permisos por revisar» del inicio del Director usa AUTHS.
    AUTHS.length = 0;
    if (S.role === 'Director') {
      aut.lista.filter(a => a.estado === 'pendiente').forEach(a => AUTHS.push({ st: 'pendiente' }));
    }
  }

  async function autCargarParticipantes(codigoEstudio) {
    aut.estudio = codigoEstudio;
    aut.participantes = [];
    const uuid = uuidDe(codigoEstudio);
    if (!uuid) return;
    const ps = lista(await api('GET', '/estudios/' + encodeURIComponent(uuid) + '/participaciones'));
    aut.participantes = ps.filter(p => p.estado === 'activo');
  }

  function autTablaInvestigador() {
    const filas = aut.lista.map(a => `<tr><td>${a.codigo_seudonimo ? `<code>${h(a.codigo_seudonimo)}</code>` : 'Todo el estudio'}</td>
      <td>${h(a.codigo_estudio)}</td><td>${h(a.motivo)}</td><td>${h(autFecha(a.fecha_vencimiento))}</td>
      <td>${autPill(a.estado)}</td><td>${h(a.autorizador || '—')}</td></tr>`).join('');
    return `<div class="tw"><table><thead><tr><th>Participante</th><th>Estudio</th><th>Para qué</th>
      <th>Hasta</th><th>Estado</th><th>Resolvió</th></tr></thead>
      <tbody>${filas || '<tr><td colspan="6">Todavía no has pedido autorizaciones.</td></tr>'}</tbody></table></div>`;
  }

  function autVistaInvestigador() {
    const hoy = autHoy();
    const activos = STUDIES.filter(s => s.e === 'Activo' && s._uuid);
    const estudio = aut.estudio || (aut.pre && aut.pre.estudio) || (activos[0] && activos[0].id) || '';
    const opcionesEstudio = activos.map(s =>
      `<option value="${h(s.id)}" ${s.id === estudio ? 'selected' : ''}>${h(s.id)} · ${h(s.n)}</option>`).join('');
    const pre = aut.pre && aut.pre.codigo;
    const opcionesPart = aut.participantes.map(p =>
      `<option value="${h(p.id_participacion)}" ${p.codigo_seudonimo === pre ? 'selected' : ''}>${h(p.codigo_seudonimo)}</option>`).join('');
    return shell('e6', `<div class="card wide"><h2 class="t">Permisos especiales</h2>
      <p class="sub">Pide ver los datos personales de un participante de tus estudios. Lo aprueba el Director y dura como máximo ${AUT_DIAS} días.</p>
      ${avisoD21}
      <div class="grid2">
        <div class="fld"><label for="autEstudio">Estudio *</label><select id="autEstudio">${opcionesEstudio || '<option value="">No tienes estudios activos</option>'}</select></div>
        <div class="fld"><label for="autPart">Participante *</label><select id="autPart">${opcionesPart || '<option value="">Sin participantes activos</option>'}</select></div>
        <div class="fld"><label for="autVence">Hasta cuándo *</label><input id="autVence" type="date" min="${hoy}" max="${autMasDias(hoy, AUT_DIAS)}" value="${autMasDias(hoy, 7)}"></div>
      </div>
      <div class="fld"><label for="autMotivo">¿Para qué lo necesitas? (mínimo 20 caracteres) *</label>
        <textarea id="autMotivo" rows="2" placeholder="Ej.: llamar para reagendar la sesión del jueves"></textarea></div>
      <div class="acts" style="margin-top:0"><span></span><button class="btn p" data-act="autPedir">Enviar pedido al Director</button></div>
      <h3 style="font-size:16px;margin:20px 0 8px">Mis pedidos</h3>
      ${autTablaInvestigador()}</div>`);
  }

  function autVistaDirector() {
    const pendientes = aut.lista.filter(a => a.estado === 'pendiente');
    const resueltos = aut.lista.filter(a => a.estado !== 'pendiente');
    const filasP = pendientes.map(a => `<tr><td>${h(a.solicitante)}</td><td>${a.codigo_seudonimo ? `<code>${h(a.codigo_seudonimo)}</code>` : 'Todo el estudio'}</td>
      <td>${h(a.codigo_estudio)}</td><td>${h(a.motivo)}</td><td>${h(autFecha(a.fecha_vencimiento))}</td>
      <td style="min-width:220px"><input id="autDec-${h(a.id_autorizacion)}" placeholder="Motivo de tu decisión (mín. 10)" aria-label="Motivo de la decisión">
      <div style="margin-top:6px"><button class="lnk" data-act="autDec" data-id="${h(a.id_autorizacion)}" data-v="aprobar">Aprobar</button> ·
      <button class="lnk" data-act="autDec" data-id="${h(a.id_autorizacion)}" data-v="rechazar">Rechazar</button></div></td></tr>`).join('');
    const filasR = resueltos.map(a => `<tr><td>${h(a.solicitante)}</td><td>${a.codigo_seudonimo ? `<code>${h(a.codigo_seudonimo)}</code>` : 'Todo el estudio'}</td>
      <td>${h(a.codigo_estudio)}</td><td>${h(a.motivo)}</td><td>${h(autFecha(a.fecha_vencimiento))}</td>
      <td>${autPill(a.estado)}</td><td>${h(a.autorizador || '—')}</td></tr>`).join('');
    return shell('e6', `<div class="card wide"><h2 class="t">Permisos especiales</h2>
      <p class="sub">Pedidos de los Investigadores para ver datos personales. Solo tú los apruebas; cada decisión queda en el registro de actividad con su motivo.</p>
      <h3 style="font-size:16px;margin:12px 0 8px">Por revisar (${pendientes.length})</h3>
      <div class="tw"><table><thead><tr><th>Pedido por</th><th>Participante</th><th>Estudio</th><th>Para qué</th><th>Hasta</th><th>Decisión</th></tr></thead>
      <tbody>${filasP || '<tr><td colspan="6">No hay pedidos por revisar.</td></tr>'}</tbody></table></div>
      <h3 style="font-size:16px;margin:20px 0 8px">Historial</h3>
      <div class="tw"><table><thead><tr><th>Pedido por</th><th>Participante</th><th>Estudio</th><th>Para qué</th><th>Hasta</th><th>Estado</th><th>Resolvió</th></tr></thead>
      <tbody>${filasR || '<tr><td colspan="7">Todavía no hay pedidos resueltos.</td></tr>'}</tbody></table></div></div>`);
  }

  const autRPrevio = R.e6;
  R.e6 = () => {
    if (R2.token && S.role === 'Investigador') return autVistaInvestigador();
    if (R2.token && S.role === 'Director') return autVistaDirector();
    return autRPrevio();
  };

  const autGoAnterior = go;
  go = function (id) {
    if (id === 'e6' && R2.token && ['Investigador', 'Director'].includes(S.role)) {
      return conEspera(async () => {
        try {
          await autCargar();
          if (S.role === 'Investigador') {
            const activos = STUDIES.filter(s => s.e === 'Activo' && s._uuid);
            const estudio = (aut.pre && aut.pre.estudio) || aut.estudio || (activos[0] && activos[0].id);
            if (estudio) await autCargarParticipantes(estudio);
          }
        } catch (err) {
          toast(err.mensaje || err.message || 'No se pudieron cargar los permisos.', 'err');
        }
        goProto('e6');
      });
    }
    return autGoAnterior.apply(this, arguments);
  };

  // Al ingresar, el Director ve en su inicio cuántos pedidos tiene por revisar.
  const autCargarEstudiosOriginal = cargarEstudios;
  cargarEstudios = async function () {
    const r = await autCargarEstudiosOriginal.apply(this, arguments);
    if (R2.token && S.role === 'Director') { try { await autCargar(); } catch (_) { /* el inicio se muestra igual */ } }
    return r;
  };

  document.addEventListener('change', e => {
    if (e.target?.id !== 'autEstudio') return;
    const codigo = e.target.value;
    aut.pre = null;
    conEspera(async () => {
      try { await autCargarParticipantes(codigo); } catch (err) { toast(err.mensaje || 'No se pudieron cargar los participantes.', 'err'); }
      goProto('e6');
    });
  }, true);

  document.addEventListener('click', e => {
    const boton = e.target.closest('[data-act="autPedir"], [data-act="autDec"], [data-act="autPedirFicha"]');
    if (!boton) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (ocupado) return;
    const accion = boton.dataset.act;

    if (accion === 'autPedirFicha') {
      aut.pre = { estudio: R2.estudioParticipacion.get(S.ficha) || S.ceId, codigo: S.ficha };
      aut.estudio = aut.pre.estudio;
      go('e6');
      return;
    }

    let listo = '';
    conEspera(async () => {
      try {
        if (accion === 'autPedir') {
          const idParticipacion = val('autPart');
          const motivo = val('autMotivo');
          const vence = val('autVence');
          if (!idParticipacion) throw new Error('Elige un participante.');
          if (motivo.length < 20) throw new Error('Escribe para qué lo necesitas (al menos 20 caracteres).');
          const hoy = autHoy();
          if (!vence || vence < hoy || vence > autMasDias(hoy, AUT_DIAS)) {
            throw new Error(`La fecha de término debe estar entre hoy y ${AUT_DIAS} días más.`);
          }
          await api('POST', '/autorizaciones', { id_participacion: idParticipacion, motivo, fecha_vencimiento: vence });
          aut.pre = null;
          listo = 'Pedido enviado al Director. Aparece en «Mis pedidos» como pendiente.';
        } else {
          const motivo = val('autDec-' + boton.dataset.id);
          if (motivo.length < 10) throw new Error('Escribe el motivo de tu decisión (al menos 10 caracteres).');
          await api('PATCH', '/autorizaciones/' + encodeURIComponent(boton.dataset.id), { decision: boton.dataset.v, motivo });
          listo = boton.dataset.v === 'aprobar' ? 'Autorización aprobada.' : 'Pedido rechazado.';
        }
        await autCargar();
      } catch (err) {
        toast(err.mensaje || err.message || 'No se pudo completar la operación.', 'err');
      }
    }).then(() => {
      if (!listo) return;
      goProto('e6');
      toast(listo, 'ok');
    });
  }, true);
  
})();