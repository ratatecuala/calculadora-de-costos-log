/**
 * Herramienta privada de medición (A-92): sin vehículo, alta guiada en 4 pasos SIN barra inferior; después,
 * Inicio · Combustible · Historial · Vehículo. Teléfono primero e igual de completa en el computador (A-49).
 * Datos solo en este dispositivo.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { nombreVehiculo } from './alta';
import { AlmacenExclusivo, AlmacenIndexedDB, pedirPersistencia, type Almacen } from './almacen';
import { desarmarSalida, fijarBloqueo, usarAtras } from './atras';
import { importacion } from './importacion';
import { IconoAuto, IconoAyuda, IconoInicio, IconoLista, IconoSurtidor } from './ilustraciones';
import type { VehiculoMedicion } from './modelo';
import { cargarTodo, type DatosLocales } from './repositorio';
import { isoLocal } from './tiempo';
import { Ctx, type Contexto, type Tab } from './ui';
import { AltaVehiculo } from './pantallas/Alta';
import { PantallaAyuda } from './pantallas/Ayuda';
import { PantallaCombustible } from './pantallas/Combustible';
import { PantallaHistorial } from './pantallas/Historial';
import { PantallaInicio } from './pantallas/Inicio';
import { ImportarCopia, usarImportacion } from './pantallas/Respaldo';
import { PantallaVehiculo } from './pantallas/Vehiculo';
import { PantallaViaje } from './pantallas/Viaje';

const TABS: [Tab, string, () => JSX.Element][] = [
  ['inicio', 'Inicio', IconoInicio],
  ['combustible', 'Combustible', IconoSurtidor],
  ['historial', 'Historial', IconoLista],
  ['vehiculo', 'Vehículo', IconoAuto],
];

const CLAVE_VEHICULO = 'medicion.vehiculoElegido';
/** Aviso visible si abrir el almacén o la primera lectura se cuelgan (antes: «Cargando…» indefinido). */
const PLAZO_CARGA_MS = 20_000;
/** Plazo de una recarga con datos ya en pantalla: si vence, su resultado se descarta (igual que la importación). */
export const PLAZO_RECARGA_MS = 15_000;

export function App() {
  const [a, setA] = useState<Almacen | null>(null);
  const [d, setD] = useState<DatosLocales | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>('inicio');
  const [alta, setAlta] = useState<{ previo: VehiculoMedicion | null } | null>(null);
  const [restaurando, setRestaurando] = useState(false);
  const [elegido, setElegido] = useState<string | null>(() => {
    try {
      return localStorage.getItem(CLAVE_VEHICULO);
    } catch {
      return null;
    }
  });
  const [mensaje, setMensaje] = useState<string | null>(null);
  const [persistente, setPersistente] = useState<boolean | null>(null);

  // Cada lectura completa lleva un número: solo se aplica la última iniciada y solo mientras la app está montada.
  // Con datos ya en pantalla, una lectura que pasa su plazo queda VENCIDA aunque no empiece otra: su resultado
  // se descarta y la pantalla se marca «no al día» (sin editar) hasta que una recarga termine bien. Así una
  // lectura vieja nunca pisa cambios hechos después. La primera lectura no vence: no hay nada que pisar.
  const ultimaCarga = useRef(0);
  const hayDatos = useRef(false);
  const montada = useRef(true);
  const [cargaLenta, setCargaLenta] = useState(false);
  const [desactualizada, setDesactualizada] = useState(false);
  const cargar = useCallback(async (alm: Almacen) => {
    const n = ++ultimaCarga.current;
    let vencida = false;
    const reloj = hayDatos.current
      ? setTimeout(() => {
          vencida = true;
          if (montada.current && n === ultimaCarga.current) setDesactualizada(true);
        }, PLAZO_RECARGA_MS)
      : undefined;
    try {
      const datos = await cargarTodo(alm, isoLocal());
      if (vencida) throw new Error('La lectura de los datos venció; se descartó.');
      if (!montada.current || n !== ultimaCarga.current) return;
      hayDatos.current = true;
      setD(datos);
      setDesactualizada(false);
    } catch (err) {
      if (montada.current && n === ultimaCarga.current && hayDatos.current) setDesactualizada(true);
      throw err;
    } finally {
      clearTimeout(reloj);
    }
  }, []);

  useEffect(() => {
    montada.current = true;
    let vivo = true;
    // El plazo del aviso empieza ANTES de abrir el almacén: también cubre una apertura que no termina.
    const lenta = setTimeout(() => setCargaLenta(true), PLAZO_CARGA_MS);
    AlmacenIndexedDB.abrir()
      .then(async (alm) => {
        if (!vivo) return;
        // Exclusión a nivel del almacén: sin escrituras mientras una importación está en curso o sin confirmar.
        setA(new AlmacenExclusivo(alm, importacion.ocupado));
        // Si la app se cerró con una importación sin confirmar, se reconcilia ANTES de cargar los datos.
        await importacion.revisarAlAbrir(alm, () => cargar(alm));
        if (!vivo) return;
        await cargar(alm);
        clearTimeout(lenta);
        setCargaLenta(false);
        setPersistente(await pedirPersistencia());
      })
      .catch((e: unknown) => setError(e instanceof Error && !(e instanceof DOMException) ? e.message : 'No se pudieron leer los datos guardados en este dispositivo. Cierra y vuelve a abrir la herramienta.'));
    return () => {
      vivo = false;
      montada.current = false;
      ultimaCarga.current++;
      clearTimeout(lenta);
    };
  }, [cargar]);

  const recargar = useCallback(async () => {
    if (a) await cargar(a);
  }, [a, cargar]);

  const avisar = useCallback((t: string) => {
    setMensaje(t);
    setTimeout(() => setMensaje((m) => (m === t ? null : m)), 4000);
  }, []);

  const elegirVehiculo = useCallback((id: string) => {
    setElegido(id);
    try {
      localStorage.setItem(CLAVE_VEHICULO, id);
    } catch {
      /* preferencia opcional */
    }
  }, []);

  // Navegar desarma en el acto la salida pendiente («Pulsa Atrás otra vez»): no depende de cuándo pinta React.
  const irA = useCallback((t: Tab) => {
    desarmarSalida();
    setTab(t);
    window.scrollTo?.(0, 0);
  }, []);

  const imp = usarImportacion();
  const importando = imp.fase === 'en_curso' || imp.fase === 'incierto' || imp.fase === 'cuarentena';

  // Atrás de Android (solo en la app nativa): restaurar o alta → volver; otra sección → Inicio.
  // La vista se lee de una referencia que el propio manejador actualiza: varios Atrás seguidos, antes de que
  // React vuelva a pintar (p. ej. durante un desmontaje), avanzan en orden y no repiten el mismo cierre.
  const vista = useRef({ restaurando, alta: alta !== null, tab });
  vista.current = { restaurando, alta: alta !== null, tab };
  usarAtras(
    () => {
      const v = vista.current;
      if (v.restaurando) {
        v.restaurando = false;
        setRestaurando(false);
        return true;
      }
      if (v.alta) {
        v.alta = false;
        setAlta(null);
        return true;
      }
      if (v.tab !== 'inicio') {
        v.tab = 'inicio';
        irA('inicio');
        return true;
      }
      return false;
    },
    () => avisar('Pulsa Atrás otra vez para salir'),
  );
  // Durante una importación (o si quedó sin confirmar) Atrás no navega ni sale: se avisa.
  useEffect(() => {
    fijarBloqueo(() => (importacion.ocupado() ? 'Espera a que termine la importación de la copia' : null), avisar);
    return () => fijarBloqueo(null, avisar);
  }, [avisar]);
  // Cualquier cambio de pantalla olvida el resultado de una importación anterior.
  useEffect(() => {
    importacion.olvidar();
  }, [tab, alta, restaurando]);

  // Vehículo: el elegido, o automáticamente el único que hay.
  const veh = useMemo(() => {
    if (!d) return null;
    return d.vehiculos.find((v) => v.id === elegido) ?? (d.vehiculos.length === 1 ? (d.vehiculos[0] ?? null) : null);
  }, [d, elegido]);

  if (error) {
    return (
      <main className="m-app">
        <p className="m-error" role="alert">
          {error}
        </p>
      </main>
    );
  }
  if (!a || !d) {
    return (
      <main className="m-app m-cargando">
        {a && (imp.fase === 'incierto' || imp.fase === 'cuarentena') ? (
          // Sin datos cargados, el estado de la importación sigue siendo visible y recuperable (sin escribir nada).
          <section className="m-tarjeta m-restaurar" aria-label="Importación de una copia de seguridad" data-panel-importacion>
            <h1 className="m-titulo">Importación de una copia de seguridad</h1>
            <ImportarCopia principal entorno={{ a, recargar, avisar }} />
          </section>
        ) : null}
        <p role="status" data-cargando>
          {imp.fase === 'en_curso' && imp.etapa === 'reconciliacion' ? 'Comprobando una importación anterior que quedó sin confirmar…' : 'Cargando…'}
        </p>
        {cargaLenta ? (
          <p className="m-aviso" role="alert" data-carga-lenta>
            Leer los datos de este dispositivo está tardando más de lo normal. Si no avanza, cierra la herramienta por completo y vuelve a abrirla.
          </p>
        ) : null}
        {mensaje ? (
          <div className="m-toast" role="status">
            {mensaje}
          </div>
        ) : null}
      </main>
    );
  }

  const ctx: Contexto = { a, d, veh, recargar, elegirVehiculo, irA, avisar, abrirAlta: (previo) => {
      desarmarSalida();
      setAlta({ previo });
    } };
  const sinVehiculo = d.vehiculos.length === 0;
  // Configuración (alta o restaurar una copia): pantalla completa, sin barra inferior.
  const configurando = importando || desactualizada || restaurando || alta !== null || sinVehiculo;

  let contenido;
  if (desactualizada && !importando) {
    // Una recarga venció o falló: lo que se ve puede no estar al día, así que no se edita hasta actualizar.
    contenido = (
      <section className="m-tarjeta m-restaurar" aria-label="Pantalla sin actualizar" data-pantalla-desactualizada>
        <h1 className="m-titulo">La pantalla no está al día</h1>
        <p className="m-aviso" role="alert">
          No se pudieron volver a leer los datos de este dispositivo a tiempo. Tus datos guardados no cambian por esto, pero lo que se mostraba podía estar desactualizado: actualiza antes de seguir. Si no avanza, cierra la herramienta por completo y vuelve a abrirla.
        </p>
        <button type="button" className="m-btn m-btn-primario m-grande" data-actualizar-pantalla onClick={() => void recargar().catch(() => {})}>
          Actualizar ahora
        </button>
      </section>
    );
  } else if (importando) {
    // Panel único mientras se importa o queda sin confirmar: sin navegación ni otras escrituras.
    contenido = (
      <section className="m-tarjeta m-restaurar" aria-label="Importación de una copia de seguridad" data-panel-importacion>
        <h1 className="m-titulo">Importación de una copia de seguridad</h1>
        <ImportarCopia principal />
      </section>
    );
  } else if (restaurando) {
    contenido = (
      <section className="m-tarjeta m-restaurar" aria-label="Restaurar una copia de seguridad">
        <h1 className="m-titulo">Restaurar una copia de seguridad</h1>
        <p>Elige el archivo «respaldo-medicion-….json» que guardaste antes. Si tiene algún problema, no se importa nada.</p>
        <ImportarCopia principal />
        <div className="m-fila m-envolver">
          {sinVehiculo ? (
            <button type="button" className="m-btn" onClick={() => setRestaurando(false)}>
              Volver
            </button>
          ) : (
            <button
              type="button"
              className="m-btn m-btn-primario m-grande"
              onClick={() => {
                setRestaurando(false);
                setAlta(null);
                irA('inicio');
              }}
            >
              Ir al inicio
            </button>
          )}
        </div>
      </section>
    );
  } else if (alta !== null || sinVehiculo) {
    const previo = alta?.previo ?? null;
    contenido = (
      <AltaVehiculo
        key={previo?.id ?? 'nuevo'}
        previo={previo}
        primeraVez={sinVehiculo}
        onCancelar={sinVehiculo ? null : () => setAlta(null)}
        onRestaurar={
          sinVehiculo
            ? () => {
                desarmarSalida();
                setRestaurando(true);
              }
            : null
        }
        onListo={(v) => {
          elegirVehiculo(v.id);
          setAlta(null);
          void recargar().catch(() => {});
          irA(previo ? 'vehiculo' : 'inicio');
          avisar(previo ? 'Vehículo actualizado' : `¡Listo! ${nombreVehiculo(v)} quedó guardado`);
        }}
      />
    );
  } else {
    contenido = (
      <>
        {tab === 'inicio' ? <PantallaInicio /> : null}
        {tab === 'viaje' ? <PantallaViaje /> : null}
        {tab === 'combustible' ? <PantallaCombustible /> : null}
        {tab === 'historial' ? <PantallaHistorial persistente={persistente} /> : null}
        {tab === 'vehiculo' ? <PantallaVehiculo /> : null}
        {tab === 'ayuda' ? <PantallaAyuda /> : null}
      </>
    );
  }

  const activa: Tab = tab === 'viaje' || tab === 'ayuda' ? 'inicio' : tab;
  return (
    <Ctx.Provider value={ctx}>
      <div className={configurando ? 'm-app m-app-config' : 'm-app'}>
        <header className="m-top">
          <span className="m-marca">
            <span className="m-logo" aria-hidden="true" />
            Medición privada
          </span>
          {!configurando ? (
            <span className="m-top-der">
              {d.vehiculos.length > 1 ? (
                <select aria-label="Vehículo" value={veh?.id ?? ''} onChange={(e) => elegirVehiculo(e.target.value)} className="m-select-veh">
                  <option value="" disabled>
                    Elige vehículo
                  </option>
                  {d.vehiculos.map((v) => (
                    <option key={v.id} value={v.id}>
                      {nombreVehiculo(v)}
                    </option>
                  ))}
                </select>
              ) : veh ? (
                <span className="m-chip" data-vehiculo={veh.alias}>
                  {nombreVehiculo(veh)}
                </span>
              ) : null}
              <button type="button" className="m-icono-btn" aria-label="Ayuda" onClick={() => irA('ayuda')}>
                <IconoAyuda />
              </button>
            </span>
          ) : null}
        </header>
        <main className="m-contenido">
          {imp.fase === 'libre' && imp.resultado?.reapertura ? (
            <p key={imp.resultado.n} className="m-info" role="status" data-resultado-reapertura>
              {imp.resultado.texto}
            </p>
          ) : null}
          {contenido}
        </main>
        {mensaje ? (
          <div className="m-toast" role="status">
            {mensaje}
          </div>
        ) : null}
        {configurando ? null : (
          <nav className="m-nav" aria-label="Secciones">
            {TABS.map(([t, etiqueta, Icono]) => (
              <button key={t} type="button" className={activa === t ? 'm-nav-btn m-activo' : 'm-nav-btn'} aria-current={activa === t ? 'page' : undefined} onClick={() => irA(t)}>
                <Icono />
                <span>{etiqueta}</span>
              </button>
            ))}
          </nav>
        )}
      </div>
    </Ctx.Provider>
  );
}
