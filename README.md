# Taller CMP · Tablero

Tablero y registro de órdenes de trabajo del taller (Planta CEVIL / YB). Es una página estática en GitHub Pages y usa un Apps Script vinculado a la planilla **Taller CMP**. **Al abrirla se entra directamente en modo lector, sin sesión.** Quien necesite registrar trabajos, gestionar OT o administrar toca **Ingresar** (arriba a la derecha) y sus funciones extra aparecen según sus permisos.

## Roles (editables desde Admin › Roles y permisos)
| Rol | Por defecto |
|---|---|
| **Lector / sin sesión** | Resumen y Equipo y máquinas. Los nombres de operarios llegan anonimizados («Operario A»…) y sin el detalle de los avances |
| **Operario** | Lo mismo que el lector + **Mi trabajo** (cronómetro y su propio avance) |
| **Encargado de matricería y taller** | Todo lo de lectura con nombres reales, **Registros**, **Órdenes** (pre-OT), avance de cualquier operario, cerrar y crear OT, **informes** (PDF y correo), **catálogos** y auditoría |
| **Administrador** | Todo, incluida la gestión de usuarios y permisos |

A cada usuario se le pueden **dar o quitar permisos puntuales** sin cambiarle el rol. Los informes solo están disponibles para el administrador y el encargado: el servidor los bloquea para cualquier otro rol aunque se intenten otorgar.

## Mi trabajo: cronómetro y modo sin conexión
- **Cronómetro de tarea**: el operario elige la OT y la máquina y toca *Iniciar*. *Pausa / parada* pide el motivo y qué hizo, y genera el registro del tramo. *Reanudar* abre un tramo nuevo, *Cambiar de OT* cierra el actual y arranca otro, y *Finalizar* cierra el día. El estado se guarda en el celular, así que sobrevive a recargas y a que se apague la pantalla.
- **Sin conexión**: los tramos quedan en una cola local y se envían solos cuando vuelve la señal (aviso «Pendientes» en el encabezado). Cada envío lleva un ID único y el servidor descarta los duplicados, así que reintentar nunca duplica registros. La app abre sin red con la última copia de los datos y se puede instalar como app desde el navegador del celular.
- Los tiempos entre tramos (pausas) quedan registrados de forma natural, lo que permite medir el tiempo perdido por motivo.

## Órdenes y pre-OT
En la pestaña **Órdenes** se puede precargar una OT con cualquier dato (solo la descripción es obligatoria). El código se genera cuando están la **fecha programada, el solicitante, el tipo y el lugar**. Hasta entonces queda como *pre-OT* en la lista «Pre-OT para completar». Los códigos ya generados nunca cambian.

**Máquina/equipo** y **pieza** se autocompletan desde la base validada (`_Equipos`: equipo + sector), con flecha para ver la lista completa. Si lo que se escribe se parece a algo existente, la app avisa «¿Quisiste decir…?». Un equipo nuevo se agrega a la base con su sector.

## Catálogos (Admin › Catálogos · administrador y encargado)
Matriz de competencias editable, máquinas (alta, cambio de nombre y baja si no tienen registros), operarios (alta y cambio de nombre), motivos de parada (alta, edición de nombre y tipo, baja si no se usan) y listas desplegables de Sector y Lugar. **Renombrar actualiza todo el historial.** La hoja `Maquinas` se sigue armando sola desde la fila 4 de `Operarios`.

## Seguridad
- Las claves se guardan con sal y hash (HMAC-SHA256 iterado) en la hoja oculta `_Usuarios`. Nunca se guardan en texto.
- La sesión es un token firmado que dura 12 h. Si se cambia la clave o se desactiva al usuario, el token deja de valer al instante.
- Después de 5 intentos fallidos, el usuario se bloquea 15 minutos.
- **Todo se valida en el servidor**: permisos, fechas, horarios, máquinas, motivos y que la OT exista. Si un usuario no tiene permiso para ver datos del personal, los nombres de operarios ni siquiera se envían a su navegador.
- Cada escritura usa `LockService` y queda registrada en la hoja oculta `_Auditoria`.
- Los usuarios **no tocan la planilla**: el script escribe por ellos con los permisos del dueño.

## Puesta en marcha
1. En la planilla, abrí *Extensiones › Apps Script* y agregá un archivo `Code.gs` con el contenido de `apps-script/Code.gs`.
2. **Recomendado:** reemplazá tu `Código.gs` por `apps-script/Codigo-OT-corregido.gs` (ver más abajo).
3. En *Configuración del proyecto*, confirmá que la zona horaria sea `America/Argentina/Buenos_Aires`.
4. Ejecutá `configurar()` y autorizá los permisos. En el registro de ejecución aparecen el usuario `admin` y su **clave temporal**.
5. *Implementar › Nueva implementación › Aplicación web*. Elegí *Ejecutar como: yo* y *Acceso: **cualquier usuario***, y copiá la URL `/exec` en `config.js`. Si elegís otro acceso, la app muestra «No se pudo contactar al servidor».
   - Para aplicar las mejoras de la base sin volver a crear usuarios, ejecutá `actualizarBase()`. Agrega las listas desplegables y la hoja oculta `_Listas`, las columnas opcionales «Horas estimadas» y «Fecha requerida», y corrige errores de tipeo conocidos. Se puede ejecutar varias veces sin problema.
   - `repararReferenciasOT()` corrige los registros que quedaron con códigos de OT renumerados. Solo cambia un código si no existe en la hoja de OT y su destino sí existe.
6. Ingresá como `admin`, cambiá la clave y creá los usuarios desde **Admin**. Vinculá cada operario con su nombre tal como figura en la planilla.
7. Cargá los correos autorizados para informes en *Propiedades del script › DESTINATARIOS*.

Si actualizás el script, usá *Gestionar implementaciones › Editar › Nueva versión* para que la URL no cambie. `cerrarTodasLasSesiones()` invalida todas las sesiones abiertas.

## Generador de códigos de OT
El `Código.gs` original separa el código en 3 partes, pero `OTTI-2607-01-M` tiene 4. Por eso no reconoce los códigos existentes y **los renumera cada vez que se edita la fecha, el solicitante o el tipo**, lo que rompe el vínculo con el registro diario y genera números repetidos. `Codigo-OT-corregido.gs`:
- solo asigna código a las filas que no lo tienen y **nunca modifica uno existente**;
- usa el número máximo del prefijo + 1, sin reutilizar huecos;
- ignora tildes y mayúsculas, y agrega la letra `P` para «Mantenimiento» (propuesta);
- incluye `revisarCodigosOT()`, que lista duplicados y códigos inconsistentes sin cambiar nada.

## Estructura
`index.html` · `app.css` · `config.js` · `core.js` (utilidades, API, sesión, filtros, tema) · `datos.js` (normalización) · `graficos.js` (Chart.js 4.4.1) · `vistas.js` · `trabajo.js` (Mi trabajo) · `admin.js` · `informes.js` · `app.js` · `apps-script/`
