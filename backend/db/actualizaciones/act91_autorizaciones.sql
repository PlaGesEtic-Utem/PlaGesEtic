-- QA-05 · Autorizaciones «ver datos personales»: el Investigador pide y el Director resuelve.
-- Mismo cambio que db/init/05_permisos_base.sql, para bases ya creadas.
-- Se puede ejecutar más de una vez.
BEGIN;

INSERT INTO security_schema.permiso (id_rol, recurso, accion, alcance)
SELECT r.id_rol, 'autorizacion', 'crear', 'global'
  FROM security_schema.rol r WHERE r.nombre_rol = 'Investigador'
ON CONFLICT (id_rol, recurso, accion) DO NOTHING;

DELETE FROM security_schema.permiso p
 USING security_schema.rol r
 WHERE p.id_rol = r.id_rol
   AND r.nombre_rol IN ('Asistente', 'Estudiante', 'Soporte')
   AND p.recurso = 'autorizacion' AND p.accion = 'crear';

COMMIT;
