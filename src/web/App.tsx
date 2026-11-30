import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import type { JobRecord } from '../shared/clientQuote';
import type { VehicleProfile } from '../shared/vehicle';
import { httpRouteClient } from './api';
import { AuthStore } from './cloud/auth';
import { cloudConfig, createBoundClient, getSupabase } from './cloud/client';
import { avisoDiferidas, mensajeCopia, migrateLocalToCloud, pendingLocalData, type PendingLocalData } from './cloud/migration';
import { CloudQuoteRepository } from './cloud/quotes';
import { CloudVehicleRepository } from './cloud/vehicles';
import { AccountView } from './components/AccountView';
import { Calculator } from './components/Calculator';
import { History } from './components/History';
import { ModulesPreview } from './components/ModulesPreview';
import { PublicQuote } from './components/PublicQuote';
import { QuoteForm } from './components/QuoteForm';
import { QuoteView } from './components/QuoteView';
import { VehiclesView } from './components/VehiclesView';
import { DraftBanner } from './components/DraftBanner';
import { DraftAutosaver, DraftStore, type StoredDraft } from './draftStore';
import { FEATURE_FLAGS } from './featureFlags';
import { emptyInventoryDraft } from './modules/inventoryDraft';
import { emptyResourcesDraft } from './modules/resourcesDraft';
import { QuoteSession } from './session';
import { browserQuoteRepository, type QuoteRepository } from './storage';
import { draftVisibleTo, ownerOf, shouldResetDraft, VehicleListLoader, visibleVehicleState } from './vehicleList';
import { browserVehicleRepository, MemoryKeyValueStore, type KeyValueStore, type VehicleRepository } from './vehicleRepository';

type View =
  | { name: 'cotizar' }
  | { name: 'nueva'; owner: string }
  | { name: 'trabajos' }
  | { name: 'ver'; job: JobRecord; owner: string }
  | { name: 'vehiculos' }
  | { name: 'cuenta' }
  /** Vista previa de inventario y recursos: solo con la feature flag activada (A-66). */
  | { name: 'modulos' };

const PUBLIC_PATH = /^\/c\/([A-Za-z0-9_-]{43})\/?$/;

export function App() {
  const publicToken = typeof window !== 'undefined' ? PUBLIC_PATH.exec(window.location.pathname)?.[1] : undefined;
  if (publicToken) {
    return (
      <div className="app">
        <header className="top no-print">
          <span className="brand">
            <span className="logo" aria-hidden="true" />
            [Marca]
          </span>
        </header>
        <main>
          <PublicQuote token={publicToken} />
        </main>
      </div>
    );
  }
  return <MainApp />;
}

function browserStore(): KeyValueStore {
  try {
    localStorage.getItem('__prueba__');
    return localStorage;
  } catch {
    return new MemoryKeyValueStore();
  }
}

const modalidadActiva = FEATURE_FLAGS.modalidadesA89 && !FEATURE_FLAGS.integracionCarga;

function nuevaSesion(store: KeyValueStore): QuoteSession {
  if (!modalidadActiva) return new QuoteSession(httpRouteClient);
  const clave = 'cotizador.modalidad.a89';
  let detallada = false;
  try { detallada = store.getItem(clave) === 'detallada'; } catch { /* Preferencia opcional. */ }
  return new QuoteSession(httpRouteClient, { modalidad: detallada ? 'detallada' : 'simplificada' }, (modo) => {
    try { store.setItem(clave, modo); } catch { /* La cotización sigue aunque no se pueda recordar la preferencia. */ }
  });
}

function MainApp() {
  const store = useMemo(() => browserStore(), []);
  // El borrador de la cotización se reinicia al cerrar sesión o cambiar de cuenta (quinta auditoría)
  // y lleva el dueño, para no mostrarlo a otra identidad ni por un cuadro (sexta auditoría).
  const [draft, setDraft] = useState(() => ({ owner: 'local', session: nuevaSesion(store) }));
  const session = draft.session;
  const localVehicles = useMemo(() => browserVehicleRepository(), []);
  const localQuotes = useMemo(() => browserQuoteRepository(), []);
  // I-1b (A-68): borrador persistente del modo sin cuenta, separado del historial emitido.
  const cargoOn = FEATURE_FLAGS.integracionCarga;
  const guardarBorrador = cargoOn || modalidadActiva;
  // I-2 (A-81): con `cargaNube`, también la cuenta tiene editores, guardado v2 y su propio borrador.
  const cuentaConCarga = cargoOn && FEATURE_FLAGS.cargaNube;
  const draftStore = useMemo(() => new DraftStore(store, { cuentas: cuentaConCarga }), [store, cuentaConCarga]);
  const [draftOffer, setDraftOffer] = useState<StoredDraft | null>(null);
  const [draftNotice, setDraftNotice] = useState<string | null>(null);
  /** Mientras se ofrece recuperar, el autoguardado NO pisa el borrador guardado. */
  const offerPending = useRef(false);
  const auth = useMemo(
    () => new AuthStore(getSupabase(), cloudConfig ? `${cloudConfig.url}/auth/v1/settings` : null, cloudConfig?.publishableKey ?? null),
    [],
  );
  const authSnap = useSyncExternalStore(auth.subscribe, auth.getSnapshot);
  const userId = authSnap.status === 'conectado' ? (authSnap.user?.id ?? null) : null;
  const currentOwner = ownerOf(userId);

  // Datos anónimos (navegador) y de la cuenta (nube) separados: nunca se mezclan en pantalla.
  const { vehicleRepository, quoteRepository } = useMemo((): { vehicleRepository: VehicleRepository; quoteRepository: QuoteRepository } => {
    const supabase = getSupabase();
    if (userId && supabase) {
      // Cada escritura comprueba que la app siga con esta cuenta (sexta auditoría, P1).
      const isCurrentUser = () => {
        const snap = auth.getSnapshot();
        return snap.status === 'conectado' && snap.user?.id === userId;
      };
      return {
        vehicleRepository: new CloudVehicleRepository(supabase, userId),
        quoteRepository: new CloudQuoteRepository(supabase, userId, { isCurrentUser }),
      };
    }
    return { vehicleRepository: localVehicles, quoteRepository: localQuotes };
  }, [userId, localVehicles, localQuotes, auth]);
  const quoteRepoRef = useRef(quoteRepository);
  quoteRepoRef.current = quoteRepository;

  const [view, setView] = useState<View>({ name: 'cotizar' });
  // Lista de vehículos ligada a la identidad vigente: nunca muestra la de otra cuenta.
  const vehicleList = useMemo(() => new VehicleListLoader(), []);
  const vehicleState = useSyncExternalStore(vehicleList.subscribe, vehicleList.getSnapshot);
  // Filtro por dueño EN EL RENDER: nada de otra identidad, ni siquiera un cuadro (sexta auditoría, P2).
  const visibleVehicles = visibleVehicleState(vehicleState, currentOwner);
  const vehicles: VehicleProfile[] = visibleVehicles.vehicles;
  const defaultVehicleId = visibleVehicles.defaultId;
  const loadFailure = visibleVehicles.failure;
  const showDraft = draftVisibleTo(draft.owner, currentOwner);
  const [pending, setPending] = useState<PendingLocalData | null>(null);
  const [migration, setMigration] = useState<{ busy: boolean; message: string | null }>({ busy: false, message: null });
  const snapshot = useSyncExternalStore(session.subscribe, session.getSnapshot);
  // La franja depende del proveedor que realmente respondió (auditoría): no se afirma «simulado» con datos reales.
  const simulated = [snapshot.habitual.route, snapshot.comparison.route].some((r) => r?.source === 'simulado');

  const refreshVehicles = useCallback(() => vehicleList.refresh(), [vehicleList]);

  // Cambio de identidad (entrar, salir o cambiar de cuenta): reiniciar el borrador cuando
  // corresponde y no mostrar una cotización de la otra fuente de datos.
  const previousUser = useRef<string | null | undefined>(undefined);
  const sessionRef = useRef(session);
  sessionRef.current = session;
  useEffect(() => {
    const owner = ownerOf(userId);
    // C1 (auditoría de docs/22 v2): al pasar de «sin cuenta» a una cuenta, el borrador local se
    // GUARDA aislado (nunca se borra) y el inventario y los recursos salen de la sesión de la cuenta:
    // con cuenta no se muestran ni se guardan hasta I-2. Al volver sin cuenta se ofrece recuperarlo.
    if (guardarBorrador && previousUser.current === null && userId !== null) {
      const current = sessionRef.current;
      if (current.hasDraftContent() && !offerPending.current) {
        const w = draftStore.write('local', current.draftData());
        if (!w.ok) setDraftNotice(w.reason);
      }
      if (cargoOn) {
        current.setCargo(emptyInventoryDraft());
        current.setResources(emptyResourcesDraft());
      }
    }
    // I-2: al cerrar sesión (o cambiar de cuenta) se BORRA el borrador de la cuenta anterior en este
    // navegador: en un equipo compartido no queda nada de esa cuenta. El borrador «local» no se toca.
    if (cuentaConCarga && previousUser.current && previousUser.current !== userId) {
      draftStore.clear(previousUser.current);
    }
    if (shouldResetDraft(previousUser.current, userId)) {
      const fresh = nuevaSesion(store);
      sessionRef.current = fresh;
      setDraft({ owner, session: fresh });
    } else {
      setDraft((d) => (d.owner === owner ? d : { ...d, owner }));
    }
    previousUser.current = userId;
    setView((v) => (v.name === 'ver' || v.name === 'nueva' ? { name: 'trabajos' } : v));
  }, [userId]);

  // I-1b: al estar SIN cuenta (al abrir o al cerrar sesión), ofrecer el borrador local guardado.
  // Nunca se ofrece a una cuenta el borrador de otro dueño (C1). Con I-2 (`cuentaConCarga`), la cuenta
  // recibe SOLO el suyo.
  useEffect(() => {
    if (!guardarBorrador || (userId !== null && !cuentaConCarga)) {
      setDraftOffer(null);
      offerPending.current = false;
      return;
    }
    const dueno = ownerOf(userId);
    const r = draftStore.read(dueno);
    if (r.status === 'ilegible') {
      draftStore.clear(dueno);
      setDraftNotice('No se pudo recuperar el borrador guardado: estaba dañado y se descartó.');
    } else if (r.status === 'ok' && !draft.session.hasDraftContent()) {
      offerPending.current = true;
      setDraftOffer(r.draft);
    }
  }, [guardarBorrador, cuentaConCarga, userId, draftStore, draft.session]);

  // I-1b: autoguardado 1 s después del último cambio, solo sin cuenta y sin una oferta pendiente.
  const currentOwnerRef = useRef(currentOwner);
  currentOwnerRef.current = currentOwner;
  const autosaverRef = useRef<{ session: QuoteSession; saver: DraftAutosaver } | null>(null);
  useEffect(() => {
    if (!guardarBorrador) return;
    const saver = new DraftAutosaver(draftStore, draft.session, {
      owner: () => currentOwnerRef.current,
      ofertaPendiente: () => offerPending.current,
      onWrite: (error) => setDraftNotice(error),
    });
    autosaverRef.current = { session: draft.session, saver };
    const stop = saver.start();
    return () => {
      stop();
      if (autosaverRef.current?.saver === saver) autosaverRef.current = null;
    };
  }, [guardarBorrador, draft.session, draftStore]);

  // Al abrir o al cambiar de identidad: lista vacía al instante, carga de la identidad nueva y,
  // si la cotización no tiene vehículo, aplicar el predeterminado (solo con datos vigentes).
  useEffect(() => {
    void vehicleList.switchTo(userId ?? 'local', vehicleRepository).then((result) => {
      if (!result) return;
      const preferred = result.vehicles.find((v) => v.id === result.defaultId);
      // Automático: no cuenta como trabajo del usuario para el borrador (auditoría I-1, P1-1).
      if (preferred && !sessionRef.current.getSnapshot().vehicle) sessionRef.current.selectDefaultVehicle(preferred);
    });
  }, [userId, vehicleRepository, vehicleList]);

  // ¿Queda historial del navegador sin copiar a esta cuenta?
  const refreshPending = useCallback(async () => {
    if (!userId) {
      setPending(null);
      return;
    }
    try {
      setPending(await pendingLocalData(localQuotes, localVehicles, store, userId, { cargaNube: cuentaConCarga }));
    } catch {
      setPending(null);
    }
  }, [userId, localQuotes, localVehicles, store, cuentaConCarga]);
  useEffect(() => {
    void refreshPending();
  }, [refreshPending]);

  const migrate = async () => {
    const shared = getSupabase();
    if (!shared || !userId) return;
    setMigration({ busy: true, message: null });
    try {
      // Toda la copia queda fijada a la sesión de quien la inició (quinta auditoría, P1).
      const { data } = await shared.auth.getSession();
      const token = data.session?.user.id === userId ? data.session.access_token : null;
      const bound = token ? createBoundClient(token) : null;
      if (!bound) throw new Error('No se pudo confirmar tu sesión. Vuelve a ingresar e inténtalo de nuevo.');
      const r = await migrateLocalToCloud({
        supabase: bound,
        userId,
        localQuotes,
        localVehicles,
        store,
        isCurrentUser: () => auth.getSnapshot().user?.id === userId,
        cargaNube: cuentaConCarga,
      });
      // Nunca un éxito global si quedan cotizaciones en el navegador (docs/22 §2.5).
      setMigration({ busy: false, message: mensajeCopia(r) });
      await refreshVehicles();
      await refreshPending();
    } catch (e) {
      setMigration({ busy: false, message: e instanceof Error ? e.message : 'No se pudo copiar. No se borró nada.' });
    }
  };

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [view.name]);

  const tab = (name: View['name'], label: string, active: boolean) => (
    <button type="button" className={active ? 'nav nav-on' : 'nav'} aria-current={active ? 'page' : undefined} onClick={() => setView({ name } as View)}>
      {label}
    </button>
  );

  const cloudOn = authSnap.status !== 'desactivado';
  const showMigration = userId && pending && pending.jobs + pending.vehicles > 0;

  return (
    <div className="app">
      <header className="top no-print">
        <span className="brand">
          <span className="logo" aria-hidden="true" />
          [Marca]
        </span>
        <nav>
          {tab('cotizar', 'Cotizar', view.name === 'cotizar' || view.name === 'nueva')}
          {tab('trabajos', 'Mis trabajos', view.name === 'trabajos' || view.name === 'ver')}
          {tab('vehiculos', 'Mi vehículo', view.name === 'vehiculos')}
          {cloudOn ? tab('cuenta', userId ? 'Cuenta ✓' : 'Ingresar', view.name === 'cuenta') : null}
          {FEATURE_FLAGS.modulosCargaRecursos ? tab('modulos', 'Carga (prueba)', view.name === 'modulos') : null}
        </nav>
      </header>
      <div className="banner no-print" role="status">
        {simulated ? (
          <>
            Versión de prueba: estas distancias y tiempos son <strong>simulados</strong>. No los uses para cobrar sin revisarlos.
          </>
        ) : (
          <>Versión de prueba, aún no publicada.</>
        )}
        {cloudOn && !userId ? <> Sin cuenta: tus datos quedan solo en este navegador, sin respaldo en la nube.</> : null}
      </div>
      {showMigration ? (
        <div className="notice migration no-print" role="status">
          <span>
            Este navegador tiene {pending.jobs} cotizaciones y {pending.vehicles} vehículos que no están en tu cuenta.
          </span>
          <button type="button" className="btn2 small" disabled={migration.busy} onClick={() => void migrate()}>
            {migration.busy ? 'Copiando…' : 'Copiar a mi cuenta'}
          </button>
        </div>
      ) : null}
      {userId && pending && pending.deferred.length > 0 && !migration.message ? (
        // Las diferidas se informan, pero NO son pendientes de copia: no hay botón ni se repite como tarea.
        <p className="sub migration no-print" data-testid="copia-diferidas">
          {avisoDiferidas(pending.deferred)}
        </p>
      ) : null}
      {migration.message ? <p className="notice migration no-print">{migration.message}</p> : null}
      {loadFailure ? <p className="warn migration no-print">{loadFailure}</p> : null}
      {draftOffer && (currentOwner === 'local' || cuentaConCarga) ? (
        <DraftBanner
          draft={draftOffer}
          reemplaza={session.hasDraftContent()}
          onRecover={() => {
            session.restoreDraft(draftOffer.data);
            offerPending.current = false;
            setDraftOffer(null);
          }}
          onDiscard={() => {
            draftStore.clear(currentOwner);
            offerPending.current = false;
            setDraftOffer(null);
          }}
        />
      ) : null}
      {draftNotice ? (
        <p className="warn migration no-print" role="alert">
          {draftNotice}
        </p>
      ) : null}
      <main>
        {(view.name === 'cotizar' || view.name === 'nueva') && !showDraft ? <p className="sub layout">Cargando…</p> : null}
        {view.name === 'cotizar' && showDraft ? (
          <Calculator
            session={session}
            vehicles={vehicles}
            onManageVehicles={() => setView({ name: 'vehiculos' })}
            onCreateQuote={() => setView({ name: 'nueva', owner: currentOwner })}
            cargoEnabled={cargoOn && (currentOwner === 'local' || cuentaConCarga)}
          />
        ) : null}
        {view.name === 'nueva' && showDraft && view.owner === currentOwner ? (
          <QuoteForm
            session={session}
            repository={quoteRepository}
            cargoEnabled={cargoOn && (currentOwner === 'local' || cuentaConCarga)}
            onSaved={(job, savedWith) => {
              // I-1b: emitir en el navegador borra el borrador y CANCELA todo autoguardado pendiente
              // (reauditoría de 230ad6e, P1). Solo tras un guardado exitoso: un error no llega aquí.
              if (guardarBorrador && (savedWith.kind === 'local' || cuentaConCarga)) {
                // El dueño del repositorio con que se EMITIÓ (C1), no la identidad actual.
                const dueno = savedWith instanceof CloudQuoteRepository ? savedWith.ownerId : 'local';
                const a = autosaverRef.current;
                if (a && a.session === session) a.saver.emitted(dueno);
                else draftStore.clear(dueno);
              }
              // Un guardado iniciado con otra cuenta no abre su cotización en la cuenta actual.
              if (savedWith !== quoteRepoRef.current) return;
              setView({ name: 'ver', job, owner: ownerOf(userId) });
            }}
            onCancel={() => setView({ name: 'cotizar' })}
          />
        ) : null}
        {view.name === 'trabajos' ? (
          <History key={quoteRepository.kind + (userId ?? '')} repository={quoteRepository} onOpen={(job) => setView({ name: 'ver', job, owner: currentOwner })} />
        ) : null}
        {view.name === 'ver' && view.owner === currentOwner ? (
          <QuoteView job={view.job} repository={quoteRepository} onBack={() => setView({ name: 'trabajos' })} />
        ) : null}
        {view.name === 'vehiculos' ? (
          <VehiclesView
            key={userId ?? 'local'}
            repository={vehicleRepository}
            where={userId ? 'nube' : 'local'}
            vehicles={vehicles}
            defaultId={defaultVehicleId}
            onChanged={refreshVehicles}
            onUse={(v) => {
              session.selectVehicle(v);
              setView({ name: 'cotizar' });
            }}
          />
        ) : null}
        {/* Sin conexión con el cotizador ni con el guardado (A-66). */}
        {FEATURE_FLAGS.modulosCargaRecursos && view.name === 'modulos' ? <ModulesPreview /> : null}
        {view.name === 'cuenta' ? <AccountView auth={auth} testPasswordLogin={cloudConfig?.testPasswordLogin ?? false} /> : null}
      </main>
    </div>
  );
}
