/**
 * Separación entre costos internos y cotización al cliente (A-29).
 * `toClientQuote` copia SOLO los campos de la lista blanca: nada de combustible,
 * desgaste, gastos fijos, remuneración objetivo, margen ni km/minutos del proveedor.
 */
export interface BusinessProfile {
  name: string;
  phone: string;
  email: string;
}

import type { SnapshotV2, SnapshotV3, SnapshotV4 } from './snapshot';

export type JobStatus = 'borrador' | 'enviada' | 'aceptada' | 'rechazada' | 'realizada';

/** Registro interno del trabajo (solo para el transportista). */
export interface JobRecord {
  id: string;
  /** Número INTERNO, único por cuenta (en la nube lo asigna la base; A-47). */
  number: number;
  /**
   * Número EMITIDO: el que figura en el documento que recibió el cliente. Solo difiere del
   * interno en cotizaciones importadas cuyo número ya estaba ocupado en la cuenta. Nunca se
   * cambia después de emitir. Ausente = igual al interno.
   */
  issuedNumber?: number;
  createdAt: string;
  clientName: string;
  serviceDescription: string;
  includes: string;
  conditions: string;
  validUntil: string;
  serviceDate: string;
  originLabel: string;
  destinationLabel: string;
  netPrice: number;
  tax: { ruleId: string; amount: number } | null;
  status: JobStatus;
  /** El pago se registra aparte: «aceptada» no es «pagada». */
  payment: 'pendiente' | 'recibido';
  /**
   * Copia de los datos del emisor al momento de emitir. Opcional solo por compatibilidad
   * con registros anteriores a esta versión.
   */
  issuer?: BusinessProfile;
  /** Direcciones escritas por el usuario (dato propio), para el enlace «Ver ruta en Google Maps». */
  waypoints: Array<{ role: 'base' | 'A' | 'B'; address: string }>;
  /**
   * Datos internos: nunca llegan al cliente. Versionados (docs/21 §6): v1 sin `schemaVersion`
   * (todo lo emitido hasta hoy) o v2 con inventario y recursos (I-1, solo en el navegador).
   */
  internal: JobInternal;
}

/** Snapshot interno v1 (el formato de todas las cotizaciones emitidas antes de I-1). */
export interface JobInternalV1 {
    routeSource: 'simulado' | 'google' | 'declarado' | 'mixto';
    /** Km y minutos solo si su retención lo permite (A-38); si no, null. */
    km: number | null;
    minutes: number | null;
    costEstimate: number;
    costType: 'estimado' | 'cotaInferior' | 'cotaSuperior';
    suggestedPrice: number;
    margin: number;
    missing: string[];
    engineVersion: string;
    /** Vehículo usado y valores aplicados en esta cotización (dato propio, interno). */
    vehicle?: {
      id: string;
      name: string;
      type: 'camioneta' | 'furgon' | 'camionLiviano';
      fuel: 'gasolina' | 'diesel' | 'otro';
      kmPerL: number | null;
      wearPerKm: number | null;
      /** Campos ajustados solo para esta cotización. */
      adjusted: string[];
    } | null;
  }

/** v3 (A-88): toda cotización nueva sin detalle de carga; guarda parámetros y procedencia (`economia`). */
export type JobInternal = JobInternalV1 | SnapshotV2 | SnapshotV3 | SnapshotV4;

/** ¿Es un snapshot v2? (Una v1 no tiene `schemaVersion`.) */
export function isSnapshotV2(internal: JobInternal): internal is SnapshotV2 {
  return (internal as { schemaVersion?: unknown }).schemaVersion === 2;
}

/** ¿Es un snapshot v3 (A-88)? */
export function isSnapshotV3(internal: JobInternal): internal is SnapshotV3 {
  return (internal as { schemaVersion?: unknown }).schemaVersion === 3;
}

export interface ClientQuote {
  number: number;
  issuedAt: string;
  businessName: string;
  businessPhone: string;
  businessEmail: string;
  clientName: string;
  serviceDescription: string;
  includes: string;
  conditions: string;
  validUntil: string;
  serviceDate: string;
  originLabel: string;
  destinationLabel: string;
  netPrice: number;
  taxAmount: number | null;
  total: number;
}

/** Lista blanca: si se agrega un campo, la prueba de separación falla hasta revisarlo. */
export const CLIENT_QUOTE_KEYS = [
  'number',
  'issuedAt',
  'businessName',
  'businessPhone',
  'businessEmail',
  'clientName',
  'serviceDescription',
  'includes',
  'conditions',
  'validUntil',
  'serviceDate',
  'originLabel',
  'destinationLabel',
  'netPrice',
  'taxAmount',
  'total',
] as const satisfies ReadonlyArray<keyof ClientQuote>;

/**
 * Usa la copia del emisor guardada en el registro; `fallbackIssuer` solo se usa para
 * registros antiguos que no la tienen.
 */
export function toClientQuote(job: JobRecord, fallbackIssuer?: BusinessProfile): ClientQuote {
  const taxAmount = job.tax ? job.tax.amount : null;
  const issuer = job.issuer ?? fallbackIssuer ?? { name: '', phone: '', email: '' };
  return {
    // El documento muestra SIEMPRE el número emitido (A-47).
    number: job.issuedNumber ?? job.number,
    issuedAt: job.createdAt,
    businessName: issuer.name,
    businessPhone: issuer.phone,
    businessEmail: issuer.email,
    clientName: job.clientName,
    serviceDescription: job.serviceDescription,
    includes: job.includes,
    conditions: job.conditions,
    validUntil: job.validUntil,
    serviceDate: job.serviceDate,
    originLabel: job.originLabel,
    destinationLabel: job.destinationLabel,
    netPrice: job.netPrice,
    taxAmount,
    total: job.netPrice + (taxAmount ?? 0),
  };
}

/**
 * Precio para el cliente (A-81, H1): EL MISMO texto en el documento/PDF, el enlace público, WhatsApp y el
 * historial. Las cotizaciones nuevas tienen precio entero (`PRICE_LIMIT`) y se ven en pesos, sin decimales.
 * Un registro HISTÓRICO con decimales (anterior a la regla) no se reescribe ni se redondea: se muestra tal
 * como se guardó, con sus decimales, en todos los canales por igual (caso legado explícito; el dueño ve un
 * aviso en sus vistas internas). Antes, el PDF lo redondeaba y WhatsApp no: el cliente veía dos precios.
 */
export function formatPrecioCliente(n: number): string {
  const v = n === 0 ? 0 : n; // −0 → 0 (C-2)
  return `$${new Intl.NumberFormat('es-CL', { maximumFractionDigits: Number.isInteger(v) ? 0 : 10 }).format(v)}`;
}

/** ¿Precio histórico con decimales, guardado antes de la regla de pesos enteros (A-81)? */
export const esPrecioLegado = (n: number): boolean => !Number.isInteger(n);

/** Aviso para el dueño (no para el cliente) de un precio histórico con decimales. */
export const PRECIO_LEGADO_AVISO =
  'Precio histórico con decimales, guardado antes de la regla de pesos enteros. Se muestra tal como se guardó, igual en el PDF, WhatsApp y el enlace; no se modificó.';

const clp = formatPrecioCliente;

/** Leyenda fija aprobada por el propietario (A-51): la cotización no es un documento tributario. */
export const QUOTE_LEGAL_NOTICE = 'Esta cotización no es factura ni boleta.';

/** Texto para WhatsApp, construido solo desde la cotización al cliente. */
export function whatsappText(q: ClientQuote): string {
  const lines = [
    `Cotización N° ${String(q.number).padStart(4, '0')} — ${q.businessName}`,
    `Cliente: ${q.clientName}`,
    `Servicio: ${q.serviceDescription}`,
    `Recorrido: ${q.originLabel} → ${q.destinationLabel}`,
    q.serviceDate ? `Fecha del servicio: ${q.serviceDate}` : '',
    q.includes ? `Incluye: ${q.includes}` : '',
    q.taxAmount === null
      ? `Precio total: ${clp(q.netPrice)}`
      : `Neto ${clp(q.netPrice)} + IVA ${clp(q.taxAmount)} = Total ${clp(q.total)}`,
    q.validUntil ? `Válida hasta: ${q.validUntil}` : '',
    q.conditions ? `Condiciones: ${q.conditions}` : '',
    QUOTE_LEGAL_NOTICE,
  ];
  return lines.filter(Boolean).join('\n');
}

export function whatsappUrl(q: ClientQuote): string {
  return `https://wa.me/?text=${encodeURIComponent(whatsappText(q))}`;
}
