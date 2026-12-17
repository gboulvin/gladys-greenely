# Greenely

Precio spot y consumo de tu cuenta Greenely (Suecia).

## Instalación

1. En Gladys, abre **Integraciones** y luego la tienda de integraciones externas.
2. Busca **Greenely** y haz clic en **Instalar**.
3. Espera a que arranque el contenedor: la integración aparece en la lista.

## Configuración

Abre la pestaña **Configuración**, introduce el **correo** y la **contraseña** de tu cuenta Greenely y pulsa **Probar la conexión**. Opcional: el intervalo de actualización (15 minutos por defecto) y dos umbrales de precio en SEK/kWh para los disparadores de escena (0 desactiva un disparador).

Greenely no tiene API pública: la integración usa la de la aplicación móvil de Greenely, que puede cambiar sin aviso. Tu contraseña se queda en Gladys y solo se envía a Greenely.

## Uso

Lanza una **búsqueda**: cada vivienda de tu cuenta aparece como un dispositivo con cuatro sensores: precio spot, precio spot de la hora siguiente (SEK/kWh, sin unidad porque Gladys no tiene unidad de corona), consumo de hoy y consumo de la última hora (kWh). Añádelos a tus paneles.

## Escenas y paneles

- **Disparadores**: _Precio bajo_ y _Precio alto_ se activan una vez cuando el precio spot cruza el umbral correspondiente (variables: precio, umbral).
- **Acción**: _Actualizar datos de Greenely_ lee los valores al instante y devuelve el precio spot y el consumo del día.
- **Widget**: _Greenely_ muestra el precio spot y el consumo en directo, el nivel de precio y un botón de actualizar.

## Ayuda

¿Una pregunta o un problema? Pregunta en el [foro de la comunidad de Gladys](https://community.gladysassistant.com) o abre un issue en el [repositorio de GitHub](https://github.com/gboulvin/gladys-greenely/issues).
