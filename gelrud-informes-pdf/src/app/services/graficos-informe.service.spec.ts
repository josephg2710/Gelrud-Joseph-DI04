import { Chart } from 'chart.js';
import { GraficosInformeService } from './graficos-informe.service';
import restaurantes from '../../assets/datos/restaurantes.json';

describe('GraficosInformeService', () => {
  it('genera cuatro PNG y libera todos los canvas tras cada exportación', () => {
    const servicio = new GraficosInformeService();
    const instanciasIniciales = Object.keys(Chart.instances);

    const datosLocales = restaurantes.map(r => ({ ...r, localityQ: '' }));
    for (const datos of [datosLocales, []]) {
      const imagenes = servicio.obtenerImagenes(datos);

      expect(Object.keys(imagenes)).toEqual(['territorios', 'distinciones', 'tipos', 'localidades']);
      for (const imagen of Object.values(imagenes)) {
        expect(imagen).toMatch(/^data:image\/png;base64,iVBORw0KGgo/);
      }
      expect(Object.keys(Chart.instances)).toEqual(instanciasIniciales);
    }
  });
});
