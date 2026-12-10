# Verificación de la tanda 1 - Actividad 91

**Responsable:** Felipe Cruz (Investigador) · **Fecha:** miércoles 2 de diciembre de 2026
**Rama probada:** `develop` en `21c2567` (con los PR #63 a #67 integrados)
**Entorno:** Docker local con `datos_prueba.sql`, `act91_reinscripcion.sql` y `usuarios-prueba.js`; interfaz con `node demo-flujo.js`.
Solo se usaron datos ficticios.

## Resumen

| Estado | Hallazgos |
|---|---|
| ✅ Verificado | H-15, H-19, H-03, H-11, H-13, H-14, U05, U06, U16, U17, U24, H-21 (backend), claves de ejemplo (Act. 82) |
| ❌ Reabierto | H-17, H-21 (página) |
| ⚠️ No verificable | H-20 |
| Nuevos | 3 hallazgos (ver al final) |

## 1. Pruebas automáticas

| Prueba | Resultado |
|---|---|
| `npm test` (backend) | 166 pruebas: 164 pasan, 0 fallan, 1 omitida (requiere PostgreSQL real), 1 pendiente (TODO de la Act. 75) |
| `node --test test/` (frontend) | 25 de 25 pasan |
| Claves de ejemplo (Act. 82) | ✅ 6 pruebas «Producción con… no arranca» pasan |
| H-03 (backend del CEC) | ✅ 5 pruebas «CEC:» pasan |
| H-21 (backend) | ✅ 4 pruebas «H-21:» pasan |
| H-14 y H-15 (backend) | ✅ pasan |

## 2. PR #63: RUT obligatorio (H-15) y reinscripción (H-19)

Perfil: Investigador · Pantalla: Registrar participante · Estudio EST-01.

| # | Qué se hizo | Esperado | Obtenido | Estado |
|---|---|---|---|---|
| 1a | Avanzar sin RUT | No deja avanzar | «Faltan campos obligatorios: Nombres, Apellidos, RUT, …» | ✅ |
| 1b | RUT `12.345.678-0` (dígito verificador incorrecto) | Lo rechaza | «El dígito verificador no corresponde a este RUT.» | ✅ |
| 1c | RUT válido `12.345.678-5` y datos completos | Avanza | Avanza | ✅ |
| 1d | Acepta + evidencia PDF | Queda inscrita | P-H7HP6H, consentimiento otorgado | ✅ |
| 2a | Registrar el retiro de P-H7HP6H | Retiro registrado | «Retiro registrado» | ✅ |
| 2b | Buscar `12.345.678-5` | La encuentra sin mostrar datos personales | «Ya existe: UXL-V92CGCPJ. Se inscribirá sin duplicarla.» | ✅ |
| 2c | Reinscribir en EST-01 | Participación nueva y activa | P-YSU4FN activo; P-H7HP6H queda retirado | ✅ |
| 2d | Tercer intento sin retiro | Lo rechaza | «Esta persona ya tiene una participación activa en este estudio.» | ✅ |

## 3. H-11: «Pedir datos» del Estudiante

| Qué se hizo | Esperado | Obtenido | Estado |
|---|---|---|---|
| Estudiante → menú «Pedir datos» | Abre el formulario de pedido | Abre «Pedir datos nuevos» (estudio y propósito), sin error de permiso | ✅ |

## 4. Pedidos de datos con dos pestañas (H-13, H-14, U05, U06, U16, U17, U24)

Pestaña A: Investigador · Pestaña B: Estudiante · Estudio EST-01, propósito «Análisis».

| Qué se revisó | Estado |
|---|---|
| El Estudiante pide datos y queda pendiente | ✅ |
| El Investigador ve el pedido en «Descargas de datos» (H-13) | ✅ |
| Pendientes primero (H-14) | ✅ |
| Sin mensajes técnicos (U05) | ✅ |
| Sin buscador por UUID (U06) | ✅ |
| Botones y textos claros (U16, U17, U24) | ✅ |
| El Investigador aprueba y el Estudiante descarga el ZIP | ✅ |

## 5. H-03: aprobación del CEC y activación del estudio

Perfil: Investigador · Estudio EST-03 (borrador, protocolo pendiente).

| # | Qué se hizo | Esperado | Estado |
|---|---|---|---|
| 5a | Guardar vacío | Avisa los datos faltantes | ✅ |
| 5b | Evidencia .txt o .docx | La rechaza (solo PDF, JPEG o PNG) | ✅ |
| 5c | Vencimiento anterior a la aprobación | Lo rechaza | ✅ |
| 5d | Código `CEC-2026-099`, fechas válidas y PDF | Aparece en la lista de aprobaciones | ✅ |
| 5e | Activar estudio | EST-03 pasa a Activo | ✅ |
| 5f | Registrar participante | EST-03 aparece entre los estudios | ✅ |

## 6. H-14 en la interfaz: nueva versión del consentimiento

| Qué se hizo | Esperado | Obtenido | Estado |
|---|---|---|---|
| Publicar la versión 1.2 del consentimiento de EST-01 después de inscribir a P-YSU4FN (v1.0) | El participante queda pendiente de reconsentir | Ficha de P-YSU4FN: «Pendiente de reconsentimiento» | ✅ |
| Reconsentir con la evidencia de la versión 1.2 | Vuelve a quedar otorgado | Otorgado | ✅ |

## 7. Hallazgos reabiertos o pendientes

| Ref. | Perfil y pantalla | Observado | Estado |
|---|---|---|---|
| H-17 | Investigador · Ficha → Registrar retiro | El retiro se registra al pulsar «Confirmar retiro», sin una confirmación previa. El retiro no se puede deshacer. | ❌ Reabierto |
| H-21 (página) | Investigador · Estudio → 5 Equipo | La tabla «Integrantes actuales» muestra solo Nombre, Rol, Consultar y Vence; no hay casillas para los cinco permisos ni forma de editarlos. Para agregar a alguien se pide el identificador UUID de la cuenta, no el nombre o el correo. El aviso dice «La asignación otorgará solo el permiso Consultar». | ❌ Reabierto |
| H-20 | Investigador · Archivos | No hay un aviso previo de falta de permiso de carga. No se pudo provocar el caso: las cuentas de prueba tienen permiso de carga en sus estudios y la carga de archivos de sesión no está en esta pantalla. | ⚠️ No verificable |
| U13 | Investigador · Mis estudios | Las acciones («Ver», «Editar», «Aprobación CEC») quedan fuera de la vista y hay que desplazar la tabla a la derecha, sin aviso. Tanda 3. | Sigue abierto |

## 8. Hallazgos nuevos

Pendientes de numerar en la consolidación del equipo (siguiente número libre, por ejemplo U25 a U27).

| Ref. | Perfil y pantalla | Problema observado | Severidad |
|---|---|---|---|
| Nuevo 1 | Investigador · Registrar participante, paso 4 «Decisión» | Al elegir la evidencia firmada, a veces el campo sigue mostrando «Ningún archivo seleccionado», aunque el archivo sí se adjunta y la inscripción termina con «evidencia registrada». En otro intento sí apareció el nombre del archivo; parece depender del orden (elegir el archivo antes o después de marcar «Acepta»). | 2 |
| Nuevo 2 | Estudiante · Archivos | El menú ofrece «Archivos», pero al entrar muestra «No tienes permiso para esta acción». | 2 |
| Nuevo 3 | Estudiante e Investigador · Archivos | La ayuda dice «Ver lo que se grabó o midió en las sesiones», pero la tarjeta es «Documentos de consentimiento» y aclara que los archivos de sesiones no se administran ahí. | 1 |

## Evidencias

En `docs/pruebas/evidencias/`:

- `act91_npm_test_backend.txt`: salida completa de `npm test` del backend.
- `act91_test_frontend.txt`: salida de las pruebas del frontend.
- `act91_H15_1b.png`: RUT con dígito verificador incorrecto.
- `act91_H15_1d_inscripcion.png`: inscripción de P-H7HP6H con consentimiento otorgado.
- `act91_H19_2b_busqueda.png`: la persona ya existe (UXL-V92CGCPJ) y campos obligatorios, incluido el RUT (1a).
- `act91_H19_2c_reinscripcion.png`: reinscripción con el código nuevo P-YSU4FN.
- `act91_H19_lista.png`: P-H7HP6H retirado y P-YSU4FN activo en EST-01.
- `act91_H11_pedir_datos.png`: formulario «Pedir datos nuevos».
- `act91_H14_ficha.png`: ficha de P-YSU4FN pendiente de reconsentimiento.
- `act91_H21_equipo.png`: tabla del equipo con solo «Consultar».
- `act91_U13_tabla.png`: tabla de estudios con las acciones fuera de la vista.
- `act91_nuevo_archivos_estudiante.png`: Archivos del Estudiante sin permiso.
