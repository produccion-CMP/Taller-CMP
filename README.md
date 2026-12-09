# Taller CMP · Tablero

Tablero y registro de órdenes de trabajo del taller (Planta CEVIL / YB). Es una página estática en GitHub Pages y usa un Apps Script vinculado a la planilla **Taller CMP**. Cada persona entra con su usuario. Todos ingresan al tablero de consulta y las funciones extra aparecen según sus permisos.

## Roles (editables desde Admin › Roles y permisos)
| Rol | Por defecto |
|---|---|
| **Lector** | Resumen, Equipo y máquinas, Registros. Los nombres de operarios se ven anonimizados («Operario A»…) |
| **Operario** | Lo mismo que el lector + **registrar su propio avance** (los últimos 7 días, sin superponer tramos) |
| **Encargado de matricería** | Todo lo de lectura con nombres reales, avance de cualquier operario, cerrar y crear OT, **informes** (PDF y correo) y auditoría |
| **Administrador** | Todo, incluida la gestión de usuarios y permisos |

A cada usuario se le pueden **dar o quitar permisos puntuales** sin cambiarle el rol. Los informes solo están disponibles para el administrador y el encargado: el servidor los bloquea para cualquier otro rol aunque se intenten otorgar.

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
5. *Implementar › Nueva implementación › Aplicación web*. Elegí *Ejecutar como: yo* y *Acceso: cualquier usuario*, y copiá la URL `/exec` en `config.js`.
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
