# Ritmo 30

Aplicación privada para un reto de hábitos de 30 días entre dos hermanos. Expo + React Native + TypeScript, estética oscura zen y minimalista.

## Funcionalidades del prototipo móvil

- Pantallas Hoy, Progreso y Juntos.
- Temporizadores acumulativos para devocional (20 min), lectura (30 min), typing (10 min) y estiramientos (5 min).
- Persistencia local de los temporizadores y del estado diario mediante AsyncStorage.
- Checklist de meditación, lectura bíblica, agradecimientos y diario.
- Registro de entrenamientos: cardio ligero, aeróbico, HIIT y fuerza.
- Progresión semanal del horario: adelantar 15 minutos por semana.
- El reto empieza al pulsar iniciar, no al instalar la app.

## Horario del reto

| Días | Fuera de pantallas | Acostarse | Levantarse |
|---|---:|---:|---:|
| 1–7 | 21:30 | 22:30 | 07:15 |
| 8–14 | 21:15 | 22:15 | 07:00 |
| 15–21 | 21:00 | 22:00 | 06:45 |
| 22–30 | 20:45 | 21:45 | 06:30 |

Se mantienen 8 h 45 min entre acostarse y levantarse. El aviso previo a apagar pantallas debe programarse 15 minutos antes de la desconexión.

## Backend compartido preparado

El repositorio incluye la primera capa de integración con Supabase:

- Migración SQL con perfiles, retos, invitaciones de un solo código, miembros limitados a dos, registros de hábitos, sesiones de temporizador, entrenamientos, tokens push y actividad compartida.
- Políticas RLS para que cada participante gestione sus registros y ambos puedan leer los datos del reto.
- RPC `join_challenge_by_code` para vincular al segundo participante mediante código de invitación.
- Suscripción Realtime a cambios de hábitos, entrenamientos y actividad.
- Edge Function `notify-partner` para enviar push al otro participante cuando se invoque desde una sesión autenticada.
- Registro del token Expo Push y programación de un recordatorio local diario.

**Importante:** esta integración está preparada como código y esquema, pero aún no está desplegada ni conectada a un proyecto Supabase real. Las pantallas existentes todavía usan almacenamiento local; la sincronización y las llamadas push deben integrarse en el flujo de la interfaz antes de considerar la app lista para uso diario.

## Configuración necesaria para activar sincronización y push

1. Crear un proyecto Supabase y configurar autenticación por email.
2. Copiar `.env.example` a `.env` y completar URL y clave anon del proyecto.
3. Aplicar `supabase/migrations/0001_shared_habits.sql` con Supabase CLI o SQL Editor.
4. Desplegar la función `notify-partner` y configurar los secretos `SUPABASE_URL`, `SUPABASE_ANON_KEY` y `SUPABASE_SERVICE_ROLE_KEY`.
5. Crear proyecto EAS, ejecutar `eas init` y conservar el `projectId` en la configuración Expo.
6. Instalar dependencias, probar en dos dispositivos Android físicos, conceder permisos de notificaciones y comprobar sincronización y push.

Nunca subir `.env`, claves de servicio ni credenciales al repositorio GitHub. La clave `service_role` solo debe existir como secreto de Supabase.

## Ejecutar localmente

Requiere Node.js compatible con Expo SDK 58.

```bash
npm install
npx expo install --fix
npx expo start
```

Para una APK interna, una vez configurado EAS:

```bash
npm run build:android:preview
```

El perfil `preview` de `eas.json` genera una APK. La compilación requiere cuenta y proyecto EAS; no se ha generado aún una APK en este paquete.

## Estado real

- [x] Prototipo móvil y almacenamiento local.
- [x] Esquema Supabase, RLS, RPC de invitación y suscripción Realtime como base de integración.
- [x] Función de servidor para notificar al hermano y registro de tokens push como base de integración.
- [x] Configuración EAS para APK preview.
- [ ] Crear y configurar el proyecto Supabase del usuario.
- [ ] Integrar autenticación, escritura/lectura remota y sincronización en todas las pantallas.
- [ ] Desplegar Edge Function y validar notificaciones push entre dos móviles.
- [ ] Configurar proyecto EAS y compilar/probar APK en dispositivos reales.
