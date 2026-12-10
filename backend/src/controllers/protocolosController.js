'use strict';
/** Recibe la solicitud ya autenticada y autorizada, llama al servicio y responde. */
const servicio = require('../services/protocolosService');

const envolver = (fn) => (req, res, next) => Promise.resolve(fn(req, res)).catch(next);

const registrar = envolver(async (req, res) => {
  const protocolo = await servicio.registrar(req.params.idEstudio, req.body || {}, req.file, req.usuario.id_usuario);
  req.auditoria.id_registro_afectado = protocolo.id_protocolo;
  res.status(201).json(protocolo);
});

const listar = envolver(async (req, res) => {
  res.json(await servicio.listar(req.params.idEstudio));
});

module.exports = { registrar, listar };