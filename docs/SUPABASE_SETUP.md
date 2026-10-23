# Configuración de Supabase — Safe Race
Actualizado: 22 de octubre de 2026.

## Estado
La implementación base se comprobó en PostgreSQL 17 temporal. Posteriormente el usuario configuró el receptor remoto y observó posiciones ESP32 en el mapa. No vuelvas a aplicar migraciones solo por actualizar la interfaz o el Wi-Fi: primero revisa el historial real. Instalar Docker no sustituye la base remota configurada en .env.local.

La actualización de presentación y configuración USB/celular del 22 de octubre no agrega migraciones. La limpieza de datos entregada es opcional, independiente y no se ejecutó.

## 1. Base de datos existente del usuario
Antes de aplicar, conserva un respaldo/exportación del proyecto. En el SQL Editor del proyecto correcto ejecuta, por separado y en este orden:
1. supabase/migrations/004_authoritative_operations.sql
2. supabase/migrations/005_devices_and_remote_ingestion.sql

004 funciona después de 001+002 y también después de la antigua 003. Está verificado en ambas secuencias. No vuelvas a ejecutar 001/002 en una base existente. No apliques 003 como paso intermedio: sus operaciones fueron reemplazadas. 004 y 005 son transacciones y no borran los datos operativos existentes.

En un proyecto completamente nuevo: 001, 002, 004, 005. Si se utiliza un gestor de migraciones, registra la 003 como omitida/sustituida en ese entorno; no uses db push sin revisar antes el historial.

004 bloquea las escrituras directas desde sesiones normales; usa la aplicación actualizada al aplicar el SQL. Si aparece un error, conserva el mensaje y detente: no desactives RLS para evitarlo.

## 2. Receptor público HTTPS para accesorios
La carpeta de la función es supabase/functions/device-positions y su módulo compartido está en supabase/functions/_shared/device-handler.ts. Conserva ambas carpetas.

Desde la carpeta del aplicativo con Supabase CLI instalado:
```powershell
npx supabase login
npx supabase functions deploy device-positions --project-ref tsevslfejuitwtbchwxi --no-verify-jwt
```
Estos comandos son instrucciones para el usuario; no se ejecutaron contra el proyecto remoto.

La función utiliza SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY del entorno de Supabase. La clave de servicio permanece en el servidor. verify_jwt=false es intencional: el accesorio no es una sesión de usuario. El código exige Authorization: Bearer sr_... y verifica el hash contra un dispositivo habilitado; una solicitud sin credencial obtiene 401.

Dirección prevista:
https://tsevslfejuitwtbchwxi.supabase.co/functions/v1/device-positions

GET debe devolver el nombre del servicio. Ese GET solo comprueba que la función responde; no demuestra que las migraciones ni las credenciales estén listas. POST sin credencial debe devolver 401. Después se debe probar una credencial real del dispositivo.

## 3. Configuración de la web local
Conserva las tres variables Supabase existentes en .env.local. Añade, si faltan:
- NEXT_PUBLIC_SITE_URL=http://localhost:3000 (o el origen real utilizado).
- ALERTS_WORKER_SECRET: secreto aleatorio de servidor, si se invoca el evaluador por HTTP.
- ENABLE_DEMO=false; activa true únicamente para una demostración controlada.

No pongas SUPABASE_SERVICE_ROLE_KEY ni la contraseña de una persona en el firmware.
Reinicia el servidor de Next después de cambiar variables.

## 4. Autenticación
En Authentication > URL Configuration configura el Site URL y las URL de redirección de la web:
- http://localhost:3000/auth/callback
- http://localhost:3000/auth/confirm
- El mismo par con 127.0.0.1 si utilizas esa dirección.
- Los orígenes HTTPS adicionales que efectivamente uses para la web.

El registro guarda los datos de perfil en metadatos de Auth; el disparador de 004 crea el perfil incluso con confirmación de correo activada. Completa los datos pendientes en /profile.
Prueba correo de confirmación y recuperación reales después de configurar las URL. Las pruebas SQL no envían correos.

## 5. Realtime y proceso de alertas
004 agrega gps_positions, alerts y registrations a supabase_realtime si esa publicación existe. Comprueba esas tres tablas en Realtime. La web también recupera instantáneas cada 10 s y al reconectar.
Ejecuta de forma continua:
```powershell
npm run alerts:worker
```
El worker sigue evaluando con los paneles cerrados mientras la PC y el proceso estén encendidos y conectados. El receptor Edge acepta GPS aunque la web esté cerrada, pero por ahora el worker se ejecuta en la PC. Para evaluar con la PC apagada se requiere desplegar/programar también el evaluador; eso no está desplegado en esta entrega.

## 6. Primera prueba
Sigue docs/ESP32_GUIDE.md. Utiliza un evento dedicado y una ruta en el lugar real de prueba. La ruta de la demo antigua no coincide con el lugar del GPS del usuario.

## Referencias oficiales
- [Supabase: autenticación de funciones](https://supabase.com/docs/guides/functions/auth)
- [Supabase: despliegue de funciones](https://supabase.com/docs/guides/functions/deploy)
- [Supabase: autenticación del lado del servidor](https://supabase.com/docs/guides/auth/server-side/creating-a-client)
