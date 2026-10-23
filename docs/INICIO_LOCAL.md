# Inicio local para presentar Safe Race
Preparación: 22–23 de octubre de 2026.

## Opción sencilla
1. En la carpeta SAFE_RACE haz doble clic en INICIAR_SAFE_RACE.bat.
2. El lanzador utiliza la versión de presentación ya compilada. Inicia la web y el evaluador en segundo plano; sus registros quedan en .local/web.log y .local/alerts.log.
3. Abre http://localhost:3000 en Chrome o Edge de escritorio. El servidor se limita a esta PC.
4. Revisa .local/alerts.log: debe mostrar evaluaciones recientes de eventos activos. Que la web abra no confirma que el evaluador esté conectado.
5. Mantén la PC encendida, con Internet y sin suspensión durante el ensayo. No inicies otro evaluador sobre la misma base.

Si ya utilizabas un evaluador manual, conserva solo uno. El lanzador puede identificar sus propios procesos; no detecta todos los que se iniciaron desde otras aplicaciones.

## Inicio manual, con terminales que puedes cerrar
Si ya hay una web abierta, no inicies otra sobre el mismo puerto.

En una terminal dentro de SAFE_RACE:
```powershell
npm run start -- --hostname localhost
```

En otra terminal de esa misma carpeta:
```powershell
npm run alerts:worker
```

Para detener estos procesos manuales, pulsa Ctrl+C en cada una de sus terminales. Para los procesos en segundo plano del lanzador, usa el Administrador de tareas identificando los comandos de esta carpeta, o reinicia la PC al terminar; no cierres procesos Node de otros programas.

## Preparar otra compilación después de editar el código
```powershell
npm run build -- --webpack
```
Después reinicia la web de presentación. El modo de desarrollo alternativo es:
```powershell
npm run dev -- --webpack --hostname localhost
```
El modo de desarrollo compila pantallas al abrirlas y puede tardar; para exponer utiliza la versión compilada.

## Alcance
El accesorio transmite directamente al receptor HTTPS de Supabase y puede usar otra red que la PC. La web local no se publica automáticamente. Otros equipos necesitan una dirección HTTPS accesible y autorizada, más la configuración de redirecciones de autenticación. El panel http://192.168.4.1 del accesorio sí funciona desde el teléfono sin publicar la web de la PC.

Docker Desktop solo es necesario si decides usar Supabase local; la demostración actual utiliza el proyecto remoto que ya recibió las posiciones del ESP32. No cambies .env.local a otra base por abrir Docker.

