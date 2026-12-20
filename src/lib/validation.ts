import type { AgronomistSettings, SlotDurationOption, TimeWindow, WaitlistPriority } from '../types';

export const LIMITS = {
  idMax: 128,
  nameMax: 100,
  farmNameMax: 120,
  cropTypeMax: 60,
  zoneMax: 120,
  specialtyMax: 120,
  serviceTypeMax: 80,
  phoneMax: 30,
  emailMax: 120,
  notesMax: 500,
  whatsappTemplateMax: 600,
  hectaresMax: 100000,
  maxWaitDaysMin: 1,
  maxWaitDaysMax: 60,
  durationMin: 15,
  durationMax: 240,
} as const;

export const REGEX = {
  id: /^[a-zA-Z0-9_-]+$/,
  timeHHMM: /^([01][0-9]|2[0-3]):[0-5][0-9]$/,
  dateISO: /^\d{4}-\d{2}-\d{2}$/,
  phone: /^[0-9+()\-\s]*$/,
} as const;

export const CROP_OPTIONS = [
  'Olivar',
  'Viñedo',
  'Cítricos',
  'Hortalizas',
  'Cereal',
  'Frutales',
  'Invernadero',
  'Almendro',
  'Aguacate',
  'Otro cultivo',
] as const;

export const SERVICE_OPTIONS = [
  'Diagnóstico fitosanitario',
  'Plan de fertilización',
  'Revisión de riego',
  'Análisis de suelo',
  'Control biológico de plagas',
  'Asesoría de poda y manejo',
  'Certificación ecológica',
  'Visita de urgencia',
] as const;

export const SLOT_DURATION_OPTIONS: SlotDurationOption[] = [30, 45, 60, 90, 120];

export const PRIORITY_LABELS: Record<WaitlistPriority, string> = {
  alta: 'Alta · Urgencia',
  normal: 'Normal',
  flexible: 'Flexible',
};

export const TIME_WINDOW_LABELS: Record<TimeWindow, string> = {
  cualquiera: 'Cualquier horario',
  manana: 'Mañana (antes 13:00)',
  tarde: 'Tarde (desde 13:00)',
};

export const DEFAULT_WHATSAPP_TEMPLATE =
  'Hola {nombre}, se liberó un espacio en mi agenda agronómica y tu solicitud quedó confirmada automáticamente para el {fecha} a las {hora} en {finca} ({servicio}). ¿Me confirmas que puedes recibirme?';

export function buildDefaultSettings(ownerId: string, displayName?: string | null): AgronomistSettings {
  return {
    id: ownerId,
    ownerId,
    agronomistName: sanitizeString(displayName || 'Ingeniero Agrónomo', LIMITS.nameMax) || 'Ingeniero Agrónomo',
    specialty: 'Sanidad vegetal y nutrición de cultivos',
    coverageZone: 'Valle agrícola y fincas cercanas',
    workDays: [1, 2, 3, 4, 5, 6],
    workStart: '08:00',
    workEnd: '17:00',
    lunchBreakEnabled: true,
    lunchStart: '13:00',
    lunchEnd: '14:00',
    slotDurationMinutes: 60,
    autoPromoteEnabled: true,
    prioritizeEmergencies: true,
    maxWaitDays: 14,
    whatsappTemplate: DEFAULT_WHATSAPP_TEMPLATE,
  };
}

export function sanitizeString(value: string, maxLen: number): string {
  return value.trim().replace(/\s+/g, ' ').slice(0, maxLen);
}

export function sanitizeMultiline(value: string, maxLen: number): string {
  return value.trim().slice(0, maxLen);
}

export function sanitizePhone(value: string): string {
  return value.replace(/[^0-9+()\-\s]/g, '').trim().slice(0, LIMITS.phoneMax);
}

export function clampNumber(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

export function generateDocId(prefix: string): string {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 16)
      : Math.random().toString(36).slice(2, 12);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

export function toISODate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function parseISODate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1, 12, 0, 0, 0);
}

export function addDaysISO(iso: string, days: number): string {
  const d = parseISODate(iso);
  d.setDate(d.getDate() + days);
  return toISODate(d);
}

export function diffDaysISO(fromISO: string, toISO: string): number {
  const a = parseISODate(fromISO).getTime();
  const b = parseISODate(toISO).getTime();
  return Math.round((b - a) / 86_400_000);
}
