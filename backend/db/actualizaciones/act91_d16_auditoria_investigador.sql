-- =====================================================================
-- plaGesEtic · D16 · Auditoría para el Investigador (Act. 91, tanda 2)
-- Para bases creadas antes de este cambio (db/init solo corre con el volumen vacío).
-- Las bases nuevas ya traen la fila desde db/init/05_permisos_base.sql.
--
-- Agrega auditoria/leer con alcance 'estudio' al Investigador. La API la usa para
-- mostrarle solo la bitácora de los estudios donde es el responsable.
--
-- Con Docker, desde backend/:
--   docker compose exec -T db psql -U plagesetic_owner -d plagesetic < db/actualizaciones/act91_d16_auditoria_investigador.sql
-- Se puede ejecutar más de una vez: no duplica filas.
-- =====================================================================
BEGIN;

INSERT INTO security_schema.permiso (id_rol, recurso, accion, alcance)
SELECT r.id_rol, 'auditoria', 'leer', 'estudio'
FROM security_schema.rol r
WHERE r.nombre_rol = 'Investigador'
ON CONFLICT (id_rol, recurso, accion) DO NOTHING;

COMMIT;

-- Verificación:
-- SELECT r.nombre_rol, p.alcance FROM security_schema.permiso p
--   JOIN security_schema.rol r USING (id_rol)
--  WHERE p.recurso = 'auditoria' AND p.accion = 'leer';
