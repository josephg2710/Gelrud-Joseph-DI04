# DI04_TE01_2627 · Informes de restaurantes

Aplicación Ionic para cargar restaurantes de Euskadi, buscarlos, filtrarlos y ordenarlos. Incluye la exportación de la selección actual a un informe PDF con portada, tabla de datos y cuatro gráficos.

## Tabla de contenidos

- [Características](#características)
- [Tecnologías](#tecnologías)
- [Requisitos previos](#requisitos-previos)
- [Instalación](#instalación)
- [Configuración](#configuración)
- [Uso](#uso)
- [Arquitectura](#arquitectura)
- [Pruebas](#pruebas)
- [Limitaciones conocidas](#limitaciones-conocidas)

## Características

- Carga de restaurantes desde Cloud Firestore.
- Búsqueda por texto, filtrado por territorio y localidad, y ordenación por columnas.
- Exportación a PDF desde las vistas **Tabla** y **Gráficos**.
- Informe en formato A4 con portada, resumen de filtros, tabla, cuatro gráficos, cabecera y numeración de páginas.
- Descarga automática del archivo `informe_restaurantes_AAAA-MM-DD.pdf`.

## Tecnologías

| Capa | Tecnologías |
| --- | --- |
| Frontend | Angular 20, Ionic 8, Chart.js 4 |
| Backend | Node.js, TypeScript, Express, Puppeteer 24 |
| Servicios | Firebase Authentication, Cloud Firestore |

Entorno de desarrollo verificado: Node.js 24, npm 11 y Chromium 156.

## Requisitos previos

- Node.js 24 y npm 11.
- Un proyecto de Firebase con Authentication (correo y contraseña) y Cloud Firestore.
- Chromium, descargado por Puppeteer o instalado en el sistema.

## Instalación

Desde la raíz del proyecto:

```bash
npm ci
npm ci --prefix server
```

Para evitar la descarga de Chromium por parte de Puppeteer en Linux, se puede utilizar el navegador del sistema:

```bash
PUPPETEER_SKIP_DOWNLOAD=true npm ci --prefix server
```

## Configuración

### API del servidor

La URL base de la API se define en `src/environments/environment.ts`. Si se modifica el puerto del servidor mediante la variable `PORT`, es necesario actualizar también esta URL.

### Firebase

1. Registrar una aplicación web en el proyecto de Firebase.
2. Incluir su configuración en `src/environments/environment.ts`.
3. Utilizar una cuenta de prueba autorizada por las reglas del proyecto.

La aplicación consulta la colección `restaurantesColeccion`. Las credenciales no deben incluirse en el control de versiones.

Si el entorno restringe el tráfico de red, se debe permitir el acceso a:

- `identitytoolkit.googleapis.com`
- `securetoken.googleapis.com`
- `firestore.googleapis.com`

## Uso

### Arranque

1. Iniciar el servidor de informes (puerto 3000 por defecto):

   ```bash
   cd server
   npm start
   ```

   Con un Chromium instalado en el sistema:

   ```bash
   PUPPETEER_EXECUTABLE_PATH=/usr/bin/chromium npm start
   ```

2. En otra terminal, desde la raíz, iniciar Angular:

   ```bash
   npm start
   ```

3. Abrir `http://localhost:4200/home`.

### Generación del informe

1. Pulsar **Cargar** para obtener los restaurantes de Firestore.
2. Aplicar la búsqueda y los filtros de territorio o localidad. Ordenar pulsando los encabezados de la tabla.
3. Pulsar **Informe PDF**. Al finalizar, se descarga el archivo y se muestra un aviso de confirmación.

Ejemplo de resultado: [informe_restaurantes_2026-12-10.pdf](entrega/informe_restaurantes_2026-12-10.pdf).

## Arquitectura

Al pulsar **Informe PDF**, `HomePage` copia las filas filtradas y ordenadas (`restaurantesFiltrados()`), obtiene las imágenes de los gráficos y delega la exportación en `InformeService`.

| Componente | Responsabilidad |
| --- | --- |
| [`HomePage`](src/app/home/home.page.ts) | Recoge la selección y los filtros activos, solicita los gráficos y muestra el aviso de éxito al iniciarse la descarga. |
| [`RestauranteService`](src/app/services/restaurante.service.ts) | Acceso a Firestore. |
| [`GraficosInformeService`](src/app/services/graficos-informe.service.ts) | Genera cuatro gráficos en canvas temporales (barras verticales por territorio, líneas de distinciones, barras horizontales por tipo y circular por localidades), los convierte a PNG en Base64 y libera las instancias de Chart.js. |
| [`InformeHtmlService`](src/app/services/informe-html.service.ts) | Escapa los valores dinámicos y compone el HTML autónomo con portada, resumen de filtros, tabla, títulos, figuras y estilos de impresión. |
| [`InformeService`](src/app/services/informe.service.ts) | Envía el HTML mediante `POST /api/informe` con `responseType: 'blob'`, valida el PDF recibido y lo descarga con una URL temporal que posteriormente se revoca. |
| [Servidor Express](server/index.ts) | Reutiliza una instancia de Chromium y abre una página por petición, que cierra al terminar. Carga el HTML con JavaScript deshabilitado y genera el PDF A4 con `page.pdf()`, incluyendo fondos, márgenes, cabecera y pie con página actual y total. |

### API

`POST /api/informe`

- **Cuerpo:** JSON con el campo `html` (cadena no vacía).
- **Respuesta correcta:** PDF (`application/pdf`).
- **Error:** `400` si `html` falta, es nulo, no es una cadena o está en blanco.

## Pruebas

```bash
npm run build
npm test -- --watch=false --browsers=ChromeHeadless --progress=false
npm run typecheck --prefix server
```

Si Karma no localiza el navegador, definir `CHROME_BIN`:

```bash
CHROME_BIN=/usr/bin/chromium npm test -- --watch=false --browsers=ChromeHeadless --progress=false
```

Validación manual del servidor en ejecución:

```bash
curl -i -H 'Content-Type: application/json' --data '{}' http://localhost:3000/api/informe
```

### Resultados de la verificación

- La compilación de producción y la comprobación de tipos del servidor finalizan sin errores.
- Karma ejecuta tres pruebas con resultado satisfactorio.
- Express responde con HTTP 400 ante un campo `html` ausente, nulo, numérico o en blanco.
- Se generaron informes con 591 registros sin filtrar, con 182 registros de Bizkaia ordenados por nombre descendente y con 3 registros de Bilbao al buscar «serantes».
- Se verificó la descarga desde ambas vistas, los cuatro PNG, los recuentos, las distinciones y la numeración de las 29 páginas del informe completo.
- Se comprobaron exportaciones consecutivas, el comportamiento con lista vacía y el aviso ante una conexión rechazada.

## Limitaciones conocidas

La verificación en navegador se realizó sin acceso a Firebase: la lectura remota se sustituyó por los registros del JSON original de la plantilla. El resto del flujo (gráficos, HTML, servidor y PDF) se ejecutó sin modificaciones.

Para validar la integración real, seguir los pasos de [generación del informe](#generación-del-informe) con una cuenta autorizada y comprobar que el total y los filtros del documento coinciden con los mostrados en la aplicación.