-- plaGesEtic · H-02 · Vencimiento de la contraseña temporal (Act. 91)
-- Para bases creadas antes de este cambio. Las bases nuevas ya traen la columna
-- desde db/init/06_password_temporal_vence.sql.
--
-- Las cuentas que hoy tienen una temporal sin usar quedan sin fecha (NULL) y siguen
-- funcionando como antes. Las temporales que se generen desde ahora vencen a las 48 horas.
--
-- Con Docker, desde backend/ (PowerShell):
--   Get-Content db/actualizaciones/act91_h02_password_temporal.sql | docker compose exec -T db psql -U plagesetic_owner -d plagesetic
-- Se puede ejecutar más de una vez.
ALTER TABLE security_schema.usuario
  ADD COLUMN IF NOT EXISTS password_temporal_vence TIMESTAMPTZ;