# Planes 3D: impresión y Blender

Aplicación web con dos planes de aprendizaje: impresión 3D (47 sesiones con fecha, del 28/12/2026 al 30/4/2027) y animación 3D con Blender (20 sesiones). Incluye temporizador Pomodoro integrado, notas por sesión y seguimiento de progreso — todo guardado en la nube, accesible desde cualquier dispositivo.

Deploy en vivo: https://animacion3-dblender.vercel.app

## Funcionalidad

- Plan de impresión 3D: 47 sesiones en 6 etapas, con teoría, ejercicios con medidas y preguntas con respuesta.
- Plan de Blender: 20 sesiones en 4 semanas, con objetivos y recursos por sesión.
- Botones en el encabezado para cambiar de plan. Cada plan abre en la primera sesión sin completar.
- Temporizador Pomodoro integrado (25 min foco / 5 min descanso corto / 15 min descanso largo) con alarma sonora.
- Notas por sesión: qué hice, qué me bloqueó, qué sigue — se guardan automáticamente al escribir.
- Contador de pomodoros por sesión.
- Marcar sesiones como completadas; el panel lateral muestra el progreso con íconos de check.
- Recursos de cada semana en acordeón colapsable.
- Registro (con un código que entrega la docente) e inicio de sesión por email y contraseña.
- Recuperación de contraseña con un código de un solo uso que genera la docente en `/docente.html`.
- Todo el progreso persiste en base de datos y es privado de cada cuenta.
- La sesión se mantiene 30 días en el navegador.

## Stack

- Frontend: HTML, CSS y JavaScript sin frameworks ni build step.
- Backend: funciones serverless de Vercel (Node.js) bajo `/api`.
- Base de datos: Postgres en [Neon](https://neon.tech), vía `@neondatabase/serverless`.
- Autenticación: contraseñas hasheadas con `bcryptjs`; sesión en una cookie `httpOnly` firmada con HMAC-SHA256.

## Estructura del proyecto

```
index.html          Pantalla de login / registro (estilo oscuro, redirige a plan.html)
docente.html        Página de la docente: genera códigos para recuperar contraseñas
plan.html           App principal: selector de plan, sesiones y timer Pomodoro (incluye los datos de Blender)
plan-impresion3d.js Datos del plan de impresión 3D
manifest.json       Configuración de PWA
sw.js               Service worker mínimo

api/
  auth/
    signup.js       POST — crear cuenta
    login.js        POST — iniciar sesión
    logout.js       POST — cerrar sesión
    me.js           GET  — usuario de la sesión actual
    reset-code.js   POST — la docente genera un código de recuperación
    reset-password.js  POST — cambiar la contraseña con ese código
  plan/
    index.js        GET — cargar todo el progreso del plan
    [id].js         PATCH — guardar progreso de una sesión

lib/
  db.js             Conexión a Postgres + creación de tablas al primer uso
  session.js        Firma y verificación de la cookie de sesión
  codes.js          Código de registro, clave docente y códigos de recuperación
```

## Base de datos

**Dónde está:** proyecto Neon en [console.neon.tech](https://console.neon.tech), base de datos `neondb`

Las tablas se crean automáticamente la primera vez que se llama a cualquier endpoint (`CREATE TABLE IF NOT EXISTS`), sin necesidad de correr migraciones a mano:

- `users (id, email, password_hash, created_at)` — una fila por cuenta registrada.
- `password_resets (user_id, code_hash, expires_at, attempts)` — código de recuperación vigente de cada cuenta (solo su hash).
- `tasks (id, user_id, text, completed, priority, created_at)` — heredado del Pomodoro original, no se usa activamente en esta versión.
- `plan_sessions` guarda los dos planes: `session_id` 1 a 20 es Blender y 101 a 147 es impresión 3D. No cambiar ids ya publicados. Si se agregan sesiones, ampliar el rango en `api/plan/[id].js`.
- `plan_sessions (id, user_id, session_id, completed, notes_done, notes_block, notes_next, pomodoros, updated_at)` — una fila por sesión del plan por usuario. Se guarda con UPSERT (`ON CONFLICT ... DO UPDATE`), así que guardar dos veces la misma sesión actualiza en vez de duplicar.

## Variables de entorno

Configurar en el proyecto de Vercel (Settings → Environment Variables), en Production y Preview:

| Variable | De dónde sale |
|---|---|
| `DATABASE_URL` o `POSTGRES_URL` | Panel de Neon → proyecto → Connection string de la base `neondb`. También aparece en Vercel si la integración de Neon está conectada. |
| `SESSION_SECRET` | Cadena aleatoria larga generada a mano. Firma las cookies de sesión — si se cambia, todas las sesiones activas quedan invalidadas. |
| `SIGNUP_CODE` | Código que se entrega a los estudiantes para registrarse (no distingue mayúsculas). Si falta, nadie puede crear cuentas nuevas. |
| `TEACHER_KEY` | Clave docente para `/docente.html`, de al menos 12 caracteres. No compartirla: permite cambiar la contraseña de cualquier cuenta. |

Los cambios en las variables se aplican recién en el siguiente deploy (Deployments → Redeploy).

## Recuperar una contraseña

1. La docente entra a `/docente.html`, escribe la clave docente y el email del estudiante, y obtiene un código.
2. El estudiante entra a la pantalla de inicio, elige «Olvidé mi contraseña» y escribe su email, el código y una contraseña nueva.

El código dura 24 horas, sirve una sola vez y se anula tras 5 intentos fallidos. Generar otro reemplaza al anterior. El progreso y las notas no cambian.

## Deploy

El proyecto está conectado al repositorio de GitHub
[`eliizquierdo/animacion3Dblender`](https://github.com/eliizquierdo/animacion3Dblender),
rama `main`. Cualquier cambio subido a `main` dispara un deploy automático en Vercel.

No hay paso de build: Vercel instala las dependencias de `package.json` y sirve los archivos estáticos junto con las funciones de `/api`.

## Seguridad — qué cubre y qué no

Cubre: contraseñas hasheadas (nunca en texto plano), consultas SQL parametrizadas (sin inyección SQL), cookies `httpOnly` + `Secure` + `SameSite=Lax`, y separación estricta de datos entre cuentas.

No incluye (aceptable para uso personal): límite de intentos de login ni verificación de email al registrarse. Cambiar la contraseña no cierra las sesiones ya abiertas en otros dispositivos.
