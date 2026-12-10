-- h-02: La contraseña temporal vence a las 48 horas si no se uso.

ALTER TABLE security_schema.usuario
  ADD COLUMN IF NOT EXISTS password_temporal_vence TIMESTAMPTZ;

