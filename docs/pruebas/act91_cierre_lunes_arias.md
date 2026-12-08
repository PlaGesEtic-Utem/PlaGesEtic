# Actividad 91 — Consolidación de pruebas del lunes 7/12/2026 (Benjamín Arias)

**Alcance:** tanda 3, hallazgos U04, U07, U12, U13, H-06 y U19.
**Rama / PR:** `feature/act91-arias-lunes-ux-20261207` · [PR #81](https://github.com/PlaGesEtic-Utem/PlaGesEtic/pull/81).
**HEAD corregido y probado:** `708da3edc84fe900333d52100922933071a1b408`.
**Estado de este documento:** consolidación de pruebas comunicadas por el ejecutor en entorno local con datos sintéticos; **no equivale** a aceptación formal de Felipe Cruz, validación final UX Lab ni autorización para integrar. Las capturas se compartieron durante la revisión y no están anexadas a este archivo.

## Evidencia técnica

- Sincronización local: `git pull --ff-only origin feature/act91-arias-lunes-ux-20261207`; fast-forward a `708da3e`.
- Sintaxis: `node --check frontend/flujo-real.js`, sin errores.
- Suite: `node --test frontend/test/act91-lunes-ux.test.js`: **8 aprobadas, 0 fallidas** en el equipo de desarrollo.
- GitHub Actions: [ejecución 47950091452](https://github.com/PlaGesEtic-Utem/PlaGesEtic/actions/runs/47950091452), **node-tests** y **postgres-http** aprobadas.
- No se hicieron cambios a la base de datos ni a `develop` durante esta consolidación. Los tests de frontend de esta suite son verificaciones de código; no reemplazan las comprobaciones visuales ni casos funcionales end-to-end.

## Hallazgos y comprobaciones manuales

| ID | Comportamiento probado | Estado y límites |
| --- | --- | --- |
| U04 | Investigador: desde EST-01 activo/aprobado, «Agregar participante a este estudio» inicia alta con estudio preseleccionado; formulario impide avanzar con datos obligatorios vacíos. | **Parcial:** navegación aprobada; no hubo inscripción completa. El requisito original también contempla **editar participantes** y describe perfil Director: no está implementado ni validado. |
| U07 | En detalle EST-01 se mostró resumen de consentimiento sobre **45** participaciones: otorgados **0**, pendientes **0**, negados **1**, revocados **0**, sin registro **44**. Tras corrección, el ejecutor confirmó que aparece la columna «Consentimientos» en «Mis estudios». | **Validación visual preliminar aprobada.** No se capturó la cifra exacta de la columna nueva; contraste de conteos y permisos queda sujeto a Felipe. |
| U12 | «Ver ficha» se visualizó completo y abrió fichas de un participante **sin registro** y otro con consentimiento **negado**, con fecha, versión, historial, sin nombre/RUT/correo. | **Visualización aprobada para ambos casos.** Observación adicional: la ficha del estado «Negado» muestra «Reconsentir (nueva versión)»; confirmar si corresponde esa acción o un flujo de nuevo consentimiento con UX Lab. El hallazgo original U12 era truncamiento de «Ver ficha». |
| U13 | Al zoom 150 %, aparece aviso contextual de desplazamiento horizontal; el usuario confirmó que logró desplazarse hasta «Acciones». En ancho normal el aviso desaparece. | **Aprobado manualmente** para los anchos probados. La propuesta original también mencionaba barra visible y degradado; la solución usa aviso textual condicionado al desbordamiento. |
| H-06 | Cuenta sintética con enrolamiento MFA nuevo: copiar códigos, descargar archivo TXT con mismo contenido, continuar y dejar de mostrarlos. | **Aprobado manualmente.** No conservar ni compartir QR, contraseñas o códigos de recuperación en evidencias. |
| U19 | Alta de participante bloqueó avance incompleto. Crear cuenta mostró asteriscos. En «+ Nuevo estudio», inicialmente faltaban; tras corrección el ejecutor comprobó asteriscos rojos en **Código**, **Nombre** y **Fecha de inicio** y leyenda «Los campos marcados con * son obligatorios». Botones «Guardar» y «Guardar y seguir» no avanzaron con datos vacíos. | **Presentación visual aprobada** tras la corrección. No se probó creación con datos completos ni cada combinación posible de validación. |

## Pendientes y decisiones para cierre

1. **U04 / Editar participante:** el backend no tiene ruta dedicada de edición de participaciones ni una política de modificación de identidad definida para esta pantalla. La matriz RBAC da al Director permiso de lectura de participaciones, no creación/edición. **No agregar un botón que simule guardar, ni habilitar edición de PII sin diseño de permisos, validación, cifrado, auditoría y acuerdo del equipo.** Felipe/líder deben decidir si se amplía alcance o se registra como pendiente/reabierto.
2. **U12 / Negativa inicial:** decidir tratamiento de «Reconsentir (nueva versión)» cuando el estado es «Negado»; evitar confundir un rechazo inicial con renovación de consentimiento previamente otorgado.
3. **Hallazgos UX Lab 27/11:** conciliar con el registro original y marcar cada uno verificado o reabierto. Esta evidencia no acredita que se haya realizado tal conciliación.
4. **Revisión formal:** Felipe Cruz debe verificar la matriz de hallazgos con entorno y versión utilizados. El líder debe aprobar cualquier integración posterior al congelamiento del lunes 7/12 a las 20:00.

**Regla de cierre:** no describir la Actividad 91 completa como cerrada ni fusionar el PR #81 automáticamente. Mantener trazabilidad de lo aprobado, parcial y pendiente, incluso cuando CI esté verde.
