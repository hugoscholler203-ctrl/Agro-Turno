import type { AgronomistSettings, Appointment, TimeWindow, WaitlistEntry, WaitlistPriority } from '../types';
import { diffDaysISO, parseISODate } from './validation';

const PRIORITY_WEIGHT: Record<WaitlistPriority, number> = {
  alta: 3,
  normal: 2,
  flexible: 1,
};

function hhmmToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

function minutesToHHMM(totalMinutes: number): string {
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function getTimeWindowForSlot(timeSlot: string): Exclude<TimeWindow, 'cualquiera'> {
  return hhmmToMinutes(timeSlot) < 13 * 60 ? 'manana' : 'tarde';
}

export function generateDailySlots(dateISO: string, settings: AgronomistSettings): string[] {
  const dayOfWeek = parseISODate(dateISO).getDay();
  if (!settings.workDays.includes(dayOfWeek)) {
    return [];
  }

  const start = hhmmToMinutes(settings.workStart);
  const end = hhmmToMinutes(settings.workEnd);
  const step = Math.max(30, settings.slotDurationMinutes || 60);
  const lunchStart = settings.lunchBreakEnabled ? hhmmToMinutes(settings.lunchStart) : -1;
  const lunchEnd = settings.lunchBreakEnabled ? hhmmToMinutes(settings.lunchEnd) : -1;

  const slots: string[] = [];
  for (let current = start; current + step <= end; current += step) {
    if (
      settings.lunchBreakEnabled &&
      lunchEnd > lunchStart &&
      current < lunchEnd &&
      current + step > lunchStart
    ) {
      continue;
    }
    slots.push(minutesToHHMM(current));
  }
  return slots;
}

export function getOccupiedSlotMap(appointments: Appointment[], dateISO: string): Map<string, Appointment> {
  const map = new Map<string, Appointment>();
  for (const appt of appointments) {
    if (appt.date === dateISO && appt.status !== 'cancelada') {
      map.set(appt.timeSlot, appt);
    }
  }
  return map;
}

export function getOpenSlotsForDate(
  dateISO: string,
  settings: AgronomistSettings,
  appointments: Appointment[],
): string[] {
  const allSlots = generateDailySlots(dateISO, settings);
  const occupied = getOccupiedSlotMap(appointments, dateISO);
  return allSlots.filter((slot) => !occupied.has(slot));
}

function getCreatedAtMillis(entry: WaitlistEntry): number {
  if (entry.createdAt && typeof entry.createdAt.toMillis === 'function') {
    return entry.createdAt.toMillis();
  }
  return 0;
}

export function isWaitlistCompatibleWithSlot(
  entry: WaitlistEntry,
  dateISO: string,
  timeSlot: string,
): boolean {
  if (entry.status !== 'esperando') return false;

  const dayDelta = Math.abs(diffDaysISO(entry.preferredDate, dateISO));
  if (dayDelta > entry.flexibleDays) return false;

  if (entry.timeWindow !== 'cualquiera') {
    const slotWindow = getTimeWindowForSlot(timeSlot);
    if (slotWindow !== entry.timeWindow) return false;
  }

  return true;
}

export function sortWaitlistQueue(
  entries: WaitlistEntry[],
  prioritizeEmergencies = true,
): WaitlistEntry[] {
  return [...entries].sort((a, b) => {
    if (prioritizeEmergencies) {
      const pDiff = PRIORITY_WEIGHT[b.priority] - PRIORITY_WEIGHT[a.priority];
      if (pDiff !== 0) return pDiff;
    }
    const dateCmp = a.preferredDate.localeCompare(b.preferredDate);
    if (dateCmp !== 0) return dateCmp;
    return getCreatedAtMillis(a) - getCreatedAtMillis(b);
  });
}

export function findBestWaitlistMatch(
  waitlist: WaitlistEntry[],
  dateISO: string,
  timeSlot: string,
  prioritizeEmergencies = true,
): WaitlistEntry | null {
  const candidates = waitlist.filter((entry) =>
    isWaitlistCompatibleWithSlot(entry, dateISO, timeSlot),
  );
  if (candidates.length === 0) return null;

  candidates.sort((a, b) => {
    const exactA = a.preferredDate === dateISO ? 1 : 0;
    const exactB = b.preferredDate === dateISO ? 1 : 0;
    if (prioritizeEmergencies) {
      const pDiff = PRIORITY_WEIGHT[b.priority] - PRIORITY_WEIGHT[a.priority];
      if (pDiff !== 0) return pDiff;
    }
    if (exactB !== exactA) return exactB - exactA;
    const distA = Math.abs(diffDaysISO(a.preferredDate, dateISO));
    const distB = Math.abs(diffDaysISO(b.preferredDate, dateISO));
    if (distA !== distB) return distA - distB;
    return getCreatedAtMillis(a) - getCreatedAtMillis(b);
  });

  return candidates[0];
}

export function planAutoFillForDate(
  dateISO: string,
  settings: AgronomistSettings,
  appointments: Appointment[],
  waitlist: WaitlistEntry[],
): Array<{ timeSlot: string; entry: WaitlistEntry }> {
  const openSlots = getOpenSlotsForDate(dateISO, settings, appointments);
  const usedIds = new Set<string>();
  const matches: Array<{ timeSlot: string; entry: WaitlistEntry }> = [];

  for (const slot of openSlots) {
    const remaining = waitlist.filter((item) => !usedIds.has(item.id));
    const match = findBestWaitlistMatch(
      remaining,
      dateISO,
      slot,
      settings.prioritizeEmergencies,
    );
    if (match) {
      usedIds.add(match.id);
      matches.push({ timeSlot: slot, entry: match });
    }
  }
  return matches;
}

const WEEKDAYS_SHORT = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
const WEEKDAYS_LONG = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
const MONTHS_SHORT = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const MONTHS_LONG = [
  'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
  'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre',
];

export function formatWeekdayShort(dateISO: string): string {
  return WEEKDAYS_SHORT[parseISODate(dateISO).getDay()];
}

export function formatDayNumber(dateISO: string): string {
  return String(parseISODate(dateISO).getDate());
}

export function formatDateLongES(dateISO: string): string {
  const d = parseISODate(dateISO);
  return `${WEEKDAYS_LONG[d.getDay()]} ${d.getDate()} de ${MONTHS_LONG[d.getMonth()]}`;
}

export function formatDateShortES(dateISO: string): string {
  const d = parseISODate(dateISO);
  return `${d.getDate()} ${MONTHS_SHORT[d.getMonth()]}`;
}

export function buildWhatsAppUrl(
  phone: string,
  template: string,
  vars: {
    nombre: string;
    fecha: string;
    hora: string;
    finca: string;
    servicio: string;
  },
): string | null {
  const digits = phone.replace(/[^\d]/g, '');
  if (!digits) return null;
  const message = template
    .replaceAll('{nombre}', vars.nombre)
    .replaceAll('{fecha}', formatDateLongES(vars.fecha))
    .replaceAll('{hora}', vars.hora)
    .replaceAll('{finca}', vars.finca)
    .replaceAll('{servicio}', vars.servicio);
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}
