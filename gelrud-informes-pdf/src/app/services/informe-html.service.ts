// *****************************************************************************
// InformeHtmlService — prepara el documento independiente que imprimirá
// Puppeteer. Se mantiene separado de InformeService para que la comunicación
// HTTP y la plantilla del informe tengan responsabilidades distintas.
//
// Este servicio no muestra el HTML en una pantalla Angular. Devuelve un string
// con un documento completo porque el backend recibirá ese string y lo cargará
// en una página de Chromium antes de convertirlo en PDF.
// *****************************************************************************
import { Injectable } from '@angular/core';
import { Restaurante } from '../interface/restaurante';

// Estos datos describen los filtros que se mostrarán en la cabecera del PDF.
// La interfaz solo existe durante la comprobación de TypeScript: al ejecutar
// la aplicación no se crea ningún objeto adicional por haberla declarado.
export interface FiltrosInforme {
  busqueda: string;
  territorios: string[];
  localidades: string[];
}

@Injectable({ providedIn: 'root' })
export class InformeHtmlService {
  // El HTML incluye sus propios estilos porque Puppeteer no puede reutilizar
  // directamente los estilos SCSS encapsulados de Angular/Ionic. El método es
  // público porque InformeService lo utiliza como paso de su flujo de exportación.
  construirHTML(
    restaurantes: Restaurante[],
    imagenes: Record<string, string>,
    filtros: FiltrosInforme
  ): string {
    const filas = restaurantes.map(r => `
      <tr>
        <td>${this.escapar(r.documentName)}</td>
        <td>${this.escapar(r.territory)}</td>
        <td>${this.escapar(r.locality)}</td>
        <td>${this.escapar(r.restorationType)}</td>
        <td>${this.escapar(r.address)}</td>
        <td class="numero">${this.formatearDistincion(r.michelinStar)}</td>
        <td class="numero">${this.formatearDistincion(r.repsolSun)}</td>
      </tr>
    `).join('');

    // Las claves coinciden con las que devuelve GraficosInformeService.
    const titulosGraficos: Record<string, string> = {
      territorios: 'Restaurantes por territorio',
      distinciones: 'Distinciones gastronómicas por territorio',
      tipos: 'Restaurantes por tipo de establecimiento',
      localidades: 'Diez localidades con más restaurantes',
    };
    const graficos = Object.entries(titulosGraficos).map(([clave, titulo]) => {
      const imagen = imagenes[clave];
      if (!imagen || !/^data:image\/png;base64,[A-Za-z0-9+/]+=*$/.test(imagen)) {
        throw new Error(`Falta la imagen PNG de ${titulo}.`);
      }
      return `
        <figure>
          <img src="${imagen}" alt="${titulo}">
          <figcaption>${titulo}</figcaption>
        </figure>`;
    }).join('');

    const filtrosAplicados: [string, string][] = [
      ['Búsqueda', filtros.busqueda.trim()],
      ['Territorios', filtros.territorios.join(', ')],
      ['Localidades', filtros.localidades.join(', ')],
    ];
    const filtrosVisibles = filtrosAplicados.filter(([, valor]) => valor);
    const resumenFiltros = filtrosVisibles.length
      ? `<ul>${filtrosVisibles.map(([nombre, valor]) =>
          `<li><strong>${nombre}:</strong> ${this.escapar(valor)}</li>`).join('')}</ul>`
      : '<p>Se incluyen todos los restaurantes cargados.</p>';
    const fecha = new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date());

    return `
      <!DOCTYPE html>
      <html lang="es">
      <head>
        <meta charset="UTF-8">
        <title>Informe de restaurantes</title>
        <style>
          @page { size: A4; }
          * { box-sizing: border-box; }
          body { margin: 0; color: #233344; font: 10pt/1.45 Arial, sans-serif; }
          h1 { font-size: 30pt; line-height: 1.1; margin: 0 0 8mm; }
          h2 { font-size: 17pt; margin: 0 0 5mm; break-after: avoid; }
          .portada { padding: 18mm 12mm; background: #edf4f8; border-top: 3mm solid #215471; overflow-wrap: anywhere; }
          .subtitulo { margin: 0 0 12mm; color: #215471; font-size: 15pt; }
          .filtros { margin-top: 12mm; padding-top: 6mm; border-top: 1px solid #b9ccd7; }
          table { width: 100%; border-collapse: collapse; table-layout: fixed; font-size: 8.5pt; }
          thead { display: table-header-group; background: #215471; color: white; }
          th, td { padding: 2mm; text-align: left; overflow-wrap: anywhere; }
          th:first-child, th:nth-child(5) { width: 19%; }
          th:nth-child(n+6) { width: 11%; }
          td { border-bottom: 1px solid #d5e0e7; }
          tr:nth-child(even) { background: #edf4f8; }
          .numero { text-align: center; }
          .graficos { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 5mm; }
          figure { margin: 0; padding: 2mm; border: 1px solid #d5e0e7; }
          figure img { display: block; width: 100%; height: auto; }
          figcaption { margin-top: 2mm; color: #215471; font-size: 9pt; font-weight: bold; }
          @media print {
            body { print-color-adjust: exact; -webkit-print-color-adjust: exact; }
            .portada { break-after: page; }
            .seccion-graficos { break-before: page; }
            tr, figure { break-inside: avoid; }
          }
        </style>
      </head>
      <body>
        <header class="portada">
          <h1>Informe de restaurantes</h1>
          <p class="subtitulo">Guía de Restaurantes Euskadi</p>
          <p>Generado el ${fecha}</p>
          <p><strong>Total de restaurantes:</strong> ${restaurantes.length}</p>
          <section class="filtros">
            <h2>Filtros del informe</h2>
            ${resumenFiltros}
          </section>
        </header>
        <section>
          <h2>Restaurantes incluidos</h2>
          <table>
            <thead>
              <tr><th>Restaurante</th><th>Territorio</th><th>Localidad</th><th>Tipo</th><th>Dirección</th><th>Estrellas Michelin</th><th>Soles Repsol</th></tr>
            </thead>
            <tbody>${filas}</tbody>
          </table>
        </section>
        <section class="seccion-graficos">
          <h2>Gráficos del informe</h2>
          <div class="graficos">${graficos}</div>
        </section>
      </body>
      </html>
    `;
  }

  private formatearDistincion(valor: string): number {
    const cantidad = Number(valor);
    return Number.isFinite(cantidad) && cantidad > 0 ? cantidad : 0;
  }

  private escapar(valor: string | null | undefined): string {
    return String(valor ?? '').replace(/[&<>"']/g, caracter => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
    })[caracter] ?? caracter);
  }
}
