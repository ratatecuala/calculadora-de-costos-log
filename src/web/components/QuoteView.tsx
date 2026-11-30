import { useEffect, useState } from 'react';
import { esPrecioLegado, formatPrecioCliente, PRECIO_LEGADO_AVISO, toClientQuote, whatsappUrl, type BusinessProfile, type ClientQuote, type JobRecord } from '../../shared/clientQuote';
import { googleMapsDirectionsUrl } from '../../shared/mapsUrl';
import { readSnapshot } from '../../shared/snapshot';
import { CloudQuoteRepository, type QuoteShare } from '../cloud/quotes';
import { FEATURE_FLAGS } from '../featureFlags';
import { CoberturaGuardada } from './CoberturaGuardada';
import { formatDate } from '../format';
import type { QuoteRepository } from '../storage';

interface Props {
  job: JobRecord;
  repository: QuoteRepository;
  onBack: () => void;
}

/**
 * Vista de la cotización: solo muestra la `ClientQuote` (lista blanca).
 * Los datos del emisor salen de la copia guardada al emitir, no del perfil actual.
 * PDF: impresión del navegador («Guardar como PDF»), sin servicios externos.
 */
export function QuoteView({ job, repository, onBack }: Props) {
  const [fallback, setFallback] = useState<BusinessProfile | undefined>(undefined);
  useEffect(() => {
    // Solo registros antiguos sin copia del emisor usan el perfil actual.
    if (job.issuer) return;
    void repository.getBusiness().then(setFallback, () => undefined);
  }, [job, repository]);
  const q = toClientQuote(job, fallback);
  const maps = googleMapsDirectionsUrl(job.waypoints);
  return (
    <div className="layout single">
      <div className="toolbar no-print">
        <button type="button" className="btn2" onClick={onBack}>
          Volver
        </button>
        <button type="button" className="btn2" onClick={() => window.print()}>
          Descargar PDF
        </button>
        <a className="btn" href={whatsappUrl(q)} target="_blank" rel="noreferrer">
          Enviar por WhatsApp
        </a>
        {maps ? (
          <a className="btn2" href={maps} target="_blank" rel="noreferrer">
            Ver ruta en Google Maps
          </a>
        ) : null}
      </div>
      <p className="sub no-print">Para el PDF, elige «Guardar como PDF» en la ventana de impresión.</p>
      {job.issuedNumber !== undefined && job.issuedNumber !== job.number ? (
        <p className="notice no-print">
          En tu historial es la N° {String(job.number).padStart(4, '0')}. El documento conserva el número con que se emitió al cliente: N°{' '}
          {String(job.issuedNumber).padStart(4, '0')}.
        </p>
      ) : null}
      {esPrecioLegado(job.netPrice) ? (
        <p className="notice no-print" data-testid="precio-legado">
          {PRECIO_LEGADO_AVISO}
        </p>
      ) : null}
      {FEATURE_FLAGS.modalidadesA89 ? <CoberturaGuardada job={job} detalle /> : null}
      <InternalCargo job={job} />
      {repository instanceof CloudQuoteRepository ? <SharePanel repository={repository} jobId={job.id} /> : null}
      <QuoteDocument q={q} />
    </div>
  );
}

/**
 * Título de la pestaña mientras se ve la cotización. El navegador lo usa como nombre del PDF
 * («Guardar como PDF»); antes todos se llamaban «[Marca] · Cotizador de fletes» (QA UX, H-09).
 */
export function quoteDocumentTitle(q: Pick<ClientQuote, 'number' | 'clientName'>): string {
  const number = `Cotización N° ${String(q.number).padStart(4, '0')}`;
  return q.clientName.trim() ? `${number} · ${q.clientName.trim()}` : number;
}

/** Documento que ve el cliente (pantalla, PDF y enlace público). Solo recibe la ClientQuote. */
export function QuoteDocument({ q }: { q: ClientQuote }) {
  const title = quoteDocumentTitle(q);
  useEffect(() => {
    const previous = document.title;
    document.title = title;
    return () => {
      document.title = previous;
    };
  }, [title]);
  return (
    <article className="doc">
      <header className="doc-head">
        <div>
          <p className="doc-business">{q.businessName || '[Nombre comercial]'}</p>
          <p className="sub">{[q.businessPhone, q.businessEmail].filter(Boolean).join(' · ')}</p>
        </div>
        <div className="doc-number">
          <p className="sub">COTIZACIÓN</p>
          <p className="num">N° {String(q.number).padStart(4, '0')}</p>
        </div>
      </header>
      <div className="grid2 doc-grid">
        <Item label="Cliente" value={q.clientName} />
        <Item label="Emitida" value={formatDate(q.issuedAt)} />
        <Item label="Origen → destino" value={`${q.originLabel} → ${q.destinationLabel}`} />
        <Item label="Fecha del servicio" value={q.serviceDate ? formatDate(q.serviceDate) : 'Por confirmar'} />
      </div>
      <div className="doc-box">
        <p>
          <strong>Servicio:</strong> {q.serviceDescription}
        </p>
        {q.includes ? (
          <p>
            <strong>Incluye:</strong> {q.includes}
          </p>
        ) : null}
        {q.conditions ? (
          <p>
            <strong>Condiciones:</strong> {q.conditions}
          </p>
        ) : null}
      </div>
      <div className="doc-total">
        {q.taxAmount === null ? (
          <div className="ln strong">
            <span>Precio total</span>
            <span className="num">{formatPrecioCliente(q.netPrice)}</span>
          </div>
        ) : (
          <>
            <div className="ln">
              <span>Neto</span>
              <span className="num">{formatPrecioCliente(q.netPrice)}</span>
            </div>
            <div className="ln">
              <span>IVA</span>
              <span className="num">{formatPrecioCliente(q.taxAmount)}</span>
            </div>
            <div className="ln strong">
              <span>Total</span>
              <span className="num">{formatPrecioCliente(q.total)}</span>
            </div>
          </>
        )}
      </div>
      {q.validUntil ? <p className="sub">Válida hasta {formatDate(q.validUntil)}.</p> : null}
      <p className="sub doc-legal">Esta cotización no es factura ni boleta.</p>
    </article>
  );
}

/** Enlaces públicos: el token se muestra UNA vez (en la base solo queda su hash). */
function SharePanel({ repository, jobId }: { repository: CloudQuoteRepository; jobId: string }) {
  const [shares, setShares] = useState<QuoteShare[]>([]);
  const [link, setLink] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);

  const reload = () => repository.listShares(jobId).then(setShares, (e: unknown) => setFailure(e instanceof Error ? e.message : 'Error'));
  useEffect(() => {
    void reload();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [jobId]);

  const create = async () => {
    setBusy(true);
    setFailure(null);
    setCopied(false);
    try {
      const token = await repository.createShare(jobId, 30);
      setLink(`${window.location.origin}/c/${token}`);
      await reload();
    } catch (e) {
      setFailure(e instanceof Error ? e.message : 'No se pudo crear el enlace.');
    } finally {
      setBusy(false);
    }
  };

  const revoke = async (id: string) => {
    setFailure(null);
    try {
      await repository.revokeShare(id);
      setLink(null);
      await reload();
    } catch (e) {
      setFailure(e instanceof Error ? e.message : 'No se pudo desactivar el enlace.');
    }
  };

  const active = shares.filter((s) => !s.revokedAt && (!s.expiresAt || new Date(s.expiresAt) > new Date()));
  return (
    <div className="card no-print">
      <h2 className="sec">Enlace para tu cliente</h2>
      <p className="sub">Tu cliente verá solo esta cotización: sin tus costos, combustible ni margen. El enlace dura 30 días y puedes desactivarlo cuando quieras.</p>
      {link ? (
        <div className="notice">
          <p className="share-link">{link}</p>
          <button
            type="button"
            className="btn2 small"
            onClick={() => void navigator.clipboard?.writeText(link).then(() => setCopied(true), () => setCopied(false))}
          >
            {copied ? 'Copiado' : 'Copiar enlace'}
          </button>
          <p className="sub">Guárdalo ahora: por seguridad no lo volveremos a mostrar.</p>
        </div>
      ) : null}
      <div className="row-gap">
        <button type="button" className="btn2 small" disabled={busy} onClick={() => void create()}>
          {busy ? 'Creando…' : 'Crear enlace'}
        </button>
      </div>
      {active.length > 0 ? (
        <div className="results">
          {active.map((s) => (
            <div className="ln" key={s.id}>
              <span className="sub">
                Enlace activo desde {formatDate(s.createdAt)}
                {s.expiresAt ? ` · vence ${formatDate(s.expiresAt)}` : ''}
              </span>
              <button type="button" className="link-btn danger-text" onClick={() => void revoke(s.id)}>
                Desactivar
              </button>
            </div>
          ))}
        </div>
      ) : null}
      {failure ? (
        <p className="warn" role="alert">
          {failure}
        </p>
      ) : null}
    </div>
  );
}

function Item({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <span className="sub">{label}</span>
      <p className="doc-value">{value}</p>
    </div>
  );
}

const nf = (v: number, d = 1) => new Intl.NumberFormat('es-CL', { maximumFractionDigits: d }).format(v);

/**
 * Detalle de carga INTERNO de una cotización v2 (I-1). Fuera del documento y de la impresión
 * (`no-print`): el PDF, el enlace y WhatsApp siguen saliendo solo de la lista blanca (D-I7).
 * Una cotización v1 no muestra nada nuevo.
 */
function InternalCargo({ job }: { job: JobRecord }) {
  const r = readSnapshot(job.internal);
  if (!r.ok || r.sourceVersion !== 2 || !r.view.cargo) return null;
  const c = r.view.cargo;
  const t = c.totals;
  return (
    <div className="card internal no-print" data-testid="detalle-carga-interno">
      <div className="row-between">
        <h2 className="sec">Detalle de la carga</h2>
        <span className="tag tag-internal">Solo para ti</span>
      </div>
      <p>
        {c.mode === 'rapido' ? c.summary || 'Modo rápido' : `${t.lines} ${t.lines === 1 ? 'objeto' : 'objetos'}`}
        {t.weightKg !== null ? ` · ${t.linesWithWeight < t.lines ? '≥ ' : ''}${nf(t.weightKg)} kg` : ''}
        {t.volumeM3 !== null ? ` · ${t.linesWithVolume < t.lines ? '≥ ' : ''}${nf(t.volumeM3, 3)} m³` : ''}
      </p>
      {c.items && c.items.length ? (
        <ul className="sub">
          {c.items.slice(0, 10).map((it, i) => (
            <li key={i}>
              {it.qty} × {it.description}
            </li>
          ))}
          {c.items.length > 10 ? <li>y {c.items.length - 10} más</li> : null}
        </ul>
      ) : null}
      <p className="sub">El cliente no ve este detalle: el documento muestra solo «Servicio» e «Incluye».</p>
    </div>
  );
}
