# Safe Race
Aplicación de seguimiento y gestión de carreras con Next.js 16, Supabase y un accesorio ESP32-S3 + NEO-6M.
Actualización de implementación: 22 de octubre de 2026.

## Empezar
1. Instala dependencias con npm ci (Node 22).
2. Conserva/configura .env.local a partir de .env.example.
3. Actualiza la base y despliega el receptor siguiendo [SUPABASE_SETUP](docs/SUPABASE_SETUP.md).
4. Ejecuta npm run dev. El modo de producción utiliza npm run build y npm start.
5. Ejecuta npm run alerts:worker en otra terminal. No depende de una pestaña del navegador.
6. Sigue [ESP32_GUIDE](docs/ESP32_GUIDE.md) para el accesorio.

## Uso
Crea cuenta, completa Perfil y contacto de emergencia. El propietario crea la organización y asigna roles en Equipo. Crea un evento, guarda una ruta real, configura cupos/fechas y publícalo. El participante solicita inscripción; la organización aprueba y se genera el QR atómicamente. El operador confirma check-in y partida de forma explícita.
El mapa conserva todo el censo aprobado. Las alertas se atienden con responsable, notas e historial. Llegada/retiro y cierre SAFE son operaciones distintas.

## Redes
PC y ESP32 pueden usar la misma Wi-Fi, redes distintas o hotspot con Internet. El ESP32 envía al receptor HTTPS de Supabase con una credencial revocable propia. El sitio web puede seguir ejecutándose localmente. El GPS no aporta conectividad celular. Para GPS/cámara del navegador en un teléfono se necesita un origen HTTPS válido; abrir la IP HTTP de la PC puede impedir esos permisos.

## Comprobaciones
- npm run typecheck
- npm run lint
- npm run test
- npm run build
- npm run test:db: solo en el contenedor PostgreSQL desechable descrito en docs/TEST_RESULTS.md.

Consulta [CORRECTION_REPORT](docs/CORRECTION_REPORT.md), [TEST_RESULTS](docs/TEST_RESULTS.md) y [PLAN](docs/PLAN.md). Las pruebas locales no equivalen a un despliegue remoto ni a una prueba física completa.

## Demostración
ENABLE_DEMO=false por defecto. La demostración requiere evento is_demo y permiso de propietario/organizador. El seed requiere DEMO_SEED_PASSWORD, no modifica contraseñas existentes y deja un evento en borrador para dibujar la ruta real. El reinicio es una transacción limitada al event_id explícito, con previsualización por defecto y confirmación adicional para ejecutar.

## Entrega local
Los cambios se prepararon con respaldo del código previo. No se publica en GitHub ni se modifica Supabase remoto automáticamente.

## Preparación de la exposición · 22 de octubre
- [Manual web](http://localhost:3000/manual) y PDF en public/manual/Manual_Usuario_Safe_Race.pdf. La fuente compartida es src/content/manual.json.
- Configuración de hasta cinco redes personales desde Dispositivos por USB; panel local protegido para celular activado con BOOT 3 s. Requiere cargar el firmware2.0.0 una vez. Las redes y la vinculación quedan en NVS, no en Supabase.
- [Inicio local](docs/INICIO_LOCAL.md): INICIAR_SAFE_RACE.bat o web y evaluador en terminales separadas.
- [Limpieza opcional](docs/LIMPIAR_PRUEBAS_ANTERIORES.sql): únicamente los dos eventos de pruebas identificados, vista previa por defecto. No ejecutada.
- Nuevas pantallas en español, cifras y errores explícitos, calidad GPS separada de antigüedad, confirmaciones en operaciones críticas y ayuda contextual.
- Estas funciones no requieren una migración SQL nueva. No sustituyen la validación física del accesorio ni publican automáticamente la web local.
