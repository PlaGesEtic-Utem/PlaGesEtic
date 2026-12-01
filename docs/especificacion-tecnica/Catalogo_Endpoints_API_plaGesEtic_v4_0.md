# Catálogo de Endpoints de la API de plaGesEtic · v4.0 (borrador)

Rutas que existen hoy en `develop`, con el rol que las puede usar, el permiso que se exige en el estudio, qué reciben y qué devuelven. Reemplaza al Catálogo v3.1 (10-10-2026), que describía el diseño; este describe la implementación.

| Dato | Valor |
|---|---|
| Versión | 4.0 (borrador del 01-12-2026; se cierra el 03-12-2026, Act. 92) |
| Fuente | Código de `develop` (commit 7691131) y `db/init/05_permisos_base.sql` |
| Responsable | Benjamín Barrientos |
| Rutas | 40 implementadas + 1 en PR |

## 1. Cómo leer este catálogo

- **Rol**: sale de la tabla `security_schema.permiso` (recurso y acción de la ruta). Si el alcance es de estudio, además hace falta una membresía vigente con el permiso de la columna siguiente, o una autorización aprobada.
- **Permiso en estudio**: `puede_consultar`, `puede_cargar`, `puede_modificar`, `puede_descargar` o `puede_exportar`. «global» significa que el rol no necesita membresía (por ejemplo, el Director).
- Todas las rutas, salvo salud y el ingreso, pasan por auditoría, autenticación (JWT + sesión vigente), control de acceso y el filtro de privacidad. Errores con el formato común: 400, 401, 403, 404, 409, 413, 415, 429 y 503.
- Sin prefijo `/api/v1`: las rutas van tal como se muestran.

## 2. Salud

| Método y ruta | Rol | Permiso en estudio | Entrada | Salida | Estado |
|---|---|---|---|---|---|
| GET `/salud` | Público | — | — | 200 estado de la API y de la base; 503 si la base no responde. | Implementada |

## 3. Autenticación y MFA

| Método y ruta | Rol | Permiso en estudio | Entrada | Salida | Estado |
|---|---|---|---|---|---|
| POST `/auth/login` | Público | — | correo, password | token_temporal para el paso MFA, o 401. Indica si debe cambiar la contraseña o enrolar el MFA. | Implementada |
| POST `/auth/logout` | Cualquier usuario autenticado | — | — | Cierra la sesión actual. | Implementada |
| POST `/auth/password` | Cualquier usuario autenticado | — | password_actual, password_nueva | Contraseña cambiada; debe_cambiar_password: false. | Implementada |
| POST `/auth/login/mfa` | Público (con token_temporal) | — | token_temporal, codigo (TOTP o de recuperación) | JWT de sesión y fila en sesion_usuario. | Implementada |
| POST `/auth/mfa/confirmar` | Primer ingreso (con token_temporal) | — | token_temporal, codigo | MFA activo y códigos de recuperación (se muestran una vez). | Implementada |
| POST `/auth/mfa/enrolar` | Primer ingreso (con token_temporal) | — | token_temporal | Dirección otpauth para el QR. | Implementada |

## 4. Usuarios

| Método y ruta | Rol | Permiso en estudio | Entrada | Salida | Estado |
|---|---|---|---|---|---|
| GET `/usuarios` | Director, Soporte | — (global) | activo, rol | Cuentas (sin hash_password ni mfa_secret). | Implementada |
| POST `/usuarios` | Director, Soporte | — (global) | nombre, correo, rol, fecha_expiracion | 201 cuenta con contraseña temporal. | Implementada |
| GET `/usuarios/:idUsuario` | Director, Soporte | — (global) | — | Una cuenta. | Implementada |
| PATCH `/usuarios/:idUsuario` | Director, Soporte | — (global) | al menos uno: activo, rol, fecha_expiracion, restablecer_password: true, reiniciar_mfa: true | Cuenta actualizada; con restablecer_password trae password_temporal. Nadie se bloquea ni se cambia el rol a sí mismo (409). | Implementada |

## 5. Estudios y aprobación del CEC

| Método y ruta | Rol | Permiso en estudio | Entrada | Salida | Estado |
|---|---|---|---|---|---|
| GET `/estudios` | Todos los roles con estudios | — (filtra por membresía; Director ve todos) | pagina, limite (1 a 100), q, estado; sin pagina devuelve la lista completa | Lista paginada de estudios accesibles. | Implementada |
| POST `/estudios` | Director, Investigador | — | codigo_estudio, nombre, descripcion, fechas | 201 estudio en borrador; el creador queda responsable con membresía completa. | Implementada |
| GET `/estudios/:idEstudio` | Director (global), Investigador, Asistente, Estudiante, Invitado | puede_consultar | — | Detalle del estudio. | Implementada |
| PATCH `/estudios/:idEstudio` | Director (global), Investigador | puede_modificar | nombre, descripcion, fechas | Estudio actualizado. | Implementada |
| POST `/estudios/:idEstudio/activar` | Director (global), Investigador | puede_modificar | — | Estudio activo; 409 si no hay aprobación del CEC registrada. | Implementada |
| GET `/estudios/:idEstudio/protocolos` | Director (global), Investigador, Asistente | puede_consultar | — | Aprobaciones del CEC del estudio (sin ruta del archivo). | Implementada |
| POST `/estudios/:idEstudio/protocolos` | Investigador | puede_modificar | multipart: version, codigo_aprobacion_cec, fecha_aprobacion_cec, fecha_vencimiento_cec, evidencia (PDF, JPEG o PNG, máx. 10 MB) | 201 aprobación registrada. Act. 91, H-03. | Implementada |

## 6. Equipo del estudio (membresías)

| Método y ruta | Rol | Permiso en estudio | Entrada | Salida | Estado |
|---|---|---|---|---|---|
| GET `/estudios/:idEstudio/membresias` | Director (global), Investigador | puede_consultar | todas=true (opcional) | Integrantes con sus cinco permisos y vigencia. | Implementada |
| POST `/estudios/:idEstudio/membresias` | Investigador | puede_modificar | id_usuario, cinco permisos, fecha_fin | 201 membresía. Director y Soporte no reciben membresías. | Implementada |
| PATCH `/estudios/:idEstudio/membresias/:idMembresia` | Investigador | puede_modificar | uno o más de los cinco permisos (los demás quedan igual) | Membresía con los permisos nuevos; 400 si se quita puede_consultar; 409 si es la del responsable. Act. 91, H-21. | En PR (H-21) |
| DELETE `/estudios/:idEstudio/membresias/:idMembresia` | Investigador | puede_modificar | — | Membresía revocada (fecha_fin = ayer); 409 si es la del responsable. | Implementada |

## 7. Identidades y datos personales

| Método y ruta | Rol | Permiso en estudio | Entrada | Salida | Estado |
|---|---|---|---|---|---|
| POST `/identidades` | Investigador, Asistente | — (sin estudio) | rut (obligatorio, Act. 91), nombre, correo, telefono, fecha_nacimiento | 201 ux_lab_id; el servidor cifra los datos. | Implementada |
| POST `/identidades/buscar` | Investigador, Asistente | — (sin estudio) | rut o correo | Solo el ux_lab_id si existe. | Implementada |
| POST `/identidades/:ux_lab_id/desenmascarar` | Director; Investigador o Asistente con autorización ver_identidad aprobada | identidad/leer + autorización | justificacion (20 a 2000 caracteres), id_estudio | Seis campos de identidad; auditado antes de entregar (503 si falla la auditoría). | Implementada |
| POST `/participaciones/:idParticipacion/contacto` | Director; Investigador responsable del estudio | contacto_participante/leer | motivo, detalle | Seudónimo, nombre, correo y teléfono; auditado. | Implementada |

## 8. Participaciones

| Método y ruta | Rol | Permiso en estudio | Entrada | Salida | Estado |
|---|---|---|---|---|---|
| GET `/estudios/:idEstudio/participaciones` | Director (global), Investigador, Asistente, Estudiante | puede_consultar | estado (activo o retirado) | Participaciones con seudónimo, sin datos personales. | Implementada |
| POST `/estudios/:idEstudio/participaciones` | Investigador, Asistente | puede_cargar | ux_lab_id | 201 id_participacion y código P-. Si la persona se retiró antes, se reinscribe (Act. 91, H-19). | Implementada |

## 9. Consentimientos

| Método y ruta | Rol | Permiso en estudio | Entrada | Salida | Estado |
|---|---|---|---|---|---|
| POST `/consentimientos/:idConsentimiento/eventos` | Investigador, Asistente | puede_cargar | multipart: tipo_evento (negar, retirar, reconsentir), version, evidencia | 201 evento; con estudio cerrado solo se admite el retiro. | Implementada |
| GET `/estudios/:idEstudio/documentos-consentimiento` | Investigador, Asistente | puede_consultar | tipo, vigente | Documentos de consentimiento y asentimiento. | Implementada |
| POST `/estudios/:idEstudio/documentos-consentimiento` | Investigador | puede_cargar | multipart: tipo, version, archivo PDF | 201 documento con hash y vigencia. | Implementada |
| GET `/participaciones/:idParticipacion/consentimientos` | Investigador, Asistente | puede_consultar | — | Seudónimo, estados e historial de consentimiento. | Implementada |
| POST `/participaciones/:idParticipacion/consentimientos` | Investigador, Asistente | puede_cargar | multipart: tipo_evento, tipo, version, evidencia, id_representacion | 201 decisión registrada. | Implementada |
| GET `/participaciones/:idParticipacion/consentimientos/identificador` | Investigador, Asistente | puede_consultar | tipo | id_consentimiento de la participación (lo usa la página para registrar eventos). | Implementada |

## 10. Exportaciones

| Método y ruta | Rol | Permiso en estudio | Entrada | Salida | Estado |
|---|---|---|---|---|---|
| GET `/exportaciones/:idExportacion` | Investigador, Estudiante | puede_consultar | — | Estado del paquete. | Implementada |
| GET `/estudios/:idEstudio/exportaciones` | Investigador, Estudiante | puede_consultar | — | Solicitudes de exportación del estudio (lista para «Descargas de datos», H-13). | Implementada |
| POST `/estudios/:idEstudio/exportaciones` | Investigador, Estudiante | puede_exportar | proposito, filtros | 201 exportación X- (aprobada si la pide el responsable; si no, solicitada). | Implementada |
| PATCH `/exportaciones/:idExportacion/aprobacion` | Investigador | puede_modificar | decision (aprobar / rechazar), motivo | Exportación aprobada o rechazada. | Implementada |
| GET `/exportaciones/:idExportacion/descarga` | Investigador, Estudiante | puede_exportar | — | ZIP con participantes.csv (códigos E-) y LEEME.txt; auditado como exportar. | Implementada |

## 11. Auditoría

| Método y ruta | Rol | Permiso en estudio | Entrada | Salida | Estado |
|---|---|---|---|---|---|
| GET `/auditoria` | Director | — (global) | id_usuario, id_estudio, entidad, id_registro_afectado, accion, resultado, desde, hasta, limite, desplazamiento | Registros paginados (solo lectura; escrituras responden 405). | Implementada |
| GET `/auditoria/exportar` | Director | — (global) | filtros de la consulta | CSV; se audita antes de entregar. | Implementada |

## 12. Rutas del Catálogo v3.1 que no están implementadas

Estaban en el diseño de octubre y no existen en `develop`. No se borran del registro: quedan como trabajo futuro o se reemplazaron por otra ruta.

| Ruta del v3.1 | Qué pasó |
|---|---|
| POST `/auth/mfa/codigos` | No implementada. Los códigos se entregan al confirmar el MFA. |
| PATCH `/usuarios/{id}/estado` y PATCH `/usuarios/{id}/rol` | Reemplazadas por PATCH `/usuarios/:idUsuario`. |
| POST `/usuarios/{id}/password/reset` | Reemplazada por PATCH `/usuarios/:idUsuario` con `restablecer_password: true`. |
| POST `/usuarios/{id}/mfa/reset` | Reemplazada por PATCH `/usuarios/:idUsuario` con `reiniciar_mfa: true`. Falta el botón en la página (U18). |
| GET `/usuarios/{id}/sesiones`, DELETE `/sesiones/{id}` | No implementadas. |
| GET y PUT `/roles/{id}/permisos` | No implementadas; los permisos se cargan por SQL. |
| POST `/estudios/{id}/cerrar` | No implementada. |
| PATCH `/protocolos/{id}/cec` | Reemplazada por POST `/estudios/:idEstudio/protocolos`, que registra la aprobación con su evidencia (H-03). |
| POST `/representaciones` | No implementada como ruta propia; la representación se indica al registrar el consentimiento (`id_representacion`). Revisar el jue 3. |
| POST `/identidades/{ux_lab_id}/supresion` | No implementada. |
| PATCH `/participaciones/{id}/estado` | El retiro se registra como evento de consentimiento (POST `/consentimientos/:id/eventos`). |
| Sesiones de investigación (3 rutas) | No implementadas. |
| Archivos de investigación (4 rutas de `/registros`) | No implementadas. |
| Autorizaciones especiales (3 rutas de `/autorizaciones`) | No implementadas en la API. La pantalla de «permisos especiales» de la demo es una simulación de la página. |
| GET `/plantillas/importacion-participantes` | No implementada en la API; la plantilla se descarga desde la página. |
| Certificado y descarga de evidencia de consentimiento (Act. 57) | No implementadas. |

## 13. Pendiente antes de cerrar la v4.0 (jueves 3)

- Revisar entrada y salida de cada fila contra los controladores (hoy se revisaron las listas, usuarios y CEC).
- Agregar las rutas de la tanda 2 si se integran antes: auditoría para el Investigador (D16).
- Exportaciones: el v3.1 decía que el Director consulta y aprueba, pero la tabla de permisos no le da `exportacion`. Decidir si se agrega la fila o se corrige el texto.
- Confirmar con Arias las rutas de la página que simulan funciones sin API (permisos especiales, plantilla).
- Subir el HTML final a Drive y reemplazar el v3.1 en `docs/especificacion-tecnica/`.
