# Modelo de datos — plaGesEtic

Versión vigente del modelo, la misma que implementan los scripts de `backend/db/init`.

| Documento | Versión | Qué contiene |
| --- | --- | --- |
| [DER v3](der-v3.html) | 3 (05/10/2026) | 22 tablas en 4 esquemas (`identity_schema`, `ethics_schema`, `research_schema`, `security_schema`), relaciones y trazabilidad con el documento del cliente. |
| [Diccionario de datos v3.1](diccionario-datos-v3.1.html) | 3.1 (10/10/2026) | Tabla, campo, tipo, restricciones y descripción. |
| [Middlewares de seguridad v3](https://drive.google.com/file/d/1mJSEWUPjqA2g7kzBd127ka7tVsNWvenG/view) | 3 (Drive) | Orden y responsabilidad de cada middleware. |
| [Matriz de seudonimización v3](https://drive.google.com/file/d/1qVsFcW1CLZ77TANQO-3x8EPfsxkwQ-eq/view) | 3 (Drive) | Clasificación de cada dato personal y dónde se guarda. |

## Reglas agregadas después del DER v3

Cambios que viven en `backend/db/actualizaciones/` y todavía no están dibujados en el DER. En una base nueva se aplican solos, porque los scripts de `backend/db/init` ya los incluyen.

| Regla | Desde | Cómo se implementa |
| --- | --- | --- |
| **Una sola participación activa por persona y estudio.** Una persona que se retiró puede volver a inscribirse en el mismo estudio: se crea una participación nueva, con un código P- nuevo, y la anterior queda como «retirado» con su historial. | Act. 91 (ADR-002 D11, v1.7) | Se reemplaza la restricción única `uq_participacion_participante_estudio` por el índice único parcial `uq_participacion_participante_estudio_activa` sobre `(id_participante, id_estudio) WHERE estado = 'activo'`. Script: `act91_reinscripcion.sql`. |
| Cadena de huellas de la auditoría (`secuencia`, `hash_anterior`, `hash`). | Act. 57 (ADR-002 D18) | `act57_cadena_auditoria.sql`. Se verifica con `node scripts/verificar-auditoria.js`. |
| Permisos de identidad para Investigador y Asistente. | Act. 56 (ADR-002 D13) | `act56_permisos_identidad.sql`. |

Una base que ya existía antes de cada actividad necesita correr su script una vez:

```
docker compose cp db/actualizaciones/act91_reinscripcion.sql db:/tmp/act91.sql
docker compose exec db sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -f /tmp/act91.sql'
```

## Historial

| Versión | Fecha | Cambio |
| --- | --- | --- |
| 3.2 | 30/11/2026 | Una sola participación **activa** por persona y estudio (Act. 91, ADR-002 D11). El DER no cambia de tablas; cambia la restricción única. |
| 3.1 | 10/10/2026 | `identidad.correo_cifrado`, `correo_hash` y `telefono_cifrado` pasan a NOT NULL (ADR-002, D1). El DER no cambia. |
| 3 | 05/10/2026 | Modelo completo del MVP (Benjamín Arias, con revisión del Líder). |
| 2 | 02/10/2026 | Primera versión unida al repositorio (PR #7). Archivada en [`archivo/`](archivo/). |
