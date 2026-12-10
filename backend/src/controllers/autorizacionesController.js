'use strict';
/** QA-05: recibe la solicitud ya autenticada, llama al servicio y deja los datos para la bitácora. */
const servicio = require('../services/autorizacionesService');

const envolver = (fn) => (req, res, next) => Promise.resolve(fn(req, res)).catch(next);

const pedir = envolver(async (req, res) => {
  const a = await servicio.pedir(req.body || {}, req.usuario);
  req.auditoria.id_estudio = a.id_estudio;
  req.auditoria.id_registro_afectado = a.id_autorizacion;
  req.auditoria.justificacion = typeof req.body.motivo === 'string' ? req.body.motivo.trim().slice(0, 500) : null;
  res.status(201).json(a);
});

const listar = envolver(async (req, res) => {
  res.json(await servicio.listar(req.query || {}, req.usuario));
});

const resolver = envolver(async (req, res) => {
  if (req.body && req.body.decision === 'rechazar') req.auditoria.accion = 'rechazar';
  req.auditoria.id_registro_afectado = req.params.idAutorizacion;
  const r = await servicio.resolver(req.params.idAutorizacion, req.body || {}, req.usuario);
  req.auditoria.id_estudio = r.id_estudio;
  req.auditoria.id_autorizacion = req.params.idAutorizacion;
  req.auditoria.justificacion = r.motivo;
  res.json(r);
});

module.exports = { pedir, listar, resolver };
