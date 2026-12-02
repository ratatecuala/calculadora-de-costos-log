/**
 * Importar una copia de seguridad: TODO O NADA (D-2). Se usa en el historial, antes del alta en «Restaurar
 * una copia de seguridad» y en el panel de importación de la app. La validación y la escritura atómica están
 * en `repositorio.ts`; la secuencia, los plazos, el bloqueo y los mensajes, en `importacion.ts`. Este
 * componente solo muestra el estado del controlador único: cambiar de pantalla no pierde ni el bloqueo ni
 * el resultado, y cada resultado se vuelve a anunciar aunque el texto se repita.
 */
import { useContext, useSyncExternalStore } from 'react';
import { AlmacenExclusivo, type Almacen } from '../almacen';
import { importacion, type Etapa } from '../importacion';
import { exportarRespaldo } from '../repositorio';
import { isoLocal } from '../tiempo';
import { Ctx, descargar } from '../ui';

const ETAPAS: Record<Etapa, string> = {
  lectura: 'Leyendo el archivo…',
  preparacion: 'Revisando la copia…',
  escritura: 'Guardando la copia…',
  recarga: 'Actualizando la pantalla…',
  reconciliacion: 'Comprobando la importación anterior…',
};

/** La importación escribe por el almacén interno: el exclusivo rechaza escrituras mientras está ocupada. */
export function almacenDeImportacion(a: Almacen): Almacen {
  return a instanceof AlmacenExclusivo ? a.interno : a;
}

export function usarImportacion() {
  return useSyncExternalStore(importacion.suscribir, importacion.obtener, importacion.obtener);
}

/** Lo que necesita el panel. Sin datos cargados (arranque), la app lo pasa directo: el panel no depende de ellos. */
export interface EntornoImportacion {
  a: Almacen;
  recargar: () => Promise<void>;
  avisar: (texto: string) => void;
}

export function ImportarCopia({ principal = false, entorno }: { principal?: boolean; entorno?: EntornoImportacion }) {
  const c = useContext(Ctx);
  const ent = entorno ?? c;
  if (!ent) throw new Error('Contexto de medición no disponible');
  const { a, recargar, avisar } = ent;
  const e = usarImportacion();
  const crudo = almacenDeImportacion(a);
  const ocupado = e.fase === 'en_curso' || e.fase === 'incierto' || e.fase === 'cuarentena';

  return (
    <>
      <label className={principal ? 'm-btn m-btn-primario m-foto' : 'm-btn m-btn-sec m-foto'} aria-disabled={ocupado || undefined}>
        {principal ? 'Elegir el archivo de la copia' : 'Importar copia (se suma sin duplicar)'}
        <input
          type="file"
          accept="application/json,.json"
          data-respaldo-importar
          disabled={ocupado}
          onChange={(ev) => {
            const f = ev.target.files?.[0];
            ev.target.value = '';
            if (!f) return;
            void importacion.importarArchivo(crudo, () => f.text(), recargar);
          }}
        />
      </label>
      {e.fase === 'en_curso' ? (
        <p className="m-info" role="status" data-importando={e.etapa}>
          {ETAPAS[e.etapa]} No cierres la herramienta.
        </p>
      ) : null}
      {e.fase === 'incierto' ? (
        <div className="m-confirmar" data-importacion-incierta>
          <p className="m-aviso" role="alert">
            {e.texto}
          </p>
          <button type="button" className="m-btn m-btn-sec" data-importacion-comprobar onClick={() => void importacion.comprobar(crudo)}>
            Comprobar de nuevo
          </button>
        </div>
      ) : null}
      {e.fase === 'cuarentena' ? (
        <div className="m-confirmar" data-importacion-cuarentena>
          <p className="m-aviso" role="alert">
            {e.texto}
          </p>
          <ul className="m-avisos" data-diagnostico>
            {e.diagnostico.map((t) => (
              <li key={t} className="m-nota">
                {t}
              </li>
            ))}
          </ul>
          <div className="m-fila m-envolver">
            <button
              type="button"
              className="m-btn m-btn-primario"
              data-exportar-cuarentena
              disabled={e.comprobando}
              onClick={() => {
                // Solo lectura: no anota la fecha de la copia ni escribe nada. Es el estado ACTUAL para revisión
                // (puede incluir una importación a medias), no una copia de seguridad completa y fiable.
                void exportarRespaldo(crudo, isoLocal(), true).then(
                  (r) => descargar(`respaldo-medicion-revision-${isoLocal().slice(0, 10)}.json`, JSON.stringify(r), 'application/json'),
                  () => avisar('No se pudieron leer los datos para exportarlos. No se exportó nada. Cierra y vuelve a abrir la herramienta.'),
                );
              }}
            >
              Exportar el estado actual para revisión
            </button>
            <button type="button" className="m-btn m-btn-sec" data-importacion-recomprobar disabled={e.comprobando} onClick={() => void importacion.recomprobar(crudo, recargar)}>
              {e.comprobando ? 'Comprobando…' : 'Comprobar de nuevo'}
            </button>
          </div>
        </div>
      ) : null}
      {e.fase === 'libre' && e.resultado && !e.resultado.reapertura ? (
        <p key={e.resultado.n} className="m-info" role="status" data-resultado-importar={e.resultado.tipo}>
          {e.resultado.texto}
        </p>
      ) : null}
      {e.fase === 'conflictos' ? (
        <div className="m-confirmar" data-conflictos>
          <p className="m-info" role="status" data-resultado-importar="conflictos">
            {e.texto}
          </p>
          <ul className="m-avisos">
            {e.conflictos.map((c) => (
              <li key={c} className="m-aviso">
                {c}
              </li>
            ))}
          </ul>
          <p className="m-nota">Los presupuestos sellados nunca se reemplazan. Para lo demás puedes quedarte con lo de este teléfono (no importar) o tomar lo editado más recientemente.</p>
          <div className="m-fila m-envolver">
            <button type="button" className="m-btn m-btn-sec" data-importar-recientes onClick={() => void importacion.tomarMasRecientes(crudo, recargar)}>
              Importar tomando lo más reciente
            </button>
            <button type="button" className="m-btn" onClick={() => importacion.cancelarConflictos()}>
              Cancelar
            </button>
          </div>
        </div>
      ) : null}
    </>
  );
}
