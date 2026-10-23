# Safe Race · Manual de usuario
Edición: 22 de octubre de 2026

## 1. Cómo usar Safe Race

Safe Race permite organizar una carrera, identificar corredores y recibir ubicaciones y solicitudes de ayuda. Este manual corresponde a la interfaz preparada el 22 de octubre de 2026 y al firmware Safe Race 2.0.0 del ESP32-S3.

1. Para la demostración en campo, trabaja primero con una sola persona y un accesorio. Comprueba el recorrido completo antes de incorporar a los demás.
2. Utiliza cuentas individuales para que cada acción quede asociada a su responsable. Una persona puede entrar como organizador y como corredor con la misma cuenta; cambiar de vista no cambia sus permisos.
3. Lee el mensaje que aparece después de guardar. Solo una confirmación del servidor permite dar por realizada una inscripción, partida, envío de SOS o cierre.
4. Si una pantalla informa un error, conserva el mensaje y corrige la causa. Una pantalla sin datos y una consulta que falló son situaciones diferentes.

| Control | Uso y efecto |
|---|---|
| Inicio / logotipo | Vuelve al catálogo público de carreras. |
| Manual | Abre esta guía. Los enlaces de ayuda de cada pantalla llevan a su sección correspondiente. |
| Organizador / Corredor | Cambia la vista de trabajo de la misma cuenta. Las opciones dependen de sus permisos. |
| Salir | Cierra la sesión. Los cambios ya guardados permanecen en el servidor; no confíes en recuperar contraseñas o credenciales que se muestran una sola vez. |

- La hora que se muestra y se ingresa en la aplicación corresponde a Perú, UTC-5.
- No uses datos sensibles reales en una presentación abierta. La posición de una persona y sus credenciales deben compartirse únicamente con el equipo autorizado.

## 2. Preparación para la prueba del 23 de octubre

La configuración del accesorio desde la web requiere cargar una vez el firmware nuevo. La compilación no demuestra por sí sola la conexión USB ni el funcionamiento del portal en el accesorio físico.

1. En la carpeta SAFE_RACE de la PC, abre INICIAR_SAFE_RACE.bat si no tienes servicios ejecutándose. Después abre http://localhost:3000 en Chrome o Edge. Consulta docs/INICIO_LOCAL.md para el inicio manual.
2. El lanzador también inicia el evaluador periódico. Comprueba evaluaciones recientes en .local/alerts.log cuando haya eventos activos. Si ya utilizabas otro evaluador, conserva solo uno; tener el mapa abierto no lo sustituye.
3. Comprueba que Supabase y el receptor HTTPS de dispositivos están disponibles. En Dispositivos, una comunicación reciente confirma recepción en el servidor, aunque todavía no haya un punto GPS utilizable.
4. Carga SafeRaceGPS.ino del paquete actualizado en Arduino IDE, con la placa ESP32S3 Dev Module y el puerto que ya funcionó. Conserva las opciones USB de esa instalación. Después cierra el Monitor Serie antes de conectar desde la web.
5. Lleva alimentación USB estable o una batería con regulación apropiada, cable de datos, teléfono con datos móviles, antena GPS y acceso a una red personal de 2,4 GHz.
6. En campo, coloca la cara cerámica de la antena hacia el cielo, sin techo ni paredes cercanas. Espera una posición reciente y revisa incertidumbre, satélites y HDOP antes de iniciar.

| Control | Uso y efecto |
|---|---|
| Actualizar estado, en USB | Consulta directamente la placa; no confirma por sí solo Internet. |
| Actualizar, en el mapa | Solicita al servidor la información más reciente. |
| Evaluar alertas ahora | Ejecuta una evaluación puntual autorizada. El evaluador periódico debe seguir funcionando para la vigilancia continua. |

- Para una red universitaria con página de inicio de sesión o usuario institucional, usa un hotspot personal de 2,4 GHz con Internet. El formulario del accesorio admite redes personales con contraseña.
- El GPS puede obtener coordenadas sin Internet, pero necesita Internet para enviarlas a Safe Race. No uses este prototipo como único medio de comunicación ante una emergencia.

## 3. Cuenta, acceso y recuperación

Cada participante e integrante del equipo necesita una cuenta. Antes de solicitar una inscripción, debe completar su perfil.

1. En Inicio, pulsa Iniciar sesión si tienes cuenta o Crear cuenta para registrarte.
2. En registro, ingresa el correo, los datos solicitados y una contraseña; repítela exactamente en la confirmación. Revisa el correo de confirmación si la instalación lo exige.
3. Al entrar, completa el perfil si la aplicación lo solicita. Después se recupera la página a la que intentabas acceder.
4. Si olvidaste la contraseña, abre la opción de recuperación, ingresa tu correo y utiliza el enlace recibido. Define la contraseña nueva desde esa pantalla.
5. Si aparece un enlace vencido o inválido, solicita otro. Si la página vuelve al acceso, comprueba que la sesión no haya caducado.

| Control | Uso y efecto |
|---|---|
| Iniciar sesión | Valida el correo y la contraseña y abre la ruta de destino permitida. |
| Crear cuenta | Solicita el registro; una confirmación por correo puede ser necesaria antes de entrar. |
| Mostrar / ocultar contraseña | Cambia únicamente la visibilidad del texto. |
| Recuperar contraseña | Solicita el correo para restablecer la contraseña. El mensaje evita revelar si una cuenta existe. |
| Establecer nueva contraseña | Confirma la nueva contraseña desde una sesión de recuperación válida. |
| Olvidé mi contraseña | Abre la pantalla de recuperación. |
| Ya tengo cuenta | Regresa al acceso conservando el destino. |
| Continuar | En recuperación, abre la aplicación después de cambiar la contraseña. |

- No compartas la contraseña de una cuenta para que varias personas operen. Asigna un rol a cada integrante.
- La recuperación de correo depende de la configuración de autenticación y de las direcciones permitidas en Supabase.

## 4. Perfil y datos del corredor

Perfil reúne la información que permite identificar al participante y contactar a su persona de emergencia.

1. Abre Perfil desde la barra superior.
2. Completa nombres, apellidos, fecha de nacimiento, tipo y número de documento, teléfono y los datos del contacto de emergencia que aparecen en el formulario.
3. Pulsa Guardar perfil y espera la confirmación. Si regresaste desde una inscripción, continúa por el enlace de retorno.
4. Para incorporarte al equipo de organización, copia el identificador de usuario y entrégalo al propietario por un canal privado.

| Control | Uso y efecto |
|---|---|
| Guardar perfil | Guarda los campos en el servidor. Los borradores de información personal se limitan a la sesión del navegador. |
| Copiar identificador | Copia el identificador de la cuenta; el propietario lo usa en Equipo. |
| Volver | Regresa al destino indicado sin modificar los datos que aún no guardaste. |
| Descartar borrador | Restablece el formulario a los valores cargados y elimina el borrador local de esa pantalla. |

- Un borrador no equivale a un cambio guardado en la base de datos.
- Verifica el teléfono de emergencia antes de la prueba.

## 5. Organización y responsabilidades

La organización agrupa los eventos y a su equipo. Los permisos se comprueban también en el servidor.

1. Si no perteneces a una organización y vas a dirigir la prueba, abre la creación de organización desde el panel de organizador.
2. Ingresa el nombre solicitado y crea la organización. La cuenta que la crea queda como propietaria.
3. Entra en Eventos para preparar la carrera y en Equipo para incorporar compañeros.

| Control | Uso y efecto |
|---|---|
| Crear organización | Crea el espacio de trabajo y su propietario. |
| Eventos | Muestra los eventos accesibles a la cuenta. |
| Equipo | Administra membresías cuando eres propietario. |

- Propietario administra el equipo y el evento. Organizador administra el evento y sus participantes. Operador controla check-in, partida, llegada y retiro. Equipo de respuesta atiende alertas y consulta seguimiento.
- La aplicación puede ocultar botones para los que tu cuenta no tiene permiso; cambiar de pestaña no aumenta los permisos.

## 6. Equipo de organización

Solo el propietario puede incorporar usuarios, cambiar roles y quitar membresías.

1. Pide a cada compañero que cree su cuenta, complete Perfil y te facilite su identificador.
2. En Equipo, selecciona la organización adecuada y pega el identificador exacto del usuario.
3. Selecciona el rol de acuerdo con su responsabilidad. Revisa con especial cuidado Propietario y Organizador.
4. Marca la confirmación y pulsa Guardar integrante.
5. Para cambiar o quitar un integrante existente, introduce su identificador y el rol nuevo o Quitar de la organización. Debe permanecer al menos un propietario.

| Control | Uso y efecto |
|---|---|
| Rol que se asignará | Define los permisos. Quitar de la organización revoca esa membresía. |
| Casilla de confirmación | Obliga a revisar identificador y efecto antes de guardar. |
| Guardar integrante | Aplica la membresía o el cambio de rol en el servidor. |

- No pegues un correo en el campo del identificador; se utiliza el identificador que aparece en Perfil.
- Después de un cambio de rol, la persona puede necesitar actualizar la página para ver las nuevas opciones.

## 7. Lista de eventos

Eventos muestra las carreras de las organizaciones a las que tienes acceso.

1. Abre Eventos en la barra superior.
2. Revisa el nombre, lugar, fecha y estado de cada tarjeta antes de entrar.
3. Abre el evento que vas a operar. Su menú lateral conserva el contexto del evento mientras navegas.
4. Si no hay eventos, crea uno con una cuenta que tenga permisos para hacerlo.

| Control | Uso y efecto |
|---|---|
| Nuevo evento | Abre el formulario de preparación de una nueva carrera. |
| Abrir evento | Entra en el resumen de la carrera seleccionada. |
| Volver a eventos | Sale del contexto de una carrera y vuelve al listado. |

- No reutilices un evento finalizado para una demostración nueva. Crea otro con nombre y fecha claros.

## 8. Crear un evento

La creación establece la información general. El evento comienza en borrador y necesita una ruta válida antes de publicarse.

1. Pulsa Nuevo evento y selecciona la organización responsable.
2. Introduce un nombre reconocible, por ejemplo Prueba de campo universitaria 23 de octubre. La dirección pública de inscripción se genera al crear el evento.
3. Describe el objetivo y las condiciones de la prueba. Ingresa el lugar, la fecha y hora de inicio en hora de Perú y la distancia prevista en metros.
4. Pulsa Crear borrador y espera la confirmación. En Configuración podrás definir después el cupo y la ventana de inscripciones.
5. Abre Ruta para dibujar el recorrido. Luego revisa Configuración y publica desde Resumen.

| Control | Uso y efecto |
|---|---|
| Organización | Determina a qué equipo pertenece el evento. |
| Nombre del evento | Nombre de 5 a 150 caracteres visible para los participantes. |
| Lugar de encuentro | Punto de reunión; hasta 200 caracteres. |
| Distancia en metros | Longitud prevista del recorrido; el formulario exige al menos 100 metros. |
| Fecha y hora previstas en Perú | Inicio planificado, ingresado en UTC-5. |
| Descripción para los participantes | Explica punto de reunión, recorrido y condiciones. |
| Crear borrador | Guarda el evento y abre su panel. No lo publica. |
| Descartar borrador | Elimina la edición local recuperada sin borrar eventos. |

- 1000 metros equivalen a 1 kilómetro. Evita confundir metros con kilómetros.
- Dejar un borrador pendiente no publica la carrera.

## 9. Resumen y enlace público

Resumen reúne las cifras operativas y las acciones para avanzar por el ciclo de la carrera.

1. Verifica el estado, la ruta y los contadores de participantes y alertas.
2. Con una ruta guardada, publica el evento. Comparte el enlace de inscripción con quienes participarán.
3. Cuando estén preparados el equipo y los corredores, pon el evento En curso. Esto permite confirmar salidas, pero no inicia automáticamente a cada persona.
4. Al terminar, revisa que todas las participaciones aprobadas tengan Cierre seguro y que no existan alertas activas. Después finaliza el evento.

| Control | Uso y efecto |
|---|---|
| Publicar evento | Hace visible la carrera para inscripción cuando cumple los requisitos. |
| Poner en curso | Activa la operación del evento; requiere confirmación. |
| Finalizar evento | Cierra el evento cuando todos los participantes y alertas cumplen las condiciones. |
| Copiar enlace | Copia la dirección pública de inscripción. |
| Ver página de inscripción | Abre el formulario público de la carrera. |
| Mostrar QR del enlace | Muestra dentro de la página un QR que abre la inscripción; no es la credencial del corredor. |

- Si el enlace contiene localhost, solo abre la aplicación en esa PC. No sirve para que los compañeros entren desde sus propios teléfonos.
- Los cambios de estado se confirman en el servidor y pueden rechazarse cuando falta una condición.

## 10. Configuración: estados, cupos y alertas

La configuración controla el evento y las reglas del análisis. Ajustar estos límites no aumenta la precisión física del GPS.

1. Abre Configuración con una cuenta Propietario u Organizador.
2. Selecciona el estado correcto. Borrador prepara; Publicado e Inscripciones abiertas permiten la inscripción según la ventana; Preparado cierra la preparación; En curso permite la salida y seguimiento.
3. Define cupo máximo y apertura/cierre en hora de Perú. Las solicitudes pendientes también reservan cupo; una fecha vacía elimina ese límite.
4. Revisa las ocho reglas de la tabla inferior y pulsa Guardar configuración. Evita modificarlas durante una prueba sin comunicarlo al equipo. Si cambias a En curso, Finalizado o Cancelado, revisa y marca la confirmación adicional que aparece al intentar guardar.
5. Mantén Permitir simulaciones en No para la prueba física. Usa Sí únicamente en un evento separado de simulación.

| Control | Uso y efecto |
|---|---|
| Estado del evento | Controla las transiciones permitidas. Cancelado es definitivo. Finalizar requiere cierre seguro de todos y ausencia de alertas. |
| Tolerancia de ruta, metros | Margen a cada lado del recorrido; el motor considera además la incertidumbre de las posiciones. |
| Tiempo de desvío, segundos | Persistencia necesaria antes de generar Desvío de ruta. |
| Tiempo detenido, segundos | Ventana para analizar una posible detención prolongada. |
| Tiempo sin posición utilizable, segundos | Espera desde la partida o la última muestra de calidad utilizable. |
| Radio de detención, metros | Área usada para valorar si se permanece en la misma zona. |
| Intervalo máximo entre muestras, segundos | Un hueco mayor rompe la continuidad del análisis de desvío y detención. |
| Incertidumbre máxima utilizable, metros | Muestras por encima del umbral no sirven para decidir desvío o detención. |
| Antigüedad máxima de muestra, segundos | Descarta muestras demasiado antiguas del análisis actual. |
| Guardar configuración | Confirma los cambios y comprueba restricciones del servidor. |

- Usa límites razonables para el ensayo; una persona quieta durante una explicación puede generar una alerta de detención.
- Una posición puede mostrarse en el mapa y, por su incertidumbre, no ser utilizable para el motor.

## 11. Dibujar y guardar la ruta

La ruta es una secuencia ordenada de puntos. Se necesitan al menos dos; debe representar el recorrido que realmente harán los corredores.

1. Abre Ruta. Ubica la zona moviendo y acercando el mapa.
2. Si estás en el lugar, pulsa Centrar en mi ubicación aproximada y autoriza ubicación solo si lo deseas. Centrar no agrega un punto ni garantiza precisión.
3. Haz clic sobre el mapa para agregar los puntos en orden de salida a llegada. También puedes ingresar latitud y longitud manualmente.
4. Revisa numeración, línea, dirección del recorrido y tolerancia. Usa Deshacer para retirar el último punto.
5. Pulsa Guardar ruta. Si hay carrera en curso, lee y marca la confirmación del efecto sobre el análisis. Espera el mensaje del servidor.

| Control | Uso y efecto |
|---|---|
| + / − del mapa | Acerca o aleja; no modifica la ruta. |
| Centrar en mi ubicación aproximada | Mueve la vista a la ubicación que ofrece el navegador. |
| Agregar punto | Añade el punto ingresado después de validar los rangos. |
| Deshacer punto | Retira el último punto de la edición actual. |
| Descartar borrador | Recupera la ruta guardada en el servidor y elimina la edición local. |
| Guardar ruta | Crea una versión válida del recorrido en el servidor. |

- El mapa y el borrador pueden recuperarse al recargar en el mismo navegador y cuenta. Verifica siempre que el servidor haya confirmado Guardar ruta.
- Una ruta dibujada bajo otro lugar puede provocar desvíos falsos.

## 12. Inscripción de un corredor

La página pública explica el evento y permite solicitar la participación dentro de la ventana habilitada.

1. El organizador comparte el enlace público. El corredor lo abre e inicia sesión con su propia cuenta.
2. Completa Perfil si la aplicación lo solicita y vuelve al evento.
3. Revisa lugar, fecha y condiciones. Pulsa Solicitar inscripción y espera la confirmación.
4. La participación queda Pendiente hasta la revisión del organizador. En Mis inscripciones puedes consultar su evolución.
5. Si el cupo está completo, la ventana cerró o el evento no admite solicitudes, el servidor rechazará la operación. No se resuelve recargando repetidamente.

| Control | Uso y efecto |
|---|---|
| Iniciar sesión para inscribirme | Conserva la página de destino y solicita acceso. |
| Solicitar inscripción | Crea una solicitud para la cuenta actual; no implica aprobación automática. |
| Ver mi inscripción | Abre la participación ya registrada. |
| Mis inscripciones | Muestra las carreras asociadas a la cuenta del corredor. |

- Cada cuenta representa a una persona. El organizador no debe solicitar todas las inscripciones desde su propia cuenta.

## 13. Aprobar y revisar inscripciones

El organizador revisa solicitudes antes de entregar credenciales y asignar accesorios.

1. En el evento, entra en Inscripciones.
2. Identifica a la persona por sus datos y revisa el estado de su solicitud.
3. Pulsa Aprobar y generar QR para una solicitud pendiente. La aprobación y la credencial se crean juntas.
4. Si no corresponde aprobar, escribe el motivo requerido, marca la confirmación y pulsa Rechazar inscripción.
5. Para una inscripción aprobada, despliega la credencial dentro de la tarjeta y entrégasela al corredor por un canal adecuado.

| Control | Uso y efecto |
|---|---|
| Aprobar y generar QR | Aprueba la solicitud y crea la credencial activa de manera conjunta. |
| Ver credencial QR | Despliega el QR dentro de la misma página; no necesita una pestaña adicional. |
| Ocultar QR | Cierra el panel visual sin revocar el QR. |
| Rechazar inscripción | Registra el rechazo y su motivo después de confirmar. |
| Imprimir credencial | Prepara la credencial para impresión cuando se ofrece esa opción. |

- El código de corredor que empieza por P identifica a la persona, pero no sustituye al contenido del QR para registrar check-in o partida.
- La credencial de un accesorio que empieza por sr_ es distinta y no debe presentarse al escáner de corredores.

## 14. Credencial QR del corredor

El QR individual identifica una inscripción aprobada y sirve en el check-in y la salida.

1. El corredor entra en Mis inscripciones y abre Ver credencial QR dentro de su tarjeta o del detalle.
2. Comprueba que el nombre y el evento son correctos.
3. Presenta el QR al operador para check-in. Después vuelve a presentarlo si el operador necesita leerlo para registrar la salida.
4. Si imprimes o guardas una imagen del QR, mantenla privada. Una credencial revocada deja de ser válida aunque conserves su imagen.

| Control | Uso y efecto |
|---|---|
| Ver credencial / Mostrar QR | Muestra el QR activo dentro de la vista actual. |
| Ocultar QR | Oculta su imagen sin alterar la participación. |
| Imprimir | Abre el diálogo de impresión del navegador. |
| Ver participación | Abre estados, historial y acciones del corredor. |

- Hay tres QR diferentes: enlace público para inscribirse, credencial individual para el escáner y acceso a la red temporal del accesorio. Utiliza el correcto en cada paso.

## 15. Dispositivos: asignar y vincular el ESP32-S3

La asignación une una placa a un corredor aprobado. Las redes Wi-Fi y la credencial de transmisión se guardan en la memoria del accesorio.

1. Carga una vez el firmware SafeRaceGPS actualizado desde Arduino IDE. Abre la carpeta del programa y conserva config.h de forma privada. Después podrás gestionar redes y vinculación desde la aplicación.
2. En Dispositivos, selecciona al corredor aprobado e ingresa un nombre para el accesorio. Revisa la confirmación y genera la credencial.
3. Conecta la placa por un cable USB de datos a la PC y cierra el Monitor Serie. En Chrome o Edge abre el aplicativo en localhost o HTTPS.
4. En Desde la PC por USB, pulsa Conectar accesorio por USB y elige el puerto de la placa. Espera la lectura de su estado.
5. Abre Vincular una credencial de Safe Race al accesorio. Usa la credencial recién generada, o pega la que guardaste si aún sigue vigente. Pulsa Guardar vinculación en el accesorio.
6. Configura sus redes siguiendo la sección siguiente. Pulsa Actualizar recepción y comprueba Última comunicación en la lista. Actualizar estado lee la placa por USB; Actualizar recepción consulta el servidor. Revisa el mapa después de registrar la partida.

| Control | Uso y efecto |
|---|---|
| Generar credencial | Crea una credencial de transmisión. Reemplazar una anterior la revoca; se muestra una sola vez. |
| Mostrar / ocultar credencial | Cambia la visibilidad del secreto recién generado. |
| Copiar credencial | Copia el secreto para enviarlo a la placa o guardarlo privadamente. |
| Conectar accesorio por USB | Solicita elegir un puerto; no inicia una carrera. |
| Actualizar estado | Lee firmware, redes, Wi-Fi y vinculación directamente de la placa. |
| Guardar vinculación en el accesorio | Guarda credencial y receptor HTTPS en la memoria de la placa. |
| Desconectar USB | Libera el puerto de configuración. Si la placa conserva alimentación e Internet puede seguir transmitiendo. |
| Revocar accesorio | Invalida su credencial y vuelve al seguimiento por navegador para esa participación; requiere confirmación. |
| Actualizar recepción | Reconsulta las comunicaciones guardadas en el servidor sin liberar el USB. La lista también se actualiza automáticamente mientras la pestaña está visible. |

- Wi-Fi conectado confirma asociación a una red; Última comunicación confirma recepción en Safe Race; una posición reciente confirma además GPS y estado de carrera aptos. No son equivalentes.
- No se guardan las contraseñas del router en Supabase ni en los borradores del navegador.

## 16. Cambiar redes Wi-Fi desde la PC

El accesorio admite hasta cinco redes personales de 2,4 GHz y las intenta en el orden guardado. Funciona con la misma red de la PC, otra red o un hotspot con Internet.

1. En Dispositivos, conecta el accesorio por USB y mantén abierta la configuración.
2. Ingresa el nombre exacto de la red. Respeta mayúsculas, espacios y guiones. No agregues una G si el nombre no la contiene.
3. Introduce su contraseña de 8 a 63 bytes. Para una red guardada con el mismo nombre, deja la clave vacía para conservar la anterior.
4. Si quieres una alternativa, pulsa Agregar otra red y completa el nombre y la contraseña. Con Quitar red eliminas una entrada antes de guardar.
5. Pulsa Guardar redes en el accesorio. Espera la confirmación y, después de unos segundos, pulsa Actualizar estado.
6. Reinicia la placa para comprobar que recuerda la red. Esta comprobación física requiere tu intervención. Revisa también la recepción en Safe Race.

| Control | Uso y efecto |
|---|---|
| Agregar otra red | Añade una entrada hasta el máximo de cinco. |
| Quitar red | Elimina esa entrada de la lista que guardarás; debe quedar al menos una. |
| Guardar redes en el accesorio | Reemplaza la lista guardada, conservando las claves de las entradas indicadas. |
| Actualizar estado | Muestra si ya se conectó y qué dirección IP obtuvo. |

- Un SSID admite entre 1 y 31 bytes en este firmware; los caracteres con tilde pueden ocupar más de un byte.
- No se admiten redes solo de 5 GHz, portales de acceso ni autenticación institucional por usuario. La PC y el accesorio no necesitan compartir red si ambos pueden llegar al servidor remoto.

## 17. Cambiar una red desde el celular, sin USB

Antes de ir al campo, obtén y guarda una vez la clave de configuración local mediante USB. No confundas esa clave con la del router.

1. Con el accesorio conectado por USB, abre Desde el celular y pulsa Activar configuración para celular.
2. Pulsa Mostrar clave y QR de acceso. Guarda privadamente el nombre SafeRace y su clave. La transmisión se pausa mientras ese panel está activo.
3. En el campo, con la placa ya encendida, mantén BOOT durante tres segundos y suelta. No mantengas BOOT al encender porque entra en modo de carga.
4. En el teléfono, abre los ajustes Wi-Fi y conéctate a la red SafeRace del accesorio utilizando la clave guardada. Si indica Sin Internet, elige permanecer conectado.
5. Abre http://192.168.4.1 en el navegador del teléfono. Escribe el nombre exacto del router o hotspot de 2,4 GHz y su contraseña.
6. Pulsa Guardar red y volver a conectar. El accesorio añade o actualiza esa red conservando las otras; después cierra el panel e intenta conectarse.
7. Vuelve a conectar el teléfono a Internet. Comprueba Última comunicación y el mapa desde un equipo que pueda abrir Safe Race.

| Control | Uso y efecto |
|---|---|
| Activar configuración para celular | Abre una red temporal protegida durante diez minutos y pausa envíos. |
| Mostrar clave y QR de acceso | Muestra la clave privada y un QR que ayuda a unirse a esa red temporal. |
| Ocultar clave y QR | Vuelve a ocultar los datos de acceso. |
| Cerrar configuración local | Solicita cerrar el panel y retomar las redes guardadas. |
| Guardar red y volver a conectar, en el teléfono | Guarda la red personal ingresada y termina la configuración local. |

- La página local pertenece al accesorio: no es la página web de Safe Race y no necesita Internet para configurarse.
- Si el teléfono también entrega el hotspot, puede no permitir simultáneamente unirse a la red del accesorio. Utiliza otro teléfono para configurar o prepara la red por USB antes de salir.
- Sin la clave local guardada no podrás entrar al panel protegido en campo; vuelve a obtenerla por USB antes de la presentación.

## 18. Check-in y partida con el escáner

Leer un QR prepara una credencial. La operación ocurre únicamente al pulsar y confirmar el botón correspondiente.

1. El operador abre Escáner dentro del evento correcto.
2. Pulsa Activar cámara y concede permiso si deseas usarla. Presenta el QR individual del corredor hasta que aparezca Lectura preparada.
3. Como alternativa, pulsa Leer QR de una imagen y selecciona una imagen completa y nítida de menos de 10 MB; también puedes pegar su contenido.
4. Pulsa Registrar check-in para confirmar presencia. Revisa la respuesta del servidor.
5. Cuando el evento esté En curso y el corredor vaya a salir, marca la casilla de confirmación y pulsa Confirmar partida.
6. Comprueba En carrera en las vistas del corredor y del organizador. Pulsa Limpiar lectura antes de pasar a la persona siguiente.

| Control | Uso y efecto |
|---|---|
| Activar cámara | Abre el lector con permiso del navegador. Necesita HTTPS o localhost. |
| Detener cámara | Cierra la captura sin modificar registros. |
| Leer QR de una imagen | Decodifica un archivo local, sin registrar por sí solo una acción. |
| Limpiar lectura | Borra el contenido preparado. |
| Registrar check-in | Registra presencia con validación del servidor. |
| Confirmar partida | Pasa al corredor a En carrera cuando corresponde; no se confunde con check-in. |

- No escanees el QR público de inscripción ni el QR del Wi-Fi del accesorio.
- Un intento con credencial inválida o del evento equivocado puede quedar auditado y no cambia el estado del corredor.

## 19. Mis inscripciones y detalle del corredor

El panel del corredor muestra sus propias participaciones, estados e historial.

1. Abre Corredor y después Mis inscripciones.
2. En la tarjeta correcta, consulta si la solicitud está pendiente, aprobada o rechazada.
3. Abre el detalle para ver el historial de aprobación, check-in, salida, retiro, llegada y cierre.
4. Si vas a abandonar la prueba, contacta al equipo. Registra el retiro con un motivo si tu pantalla ofrece esa acción y confirma su efecto.
5. Abre Seguimiento y SOS para consultar la recepción de posiciones y pedir ayuda si lo necesitas.

| Control | Uso y efecto |
|---|---|
| Ver participación | Abre el detalle y su historial cronológico. |
| Ver credencial QR | Despliega la credencial activa de una aprobación. |
| Seguimiento y SOS | Abre la pantalla de transmisión y solicitud de ayuda. |
| Registrar retiro | Registra un retiro inmediato después de motivo y confirmación; no es una solicitud pendiente. |

- Llegada o retiro no significan Cierre seguro. El organizador debe revisar al participante y sus alertas antes del cierre final.

## 20. Seguimiento y SOS

Una participación utiliza el GPS del navegador o un accesorio ESP32 asignado. La pantalla indica la fuente y la última confirmación guardada.

1. Comprueba que tu inscripción esté aprobada, el evento En curso y tu partida registrada.
2. Si la fuente es GPS del navegador, mantén abierta esta pantalla y permite ubicación. Usa HTTPS o localhost. El navegador puede limitar la transmisión en segundo plano.
3. Si la fuente es ESP32, la placa transmite independientemente de la página mientras tenga alimentación, Internet, credencial vigente y condiciones válidas de carrera.
4. Revisa la fecha de la última posición confirmada; una recarga recupera el último dato guardado y no simula una transmisión nueva.
5. Para pedir ayuda, explica lo ocurrido en las notas y pulsa el botón SOS. Puede enviarse sin posición GPS, pero requiere conexión al servidor.
6. Espera la confirmación real del SOS. Si falla o no hay Internet, comunícate directamente con el equipo por llamada u otro medio disponible.

| Control | Uso y efecto |
|---|---|
| Enviar SOS / Solicitar ayuda | Solicita ayuda al servidor con la posición disponible o sin GPS. |
| Notas del SOS | Permite explicar ubicación aproximada, condición o necesidad de asistencia. |
| Volver a la participación | Regresa al detalle sin borrar los registros guardados. |

- No utilices el SOS real para un ensayo sin avisar previamente al equipo. Al probarlo, el responsable debe resolver y documentar la alerta.
- La transmisión normal se detiene en los estados finales. Una posición anterior se conserva como antecedente, no como ubicación actual.

## 21. Mapa en vivo y calidad del GPS

El mapa combina el censo de corredores con la última posición conocida. Reciente describe la edad de la muestra; no demuestra precisión.

1. Abre Mapa en vivo y revisa los contadores. La lista incluye a los corredores aprobados aunque no tengan GPS.
2. Usa Actualizar seguimiento si necesitas una consulta inmediata. La pantalla también se actualiza periódicamente y recibe cambios en tiempo real.
3. Pulsa Centrar participantes para encuadrar los puntos disponibles. Mover el mapa solo cambia tu vista.
4. Pulsa un marcador para ver nombre, estado, fuente, fecha, incertidumbre, satélites y HDOP.
5. Revisa la tabla cuando un corredor no aparece en el mapa o tiene una posición antigua. Un punto antiguo conserva la última ubicación conocida.
6. Si la incertidumbre es alta, mejora la vista al cielo y espera; verifica alimentación y antena. No reduzcas un número manualmente para que parezca más preciso.

| Control | Uso y efecto |
|---|---|
| Actualizar seguimiento | Recarga participantes, posiciones, alertas y ruta desde el servidor. |
| Centrar participantes | Encuadra las ubicaciones disponibles. |
| Mostrar círculos de incertidumbre | Muestra u oculta la estimación de incertidumbre; no altera posiciones ni calidad. |
| Marcador de corredor | Abre su ficha en el mapa. |
| + / − | Cambia la escala del mapa. |

- Verde indica buena estimación, azul moderada y naranja alta o desconocida. Gris indica posición antigua; un borde rojo señala alerta activa.
- La incertidumbre se muestra en metros solo si el sensor o fuente la informa. HDOP es un indicador sin unidades y no equivale directamente a metros.
- Un círculo de incertidumbre es una estimación del sensor, no un límite garantizado. Las paredes, techos y reflejos de señal pueden desplazar mucho la posición.

## 22. Atender y cerrar alertas

Las alertas separan el registro del incidente de las acciones del equipo. Debe quedar claro quién atiende y cómo se resolvió.

1. Abre Alertas y revisa corredor, tipo, estado y cronología.
2. Reconoce la alerta para indicar que el equipo la vio.
3. Asigna un responsable. Un integrante del equipo de respuesta debe asignarse a sí mismo antes de iniciar o resolver la atención.
4. Inicia la atención y coordina con el corredor o el personal de campo por el medio disponible.
5. Al terminar, describe qué ocurrió y qué comprobaste. Marca la confirmación y resuelve la alerta.
6. Revisa si el motor volvió a generar una alerta porque la condición persiste. Resolver un registro no corrige por sí solo el problema físico.

| Control | Uso y efecto |
|---|---|
| Evaluar alertas ahora | Propietario u organizador solicita una evaluación puntual; no sustituye al evaluador continuo. |
| Reconocer | Registra que se tomó conocimiento del incidente. |
| Asignar | Vincula la atención al responsable seleccionado. |
| Iniciar atención | Registra que comenzó la respuesta. |
| Resolver alerta | Cierra la alerta con notas y confirmación, según permisos y estado. |
| Historial / cronología | Muestra acciones, notas, fechas y responsables. |

- SOS procede de una solicitud de ayuda. Desvío requiere persistencia fuera del margen con calidad utilizable. Detención requiere una ventana de muestras; Sin posición utilizable se cuenta desde la partida o última muestra útil.
- Mantener una pestaña abierta no ejecuta por sí solo la vigilancia continua. Comprueba que el evaluador periódico esté funcionando.

## 23. Llegadas, retiros y cierre seguro

El cierre de una carrera exige registrar lo ocurrido y comprobar que cada persona terminó la operación de forma controlada.

1. En Llegadas y retiros identifica a cada corredor.
2. Si llegó a la meta estando En carrera, comprueba su presencia y pulsa Confirmar llegada.
3. Si abandonó, escribe motivo y punto del retiro, marca la comprobación y pulsa Registrar retiro.
4. El organizador revisa las alertas y coordina la atención pendiente antes del cierre.
5. Para un participante Finalizado o Retirado, escribe la comprobación realizada y pulsa Confirmar cierre seguro.
6. Regresa al Resumen y finaliza el evento cuando todos estén cerrados y no haya alertas activas.

| Control | Uso y efecto |
|---|---|
| Confirmar llegada | Registra la meta; requiere comprobar físicamente la llegada. |
| Registrar retiro | Registra el abandono con motivo. No equivale a llegada. |
| Confirmar cierre seguro | Solo propietario u organizador, sin alertas activas y con estado previo válido. |
| Finalizar evento, en Resumen | Cierra la carrera después de cumplir las condiciones globales. |

- Cierre seguro es una comprobación operativa registrada por el equipo; no es un diagnóstico médico.
- No marques llegada para eliminar una alerta. Atiende el incidente y deja la trazabilidad correspondiente.

## 24. Demostración simulada

La simulación se usa en un evento separado y claramente marcado. No debe mezclarse con la prueba física de los accesorios.

1. Crea un evento para simulación, guarda una ruta y habilita Permitir simulaciones en Configuración. La instalación debe tener ENABLE_DEMO activo.
2. Aprueba corredores, registra su check-in y partida, y deja el evento En curso. La simulación requiere participantes con fuente de seguimiento del navegador, no accesorios ESP32 asignados.
3. Abre Demostración. Revisa las condiciones que muestra la pantalla y selecciona los modos disponibles.
4. Inicia la simulación solo cuando el equipo sepa que los datos no proceden de personas en campo.
5. Observa el mapa y, con el evaluador funcionando, las alertas. Detén la simulación antes de salir de esta pantalla.

| Control | Uso y efecto |
|---|---|
| Recorrido normal | Genera posiciones a lo largo de la ruta guardada. |
| Desvío | Genera posiciones fuera del recorrido para evaluar la regla de desvío. |
| Detención | Mantiene posiciones en una zona para evaluar la detención. |
| Sin GPS | Interrumpe muestras; la alerta depende del tiempo configurado. |
| Iniciar simulación | Comienza los envíos de demostración autorizados. |
| Detener simulación | Interrumpe nuevos envíos, sin borrar los datos ya guardados. |

- Si la pantalla informa una condición pendiente, resuélvela antes de empezar. No habilites simulación sobre una carrera real para eludir restricciones.

## 25. Guion para la prueba completa en campo

Distribuye responsabilidades: una persona organiza, otra opera salida y llegada, otra atiende alertas y cada corredor usa su propia cuenta.

1. Preparación: verifica servidor web, Supabase, evaluador continuo, energía, hotspot personal e instalación del firmware 2.0.0. Obtén la clave local del accesorio antes de salir.
2. Evento: crea una carrera nueva con fecha correcta, dibuja una ruta corta y segura, revisa reglas y publica.
3. Participantes: cada compañero se registra y solicita inscripción. El organizador aprueba y comprueba los QR individuales.
4. Accesorio: asigna la placa al corredor correcto, guarda su nueva credencial y configura router u hotspot desde USB o el panel local del celular.
5. GPS: al aire libre, espera una posición válida. Registra check-in, pon el evento En curso y confirma la partida real.
6. Seguimiento: camina el recorrido y observa desde la PC. Verifica fecha reciente y calidad. Recarga una pantalla para comprobar que recupera el estado guardado.
7. Incidente acordado: ensaya un SOS con aviso previo al equipo; reconoce, asigna, atiende y resuelve con notas. No generes una falsa emergencia fuera del grupo.
8. Cierre: confirma llegada o retiro de todos, resuelve alertas, registra cierre seguro y finaliza el evento.
9. Evidencia: anota duración, red usada, tiempo hasta primera posición, incertidumbre observada, interrupciones y resultados. Identifica el evento para no confundirlo con una prueba posterior.

| Control | Uso y efecto |
|---|---|
| Guardar / Confirmar | Espera siempre el acuse del servidor antes de pasar al paso siguiente. |
| Actualizar | Reconsulta cuando necesites comprobar el efecto desde otra cuenta. |
| Manual | Consulta los pasos sin improvisar cambios de estados. |

- Prueba primero un accesorio y un corredor de principio a fin. La prueba en campo no debe presentarse como una validación de seguridad o precisión que todavía no se haya realizado.

## 26. Acceso desde otros equipos y persistencia

Los datos guardados se conservan en Supabase. Los borradores y la vista del mapa pertenecen al navegador y a la cuenta que los creó.

1. En la PC del servidor abre localhost. En otro teléfono, localhost apunta al propio teléfono, no a esa PC.
2. Para que varias personas abran el aplicativo en sus teléfonos, prepara una dirección HTTPS accesible y configura las direcciones de autenticación correspondientes. Tener ESP32 conectado al servidor remoto no publica la web local.
3. Un acceso por dirección IP de la red puede requerir configuración de red; además, cámara, geolocalización y USB suelen exigir un contexto seguro. No lo presentes como equivalente a HTTPS.
4. Al recargar una ruta protegida, la sesión válida debe conservar el destino. Si expiró, vuelve a iniciar sesión y regresa al enlace solicitado.
5. Los formularios compatibles recuperan borradores en ese navegador. Un mensaje de Borrador guardado no significa que el servidor haya aceptado la operación.
6. Una credencial generada una sola vez, contraseñas Wi-Fi escritas y una conexión USB abierta no se restauran tras recargar. Guarda lo necesario privadamente y vuelve a conectar la placa.

| Control | Uso y efecto |
|---|---|
| Descartar borrador | Elimina la edición local de esa pantalla y recupera su base cargada. |
| Salir | Cierra la sesión y separa los datos del siguiente usuario. |
| Volver a iniciar sesión | Recupera el acceso cuando la sesión expiró. |

- El cambio de red del ESP32 funciona con cualquier red personal compatible que tenga salida al receptor HTTPS. La PC puede usar otra red.
- La hora mostrada se fija a Perú para evitar diferencias entre navegadores al preparar el evento.

## 27. Resolver problemas frecuentes

Distingue alimentación, recepción GPS, conexión Wi-Fi y recepción en Safe Race. Corregir una capa no confirma automáticamente las demás.

1. USB no aparece: usa un cable de datos, cierra Monitor Serie y otras aplicaciones que ocupen el puerto, abre Chrome o Edge de escritorio en localhost o HTTPS y selecciona la placa correcta.
2. USB sin respuesta: comprueba que cargaste el firmware 2.0.0 de este paquete. Reabre el puerto y espera el reinicio de la placa.
3. Red no visible o no conecta: verifica nombre exacto, banda de 2,4 GHz, contraseña personal, alcance y ausencia de portal cautivo. Prueba un hotspot compatible.
4. Wi-Fi conectado sin comunicación: verifica Internet, credencial vigente, receptor HTTPS y hora/TLS del accesorio. Revisa el mensaje del Monitor Serie liberando primero el USB de la web.
5. Comunicación reciente sin punto: verifica GPS válido, estado En curso, inscripción aprobada, partida registrada y accesorio vinculado al corredor correcto.
6. Punto desplazado: coloca la antena hacia cielo abierto, revisa conector y alimentación y espera estabilización. Observa incertidumbre y no confundas HDOP con metros.
7. Sin alertas automáticas: comprueba el evaluador continuo, estado de carrera, ventanas temporales y calidad de muestras. Una evaluación puntual no reemplaza su ejecución periódica.
8. No permite cierre seguro: revisa que haya llegada o retiro y que no queden alertas activas. No alteres la base manualmente para saltar esta validación.

| Control | Uso y efecto |
|---|---|
| Actualizar estado | Sirve para diagnosticar la placa por USB. |
| Actualizar mapa | Sirve para consultar lo que el servidor realmente tiene guardado. |
| Intentar de nuevo, en una pantalla de error | Repite la carga; no garantiza que la causa se haya corregido. |
| Volver / Inicio | Permite salir de una vista inválida sin modificar registros. |

- Si necesitas ayuda, comparte el mensaje de error y el paso donde ocurrió, ocultando contraseñas, tokens y datos de identificación.

## 28. Borrar las pruebas anteriores y preparar otra

Se entrega un archivo SQL específico para las dos pruebas identificadas. No se ejecutó ninguna eliminación durante esta preparación.

1. Apaga los accesorios o detén sus envíos y avisa al equipo. Exporta los resultados que quieras conservar antes de borrar.
2. Abre el archivo LIMPIAR_PRUEBAS_ANTERIORES.sql entregado con el proyecto. Revisa los dos nombres e identificadores incluidos; no los sustituyas por una selección de toda la base.
3. En Supabase, abre SQL Editor y ejecuta primero el archivo con v_ejecutar = false. Revisa la tabla de vista previa y las notificaciones: ese modo no elimina registros.
4. Solo si deseas borrar esas dos carreras y su información relacionada, cambia v_ejecutar a true e ingresa la frase exacta de confirmación indicada en el archivo. Ejecuta el archivo completo.
5. Actualiza Eventos. Las cuentas, perfiles, organizaciones y equipo permanecen. Las dos carreras eliminadas, sus inscripciones, recorridos, QR, GPS, alertas y accesorios vinculados desaparecen.
6. Crea una carrera nueva para el ensayo. Genera otra credencial de accesorio para la nueva inscripción y guárdala por USB. Las redes guardadas dentro del ESP32 permanecen.

| Control | Uso y efecto |
|---|---|
| v_ejecutar = false | Modo predeterminado de vista previa, sin borrado. |
| v_ejecutar = true + frase de confirmación | Autoriza eliminar únicamente los dos eventos identificados y sus registros dependientes. |
| Run / Ejecutar, en SQL Editor | Ejecuta el texto que hayas revisado. No ejecutes solo un fragmento del bloque. |

- El borrado es permanente si no conservaste una copia. El archivo no borra cuentas, perfiles, organizaciones ni membresías.
- Este archivo no es una migración necesaria para el nuevo Wi-Fi: es una limpieza opcional de datos de prueba.
