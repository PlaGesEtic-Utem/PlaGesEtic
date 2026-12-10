
'use strict';

/**
 * Rutas protegidas de PlaGesEtic.
 *
 * Las rutas ya pasan por autenticación,
 * auditoría general y filtro de privacidad.
 *
 * Cada operación mantiene sus controles
 * de acceso correspondientes.
 */

const { Router } = require('express');

const auditoriaRoutes = require('./auditoriaRoutes');

const { marcarAuditoria } =
  require('../middlewares/auditoria');

const { permitirEnRespuesta } =
  require('../middlewares/filtroPrivacidad');

const {
  resolverEstudioDeParticipacion,
  resolverIdentidadDeParticipacion,
} = require('../middlewares/estudioDeParticipacion');
const { requierePermiso } = require('../middlewares/controlAcceso');

const {
  noAlmacenar,
  accesoContacto,
  accesoDesenmascarar,
  permisoDesenmascararParticipacion,
} = require('../middlewares/accesoIdentidad');

const participacionesController =
  require('../controllers/participacionesController');

module.exports = (pool) => {
  const router = Router();

  /**
   * Participaciones de estudios.
   */
  router.use(
    '/estudios/:idEstudio/participaciones',
    require('./participaciones')(pool)
  );

    /**
   * Aprobaciones del Comité de Ética (D27).
   */
  router.use(
    '/estudios/:idEstudio/protocolos',
    require('./protocolos')()
  );

  /**
   * Documentos de consentimiento.
   */
  router.use(
    '/estudios/:idEstudio/documentos-consentimiento',
    require('./documentosConsentimiento')(pool)
  );

    /**
   * Exportación desidentificada (Actividad 60).
   */
  router.use(
    '/estudios/:idEstudio/exportaciones',
    require('./exportaciones').porEstudio()
  );
  router.use(
    '/exportaciones',
    require('./exportaciones').porExportacion()
  );
  
  /**
   * Membresías de un estudio y administración de cuentas (Actividad 73).
   */
  router.use(
    '/estudios/:idEstudio/membresias',
    require('./usuarios').membresias()
  );
  router.use(
    '/usuarios',
    require('./usuarios').usuarios()
  );

  /**
   * Gestión de estudios.
   */
  router.use(
    '/estudios',
    require('./estudios')(pool)
  );

  /**
   * Gestión de identidades.
   */
  router.use(
    '/identidades',
    require('./identidades')(pool)
  );

  /**
   * ACTIVIDAD 56 + D17
   *
   * POST /participaciones/:idParticipacion/contacto
   *
   * Requisitos:
   * - Evitar almacenamiento en caché.
   * - Auditar como contacto_participante.
   * - Resolver el estudio correspondiente.
   * - Verificar autorización.
   * - Permitir únicamente los cuatro campos
   *   requeridos en la respuesta.
   *
   * El controlador ejecuta la auditoría previa
   * obligatoria mediante registrarAhora(req).
   *
   * Si falla la auditoría, responde HTTP 503
   * sin entregar datos personales.
   */
  // QA-05: desenmascarar desde la ficha, sin pedir el UX Lab ID. Mismas reglas que
  // POST /identidades/:ux_lab_id/desenmascarar (Director o autorización ver_identidad vigente).
  router.post(
    '/participaciones/:idParticipacion/desenmascarar',
    noAlmacenar,
    marcarAuditoria('identidad', 'desenmascarar'),
    resolverIdentidadDeParticipacion,
    accesoDesenmascarar,
    permitirEnRespuesta('ux_lab_id', 'rut', 'nombre', 'correo', 'telefono', 'fecha_nacimiento'),
    require('../controllers/identidadesController').desenmascarar
  );

  // H-18: capacidad de la ficha (sin revelar identidad ni su tipo de autorización).
  router.get(
    '/participaciones/:idParticipacion/permiso-desenmascarar',
    noAlmacenar,
    marcarAuditoria('participacion', 'leer'),
    resolverEstudioDeParticipacion,
    requierePermiso({ recurso: 'participacion', accion: 'leer', permisoEstudio: 'puede_consultar' }),
    permisoDesenmascararParticipacion
  );

  router.post(
    '/participaciones/:idParticipacion/contacto',
    noAlmacenar,
    marcarAuditoria(
      'contacto_participante',
      'desenmascarar'
    ),
    resolverEstudioDeParticipacion,
    accesoContacto,
    permitirEnRespuesta(
      'codigo_seudonimo',
      'nombre',
      'correo',
      'telefono'
    ),
    participacionesController.contacto
  );

  /**
   * Consulta y registro de consentimientos.
   */
  router.use(
    '/participaciones/:idParticipacion/consentimientos',
    require('./consentimientos')(pool)
  );

  /**
   * Eventos: retiro y reconsentimiento.
   */
  router.use(
    '/consentimientos/:idConsentimiento/eventos',
    require('./eventosConsentimiento')(pool)
  );

  /**
   * QA-05: autorizaciones «ver datos personales» (el Investigador pide, el Director resuelve).
   */
  router.use('/autorizaciones', require('./autorizaciones')());

  /**
   * Consulta y exportación de auditoría.
   */
  router.use(auditoriaRoutes);

  return router;
};
