# Decisiones de arquitectura — plaGesEtic

Registros de decisiones de arquitectura (ADR) del MVP: qué se decidió, por qué, qué alternativas se descartaron y desde cuándo rige. Cuando el código y un documento de diseño no coinciden, manda el ADR vigente.

## Índice

| ADR | Tema | Versión | Estado |
| --- | --- | --- | --- |
| [ADR-001](ADR-001-stack-tecnologico.md) | Stack del MVP: Node.js + Express, PostgreSQL y Docker. | 1.0 | Aceptado. |
| [ADR-002](ADR-002-decisiones-prototipo-alfa.md) | Decisiones del prototipo Alfa en adelante (D1 a D27): datos obligatorios, ingreso y sesión, consentimientos digitales, seudonimización, auditoría, interfaz, RUT obligatorio, reinscripción después de un retiro y registro de la aprobación del CEC. | 1.7 (23/11/2026) | Aceptadas por bloques entre el 10/10 y el 18/11/2026; el estado de cada decisión está en el encabezado del ADR. D15 (lista del filtro de privacidad) sigue propuesta hasta validarla con la Matriz de seudonimización v3. |
| [ADR-003](ADR-003-entrega-de-cuentas-nuevas.md) | Cómo se entrega el acceso a una cuenta nueva: quién crea las cuentas, vencimiento de 48 horas de la contraseña temporal y envío por correo. | 1.1 (23/11/2026) | Aceptado en parte el 18/11/2026. Falta definir el dominio de envío y si el correo lleva la contraseña o un enlace de un solo uso. |

## Dónde se aplica cada decisión reciente

| Decisión | Dónde quedó en el código |
| --- | --- |
| ADR-002 D11: reinscripción después de un retiro | `db/actualizaciones/act91_reinscripcion.sql` (una sola participación **activa** por persona y estudio) y `participacionesService.js`. |
| ADR-002 D26: RUT obligatorio | `identidadesService.js` (servidor) y el formulario de registro (página). |
| ADR-002 D27: aprobación del CEC con evidencia | `POST /estudios/:idEstudio/protocolos` y la página «Aprobación del Comité de Ética». |
| ADR-003: vencimiento de 48 horas | `usuariosService.js` y `authService.js` (`password_temporal_vence`, PR #79). El envío por correo está preparado y apagado hasta definir el dominio. |

## Convención

- Nombre del archivo: `ADR-XXX-nombre-de-la-decision.md`.
- Cada cambio sube la versión y anota la fecha y qué cambió en la línea «Versión».
- Una decisión no se borra: si se reemplaza, se marca como reemplazada y se indica cuál la reemplaza.
