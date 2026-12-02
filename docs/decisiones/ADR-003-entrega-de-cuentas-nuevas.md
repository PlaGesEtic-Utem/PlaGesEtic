# ADR-003: Cómo se entrega el acceso a una cuenta nueva

**Estado:** Aceptada en parte el 18/11/2026, en la reunión con el UX Lab (Actividad 81, minuta 012): quién crea las cuentas, el vencimiento de 48 horas y el envío automático por correo. Queda por definir el dominio de envío y si el correo lleva la contraseña o un enlace (sección 3).
**Versión:** 1.1 (16/11/2026: propuesta; 23/11/2026: decisiones del cliente del 18/11)
**Propuesta y registro:** Benjamín Barrientos, Líder de Proyecto
**Origen:** prueba manual del 16/11/2026 (primer ingreso de una cuenta creada por el Director), hallazgo H-02.
**Relacionado con:** ADR-002 (D3), Catálogo API v3.1 (`POST /usuarios`), Documentación de autenticación y roles, Minuta 012 (18/11/2026), Actividades 74, 80 y 91.

## 1. Contexto

Nadie se registra solo en plaGesEtic. El Director o Soporte crea la cuenta (`POST /usuarios`) y el sistema genera una **contraseña temporal** aleatoria de 14 caracteres. Se muestra una sola vez en pantalla; en la base queda solo su hash argon2id. Quien creó la cuenta se la entrega a la persona **por fuera del sistema** y, en el primer ingreso, la persona está obligada a cambiarla y a activar MFA con el QR.

En la prueba del 16/11 se observó que este paso depende de una entrega manual. Eso tiene tres debilidades:

1. **Quien crea la cuenta conoce la contraseña**, aunque sea por un momento.
2. **El canal de entrega no está definido.** Si se manda por WhatsApp o correo, queda guardada en un chat o una bandeja.
3. **La contraseña temporal no vence.** Si la persona nunca entra, sigue sirviendo indefinidamente (revisado en `usuariosService.js`: no hay fecha de vencimiento).

Lo que ya mitiga el riesgo: la temporal no permite trabajar hasta cambiarla, sin el celular de la persona no se pasa el MFA, y la creación de la cuenta queda en la auditoría.

## 2. Alternativas evaluadas

| Opción | Qué es | Ventajas | Desventajas | Esfuerzo |
| --- | --- | --- | --- | --- |
| **A. Temporal con vencimiento** | Se mantiene la contraseña temporal, pero deja de servir a las **48 horas** si no se usó. Para una nueva, el Director o Soporte la restablece (la ruta ya existe: `restablecer_password`). | Cierra la ventana de tiempo. No depende de terceros. Cabe en el MVP. | Quien crea la cuenta sigue viendo la contraseña. La entrega sigue siendo manual. | Bajo. |
| **B. Enlace de invitación** | En vez de una contraseña, la persona recibe por correo un **enlace de un solo uso** (vence en 48 h) y ella misma crea su contraseña. Nadie más la conoce. | Es la práctica recomendada. Nadie ve la contraseña de otro. | Necesita un servicio de correo y un dominio de envío. | Medio. |
| **C. Ingreso con la cuenta UTEM** | La persona entra con su cuenta institucional (OpenID Connect). plaGesEtic no guarda contraseñas propias. | No hay contraseñas que entregar ni guardar. | Requiere a la DTI de UTEM. Los Invitados externos no tienen cuenta UTEM. | Alto: fuera del plazo del MVP. |

Al proponer este ADR se suponía que el correo dependía del servidor de correo de UTEM. En la reunión del 18/11, Felipe Cruz mostró servicios de correo gratuitos que no dependen de UTEM: **Resend** (unos 3.000 correos al mes, 100 al día), **Brevo** (300 al día, unos 9.000 al mes) y **Mailjet** (6.000 al mes, 200 al día). El volumen alcanza para el Observatorio.

## 3. Decisión

Respuestas del cliente a las preguntas de la versión 1.0 (reunión del 18/11/2026):

| Pregunta | Respuesta del cliente |
| --- | --- |
| ¿Quién crea las cuentas? | **El Director y Soporte**, para no recargar a una sola persona. |
| ¿Cómo se entrega el acceso inicial? | **Por correo automático.** El profesor estuvo totalmente de acuerdo: reduce los errores del proceso manual. |
| ¿Vence la contraseña temporal? | **Sí, a las 48 horas.** Casi todos los sistemas actuales vencen y 48 horas es suficiente. |
| ¿Servicio de correo? | Uno gratuito (Resend, Brevo o Mailjet). **Queda por revisar el dominio desde el que se envía.** |
| ¿Ingreso con la cuenta UTEM (C)? | No se trató. Queda como recomendación para después del MVP. |

**Se acepta:**

1. La contraseña temporal **vence a las 48 horas** si no se usó (opción A). Después de ese plazo, el ingreso responde con un mensaje claro y el Director o Soporte genera una nueva.
2. El acceso inicial se entrega **por correo automático** con un servicio gratuito, en lugar de copiarlo y enviarlo a mano.
3. Mientras el correo no esté funcionando, la temporal se entrega **en persona**, nunca por chat.

**Recomendación del equipo (por confirmar con el cliente):** ya que habrá correo automático, que el mensaje lleve un **enlace de un solo uso** que vence a las 48 horas (opción B), y no la contraseña misma. Así nadie ve la contraseña de otro y no queda guardada en la bandeja de entrada. El esfuerzo es parecido, porque el servicio de correo es el mismo.

## 4. Qué cambia

| Cambio | Dónde | Responsable | Actividad |
| --- | --- | --- | --- |
| Fecha de vencimiento de la temporal (48 h), revisión en el ingreso y mensaje cuando venció | `security_schema.usuario`, `usuariosService.js`, `authService.js`, pruebas | Benjamín Barrientos | 91 |
| Envío automático del acceso por correo: elegir servicio y dominio, y guardar su clave solo en `.env` | Configuración y servicio de correo | Felipe Cruz y Benjamín Barrientos | 91 |
| Si el cliente acepta la recomendación: tabla de invitaciones y pantalla para crear la contraseña | Backend y frontend | Barrientos y Arias | 91 o posterior |
| Mostrar en la pantalla «Cuenta creada» que el acceso se envió por correo y cuándo vence | Frontend | Benjamín Arias | 91 |
| Nota en el Catálogo API sobre el vencimiento y el envío | `docs/api` | Catalina Araniz | 91 |

## 5. Consecuencias

- La clave del servicio de correo es un secreto: va solo en el `.env` del servidor y nunca en el repositorio.
- Si el servicio de correo falla, la cuenta se crea igual y la pantalla avisa que el acceso debe entregarse en persona.
- La opción C (cuenta UTEM) queda recomendada a largo plazo en el Informe Final.
- El Informe de Avance N.º 4 (Actividad 85) registra este punto como decisión tomada, con su implementación pendiente para la Actividad 91.
