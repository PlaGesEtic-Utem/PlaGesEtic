-- Act. 91 · El Director también inscribe participantes y registra su consentimiento.
-- Mismas filas que se agregaron en db/init/05_permisos_base.sql, para bases ya creadas.
-- Se puede ejecutar más de una vez: no duplica filas.
BEGIN;

INSERT INTO security_schema.permiso (id_rol, recurso, accion, alcance)
SELECT r.id_rol, p.recurso, p.accion, p.alcance
FROM (VALUES
  ('Director','documento_consentimiento','leer','global'),
  ('Director','identidad','crear','global'),
  ('Director','representacion','crear','global'),
  ('Director','participacion','crear','global'),
  ('Director','participacion','actualizar','global'),
  ('Director','consentimiento','crear','global'),
  ('Director','consentimiento','leer','global')
) AS p(rol, recurso, accion, alcance)
JOIN security_schema.rol r ON r.nombre_rol = p.rol
ON CONFLICT (id_rol, recurso, accion) DO NOTHING;

COMMIT;
