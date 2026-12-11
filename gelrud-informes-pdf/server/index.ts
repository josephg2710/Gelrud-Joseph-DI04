// *****************************************************************************
// SERVIDOR DE INFORMES — Express + Puppeteer (TypeScript)
//
// Esta es la versión TypeScript del servidor.
// npm start ejecuta este archivo mediante tsx.
// *****************************************************************************
import cors from 'cors';
import express, { type Request, type Response } from 'express';
import puppeteer from 'puppeteer';

// Define únicamente los datos que esta ruta acepta en el cuerpo JSON. El HTML
// llega generado desde Angular e incluye los estilos, tablas y gráficas que se
// quieren imprimir; el servidor no tiene que conocer su estructura interna.
interface InformeRequestBody {
  html?: string;
}

// Express recibe las peticiones HTTP y registra las rutas disponibles en esta
// aplicación. Todas las configuraciones que se añaden con `app.use` se aplican
// antes de que la petición llegue a la ruta `/api/informe`.
const app = express();

// Convierte cuerpos JSON en objetos JavaScript accesibles mediante `req.body`.
// Los informes con varias gráficas en base64 pueden pesar varios MB, por lo que
// se aumenta el límite predeterminado para evitar que Express rechace informes
// válidos por ser demasiado grandes.
app.use(express.json({ limit: '25mb' }));

// Permite que Ionic llame al servidor desde su puerto de desarrollo.
app.use(cors());

// Chromium se comparte; cada petición abre su propia página.
const browserPromise = puppeteer.launch({ headless: true });

app.post('/api/informe', async (req: Request<unknown, unknown, InformeRequestBody>, res: Response) => {
  const html = req.body?.html;
  if (typeof html !== 'string' || !html.trim()) {
    res.status(400).json({ error: 'El campo "html" debe ser una cadena no vacía.' });
    return;
  }

  let page: Awaited<ReturnType<Awaited<typeof browserPromise>['newPage']>> | undefined;
  try {
    const browser = await browserPromise;
    page = await browser.newPage();
    // El documento solo necesita CSS interno e imágenes PNG embebidas.
    await page.setJavaScriptEnabled(false);
    await page.setRequestInterception(true);
    page.on('request', request => {
      if (request.resourceType() === 'image' && request.url().startsWith('data:image/png;base64,')) {
        void request.continue();
      } else {
        void request.abort();
      }
    });
    await page.setContent(html, { waitUntil: 'load' });

    const pdfData = await page.pdf({
      format: 'A4',
      printBackground: true,
      displayHeaderFooter: true,
      margin: { top: '28mm', bottom: '22mm', left: '12mm', right: '12mm' },
      headerTemplate: `
        <div style="font: 9pt Arial; color: #215471; width: 100%; margin: 0 12mm;
                    padding-bottom: 2mm; border-bottom: 1px solid #b9ccd7;">
          Informe de restaurantes
        </div>`,
      footerTemplate: `
        <div style="font: 8pt Arial; color: #43566a; width: 100%; margin: 0 12mm;
                    text-align: right; padding-top: 2mm; border-top: 1px solid #b9ccd7;">
          Página <span class="pageNumber"></span> de <span class="totalPages"></span>
        </div>`,
    });
    res.type('application/pdf').send(Buffer.from(pdfData));
  } catch (error: unknown) {
    console.error('Error generando el PDF:', error);
    res.status(500).json({ error: 'No se pudo generar el informe.' });
  } finally {
    await page?.close().catch(error => console.error('Error cerrando la página:', error));
  }
});

// Espera a Chromium antes de aceptar peticiones.
const port = Number(process.env.PORT) || 3000;
void browserPromise.then(browser => {
  const server = app.listen(port, () => {
    console.log(`Servidor de informes escuchando en http://localhost:${port}`);
  });
  const cerrar = () => {
    server.close(() => {
      void browser.close().catch(error => {
        console.error('Error cerrando Chromium:', error);
        process.exitCode = 1;
      });
    });
  };
  process.once('SIGINT', cerrar);
  process.once('SIGTERM', cerrar);
}).catch(error => {
  console.error('No se pudo iniciar Chromium:', error);
  process.exitCode = 1;
});
