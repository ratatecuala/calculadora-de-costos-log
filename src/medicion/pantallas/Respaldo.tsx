/**
 * Importar una copia de seguridad: TODO O NADA (D-2). Se usa en el historial y, antes del alta, en
 * «Restaurar una copia de seguridad». La validación y la escritura atómica están en `repositorio.ts`;
 * la secuencia y los mensajes, en `importacion.ts`. Mientras se importa se muestra «Importando…» y no se
 * admite otra importación; cada resultado se vuelve a anunciar aunque el texto se repita.
 */
import { useRef, useState } from 'react';
import { importarArchivo, importarRespaldo, type ResultadoImportacion } from '../importacion';
import type { Respaldo } from '../repositorio';
import { useCtx } from '../ui';

export function ImportarCopia({ principal = false }: { principal?: boolean }) {
  const { a, recargar } = useCtx();
  const [resultado, setResultado] = useState<{ texto: string; n: number } | null>(null);
  const [pendiente, setPendiente] = useState<{ respaldo: Respaldo; conflictos: string[] } | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const enCurso = useRef(false);
  const intentos = useRef(0);

  const ejecutar = async (op: () => Promise<ResultadoImportacion>) => {
    if (enCurso.current) return;
    enCurso.current = true;
    setOcupado(true);
    setResultado(null);
    let r: ResultadoImportacion;
    try {
      r = await op();
    } catch {
      r = { tipo: 'error', texto: 'No se pudo importar; no se escribió nada.' };
    } finally {
      enCurso.current = false;
      setOcupado(false);
    }
    setPendiente(r.tipo === 'conflictos' ? { respaldo: r.respaldo, conflictos: r.conflictos } : null);
    setResultado({ texto: r.texto, n: ++intentos.current });
  };

  return (
    <>
      <label className={principal ? 'm-btn m-btn-primario m-foto' : 'm-btn m-btn-sec m-foto'} aria-disabled={ocupado || undefined}>
        {principal ? 'Elegir el archivo de la copia' : 'Importar copia (se suma sin duplicar)'}
        <input
          type="file"
          accept="application/json,.json"
          data-respaldo-importar
          disabled={ocupado}
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = '';
            if (!f) return;
            void ejecutar(() => importarArchivo(a, () => f.text(), recargar));
          }}
        />
      </label>
      {ocupado ? (
        <p className="m-info" role="status" data-importando>
          Importando la copia… no cierres la herramienta.
        </p>
      ) : resultado ? (
        <p key={resultado.n} className="m-info" role="status" data-resultado-importar>
          {resultado.texto}
        </p>
      ) : null}
      {pendiente && !ocupado ? (
        <div className="m-confirmar" data-conflictos>
          <ul className="m-avisos">
            {pendiente.conflictos.map((c) => (
              <li key={c} className="m-aviso">
                {c}
              </li>
            ))}
          </ul>
          <p className="m-nota">Los presupuestos sellados nunca se reemplazan. Para lo demás puedes quedarte con lo de este teléfono (no importar) o tomar lo editado más recientemente.</p>
          <div className="m-fila m-envolver">
            <button type="button" className="m-btn m-btn-sec" data-importar-recientes onClick={() => void ejecutar(() => importarRespaldo(a, pendiente.respaldo, true, recargar))}>
              Importar tomando lo más reciente
            </button>
            <button
              type="button"
              className="m-btn"
              onClick={() => {
                setPendiente(null);
                setResultado({ texto: 'Importación cancelada: no se escribió nada.', n: ++intentos.current });
              }}
            >
              Cancelar
            </button>
          </div>
        </div>
      ) : null}
    </>
  );
}
