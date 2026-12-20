import {
  deleteDoc,
  doc,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import type {
  AgronomistSettings,
  Appointment,
  Farmer,
  WaitlistEntry,
  WaitlistPriority,
} from '../types';
import { db, handleFirestoreError, OperationType } from './firebase';
import { findBestWaitlistMatch, planAutoFillForDate } from './scheduler';
import {
  addDaysISO,
  clampNumber,
  generateDocId,
  LIMITS,
  sanitizeMultiline,
  sanitizePhone,
  sanitizeString,
  toISODate,
} from './validation';

export async function saveSettings(
  ownerId: string,
  input: Omit<AgronomistSettings, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
  isExisting: boolean,
): Promise<void> {
  const path = 'settings';
  const ref = doc(db, path, ownerId);
  const cleanDays = Array.from(new Set(input.workDays.filter((d) => d >= 0 && d <= 6))).sort((a, b) => a - b);
  const payload = {
    agronomistName: sanitizeString(input.agronomistName, LIMITS.nameMax) || 'Ingeniero Agrónomo',
    specialty: sanitizeString(input.specialty, LIMITS.specialtyMax),
    coverageZone: sanitizeString(input.coverageZone, LIMITS.zoneMax),
    workDays: cleanDays,
    workStart: input.workStart,
    workEnd: input.workEnd,
    lunchBreakEnabled: Boolean(input.lunchBreakEnabled),
    lunchStart: input.lunchStart,
    lunchEnd: input.lunchEnd,
    slotDurationMinutes: input.slotDurationMinutes,
    autoPromoteEnabled: Boolean(input.autoPromoteEnabled),
    prioritizeEmergencies: Boolean(input.prioritizeEmergencies),
    maxWaitDays: clampNumber(Math.round(input.maxWaitDays), LIMITS.maxWaitDaysMin, LIMITS.maxWaitDaysMax),
    whatsappTemplate: sanitizeMultiline(input.whatsappTemplate, LIMITS.whatsappTemplateMax),
    updatedAt: serverTimestamp(),
  };
  try {
    if (isExisting) {
      await updateDoc(ref, payload);
    } else {
      await setDoc(ref, {
        ownerId,
        ...payload,
        createdAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, isExisting ? OperationType.UPDATE : OperationType.CREATE, `${path}/${ownerId}`);
  }
}

export interface FarmerInput {
  name: string;
  farmName: string;
  cropType: string;
  hectares: number;
  zone: string;
  phone: string;
  email: string;
  notes: string;
}

export async function createFarmer(ownerId: string, input: FarmerInput): Promise<Farmer> {
  const id = generateDocId('frm');
  const path = 'farmers';
  const ref = doc(db, path, id);
  const clean: FarmerInput = {
    name: sanitizeString(input.name, LIMITS.nameMax),
    farmName: sanitizeString(input.farmName, LIMITS.farmNameMax),
    cropType: sanitizeString(input.cropType, LIMITS.cropTypeMax) || 'Otro cultivo',
    hectares: clampNumber(Number(input.hectares) || 0, 0, LIMITS.hectaresMax),
    zone: sanitizeString(input.zone, LIMITS.zoneMax),
    phone: sanitizePhone(input.phone),
    email: sanitizeString(input.email, LIMITS.emailMax),
    notes: sanitizeMultiline(input.notes, LIMITS.notesMax),
  };
  try {
    await setDoc(ref, {
      ownerId,
      ...clean,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return { id, ownerId, ...clean };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `${path}/${id}`);
  }
}

export async function updateFarmer(farmerId: string, input: FarmerInput): Promise<void> {
  const path = 'farmers';
  const ref = doc(db, path, farmerId);
  try {
    await updateDoc(ref, {
      name: sanitizeString(input.name, LIMITS.nameMax),
      farmName: sanitizeString(input.farmName, LIMITS.farmNameMax),
      cropType: sanitizeString(input.cropType, LIMITS.cropTypeMax) || 'Otro cultivo',
      hectares: clampNumber(Number(input.hectares) || 0, 0, LIMITS.hectaresMax),
      zone: sanitizeString(input.zone, LIMITS.zoneMax),
      phone: sanitizePhone(input.phone),
      email: sanitizeString(input.email, LIMITS.emailMax),
      notes: sanitizeMultiline(input.notes, LIMITS.notesMax),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `${path}/${farmerId}`);
  }
}

export async function deleteFarmer(farmerId: string): Promise<void> {
  const path = 'farmers';
  try {
    await deleteDoc(doc(db, path, farmerId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `${path}/${farmerId}`);
  }
}

export interface AppointmentInput {
  farmer: Farmer;
  serviceType: string;
  date: string;
  timeSlot: string;
  durationMinutes: number;
  notes: string;
}

export async function createAppointment(ownerId: string, input: AppointmentInput): Promise<string> {
  const id = generateDocId('apt');
  const path = 'appointments';
  const ref = doc(db, path, id);
  try {
    await setDoc(ref, {
      ownerId,
      farmerId: input.farmer.id,
      farmerName: sanitizeString(input.farmer.name, LIMITS.nameMax),
      farmName: sanitizeString(input.farmer.farmName, LIMITS.farmNameMax),
      cropType: sanitizeString(input.farmer.cropType, LIMITS.cropTypeMax),
      phone: sanitizePhone(input.farmer.phone),
      serviceType: sanitizeString(input.serviceType, LIMITS.serviceTypeMax),
      date: input.date,
      timeSlot: input.timeSlot,
      durationMinutes: clampNumber(Math.round(input.durationMinutes), LIMITS.durationMin, LIMITS.durationMax),
      status: 'confirmada',
      notes: sanitizeMultiline(input.notes, LIMITS.notesMax),
      autoAssigned: false,
      fromWaitlistId: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `${path}/${id}`);
  }
}

export async function updateAppointmentDetails(
  appointmentId: string,
  input: {
    date: string;
    timeSlot: string;
    durationMinutes: number;
    serviceType: string;
    notes: string;
  },
): Promise<void> {
  const path = 'appointments';
  try {
    await updateDoc(doc(db, path, appointmentId), {
      date: input.date,
      timeSlot: input.timeSlot,
      durationMinutes: clampNumber(Math.round(input.durationMinutes), LIMITS.durationMin, LIMITS.durationMax),
      serviceType: sanitizeString(input.serviceType, LIMITS.serviceTypeMax),
      notes: sanitizeMultiline(input.notes, LIMITS.notesMax),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `${path}/${appointmentId}`);
  }
}

export async function completeAppointment(appointmentId: string, notes?: string): Promise<void> {
  const path = 'appointments';
  try {
    await updateDoc(doc(db, path, appointmentId), {
      status: 'completada',
      ...(notes !== undefined ? { notes: sanitizeMultiline(notes, LIMITS.notesMax) } : {}),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `${path}/${appointmentId}`);
  }
}

export interface CancelAutoAssignResult {
  promoted: WaitlistEntry | null;
  newAppointmentId: string | null;
}

/**
 * Cancels an appointment and, when auto-promote is enabled, atomically creates
 * the replacement appointment for the highest-priority compatible farmer on the
 * waitlist and marks their waitlist entry as assigned in the same writeBatch.
 */
export async function cancelAppointmentAndAutoAssign(
  ownerId: string,
  appointment: Appointment,
  waitlist: WaitlistEntry[],
  settings: AgronomistSettings,
): Promise<CancelAutoAssignResult> {
  const bestMatch = settings.autoPromoteEnabled
    ? findBestWaitlistMatch(
        waitlist,
        appointment.date,
        appointment.timeSlot,
        settings.prioritizeEmergencies,
      )
    : null;

  const batch = writeBatch(db);
  const aptRef = doc(db, 'appointments', appointment.id);
  batch.update(aptRef, {
    status: 'cancelada',
    updatedAt: serverTimestamp(),
  });

  let newAppointmentId: string | null = null;
  if (bestMatch) {
    newAppointmentId = generateDocId('apt');
    const newAptRef = doc(db, 'appointments', newAppointmentId);
    const waitRef = doc(db, 'waitlist', bestMatch.id);

    batch.set(newAptRef, {
      ownerId,
      farmerId: bestMatch.farmerId,
      farmerName: bestMatch.farmerName,
      farmName: bestMatch.farmName,
      cropType: bestMatch.cropType,
      phone: bestMatch.phone,
      serviceType: bestMatch.serviceType,
      date: appointment.date,
      timeSlot: appointment.timeSlot,
      durationMinutes: clampNumber(settings.slotDurationMinutes, LIMITS.durationMin, LIMITS.durationMax),
      status: 'confirmada',
      notes: sanitizeMultiline(
        bestMatch.notes
          ? `Asignada automáticamente desde lista de espera. ${bestMatch.notes}`
          : 'Asignada automáticamente desde lista de espera.',
        LIMITS.notesMax,
      ),
      autoAssigned: true,
      fromWaitlistId: bestMatch.id,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.update(waitRef, {
      status: 'asignada',
      assignedAppointmentId: newAppointmentId,
      assignedDate: appointment.date,
      assignedTime: appointment.timeSlot,
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
    return { promoted: bestMatch, newAppointmentId };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `appointments/${appointment.id}`);
  }
}

export interface WaitlistInput {
  farmer: Farmer;
  serviceType: string;
  preferredDate: string;
  timeWindow: 'cualquiera' | 'manana' | 'tarde';
  priority: WaitlistPriority;
  flexibleDays: number;
  notes: string;
}

export async function createWaitlistEntry(ownerId: string, input: WaitlistInput): Promise<string> {
  const id = generateDocId('wlt');
  const path = 'waitlist';
  try {
    await setDoc(doc(db, path, id), {
      ownerId,
      farmerId: input.farmer.id,
      farmerName: sanitizeString(input.farmer.name, LIMITS.nameMax),
      farmName: sanitizeString(input.farmer.farmName, LIMITS.farmNameMax),
      cropType: sanitizeString(input.farmer.cropType, LIMITS.cropTypeMax),
      phone: sanitizePhone(input.farmer.phone),
      serviceType: sanitizeString(input.serviceType, LIMITS.serviceTypeMax),
      preferredDate: input.preferredDate,
      timeWindow: input.timeWindow,
      priority: input.priority,
      flexibleDays: clampNumber(Math.round(input.flexibleDays), 0, LIMITS.maxWaitDaysMax),
      status: 'esperando',
      assignedAppointmentId: '',
      assignedDate: '',
      assignedTime: '',
      notes: sanitizeMultiline(input.notes, LIMITS.notesMax),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `${path}/${id}`);
  }
}

export async function updateWaitlistPriority(entryId: string, priority: WaitlistPriority): Promise<void> {
  try {
    await updateDoc(doc(db, 'waitlist', entryId), {
      priority,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `waitlist/${entryId}`);
  }
}

export async function expireWaitlistEntry(entryId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'waitlist', entryId), {
      status: 'expirada',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `waitlist/${entryId}`);
  }
}

export async function deleteWaitlistEntry(entryId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'waitlist', entryId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `waitlist/${entryId}`);
  }
}

export async function promoteWaitlistEntryToSlot(
  ownerId: string,
  entry: WaitlistEntry,
  dateISO: string,
  timeSlot: string,
  durationMinutes: number,
  autoAssigned = false,
): Promise<string> {
  const newAppointmentId = generateDocId('apt');
  const batch = writeBatch(db);
  batch.set(doc(db, 'appointments', newAppointmentId), {
    ownerId,
    farmerId: entry.farmerId,
    farmerName: entry.farmerName,
    farmName: entry.farmName,
    cropType: entry.cropType,
    phone: entry.phone,
    serviceType: entry.serviceType,
    date: dateISO,
    timeSlot,
    durationMinutes: clampNumber(durationMinutes, LIMITS.durationMin, LIMITS.durationMax),
    status: 'confirmada',
    notes: sanitizeMultiline(
      entry.notes
        ? `${autoAssigned ? 'Asignada automáticamente' : 'Promovida desde lista de espera'}. ${entry.notes}`
        : autoAssigned
          ? 'Asignada automáticamente desde lista de espera.'
          : 'Promovida desde lista de espera.',
      LIMITS.notesMax,
    ),
    autoAssigned,
    fromWaitlistId: entry.id,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.update(doc(db, 'waitlist', entry.id), {
    status: 'asignada',
    assignedAppointmentId: newAppointmentId,
    assignedDate: dateISO,
    assignedTime: timeSlot,
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    return newAppointmentId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `waitlist/${entry.id}`);
  }
}

export async function autoFillOpenSlotsForDate(
  ownerId: string,
  dateISO: string,
  settings: AgronomistSettings,
  appointments: Appointment[],
  waitlist: WaitlistEntry[],
): Promise<Array<{ timeSlot: string; entry: WaitlistEntry }>> {
  const matches = planAutoFillForDate(dateISO, settings, appointments, waitlist);
  if (matches.length === 0) return [];

  const batch = writeBatch(db);
  for (const { timeSlot, entry } of matches) {
    const newAppointmentId = generateDocId('apt');
    batch.set(doc(db, 'appointments', newAppointmentId), {
      ownerId,
      farmerId: entry.farmerId,
      farmerName: entry.farmerName,
      farmName: entry.farmName,
      cropType: entry.cropType,
      phone: entry.phone,
      serviceType: entry.serviceType,
      date: dateISO,
      timeSlot,
      durationMinutes: clampNumber(settings.slotDurationMinutes, LIMITS.durationMin, LIMITS.durationMax),
      status: 'confirmada',
      notes: sanitizeMultiline(
        entry.notes
          ? `Asignación automática por barrido de agenda. ${entry.notes}`
          : 'Asignación automática por barrido de agenda.',
        LIMITS.notesMax,
      ),
      autoAssigned: true,
      fromWaitlistId: entry.id,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'waitlist', entry.id), {
      status: 'asignada',
      assignedAppointmentId: newAppointmentId,
      assignedDate: dateISO,
      assignedTime: timeSlot,
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
    return matches;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `waitlist`);
  }
}

/**
 * Explicit user-triggered sample data loader (<= 10 total docs, runs atomically).
 * Never invoked automatically on mount.
 */
export async function loadSampleDataOnce(
  ownerId: string,
  settings: AgronomistSettings,
): Promise<void> {
  const today = toISODate(new Date());
  const tomorrow = addDaysISO(today, 1);

  const farmers = [
    {
      id: generateDocId('frm'),
      name: 'Carlos Mendoza',
      farmName: 'Finca Los Olivos',
      cropType: 'Olivar',
      hectares: 18.5,
      zone: 'Sierra Sur',
      phone: '+34 612 340 112',
      email: 'carlos.mendoza@ejemplo.es',
      notes: 'Riego por goteo sector B con alerta de humedad.',
    },
    {
      id: generateDocId('frm'),
      name: 'Lucía Herrera',
      farmName: 'Huerta El Mirador',
      cropType: 'Hortalizas',
      hectares: 6.2,
      zone: 'Vega Baja',
      phone: '+34 628 905 441',
      email: 'lucia.herrera@ejemplo.es',
      notes: 'Cultivo ecológico certificado; revisión quincenal.',
    },
    {
      id: generateDocId('frm'),
      name: 'Mateo Paredes',
      farmName: 'Viñedos La Loma',
      cropType: 'Viñedo',
      hectares: 24,
      zone: 'Valle Alto',
      phone: '+34 654 129 880',
      email: 'mateo.paredes@ejemplo.es',
      notes: 'Seguimiento preventivo de mildiu en brotación.',
    },
    {
      id: generateDocId('frm'),
      name: 'Rosa Salgado',
      farmName: 'Cítricos Santa Clara',
      cropType: 'Cítricos',
      hectares: 12,
      zone: 'Costa Este',
      phone: '+34 677 412 009',
      email: 'rosa.salgado@ejemplo.es',
      notes: 'Solicita ajuste de fertirrigación pre-floración.',
    },
  ];

  const batch = writeBatch(db);
  for (const f of farmers) {
    batch.set(doc(db, 'farmers', f.id), {
      ownerId,
      name: f.name,
      farmName: f.farmName,
      cropType: f.cropType,
      hectares: f.hectares,
      zone: f.zone,
      phone: f.phone,
      email: f.email,
      notes: f.notes,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  const slotA = '09:00';
  const slotB = '11:00';
  const slotC = '15:00';

  batch.set(doc(db, 'appointments', generateDocId('apt')), {
    ownerId,
    farmerId: farmers[0].id,
    farmerName: farmers[0].name,
    farmName: farmers[0].farmName,
    cropType: farmers[0].cropType,
    phone: farmers[0].phone,
    serviceType: 'Revisión de riego',
    date: today,
    timeSlot: slotA,
    durationMinutes: settings.slotDurationMinutes,
    status: 'confirmada',
    notes: 'Revisar tensiómetros del lote norte.',
    autoAssigned: false,
    fromWaitlistId: '',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'appointments', generateDocId('apt')), {
    ownerId,
    farmerId: farmers[1].id,
    farmerName: farmers[1].name,
    farmName: farmers[1].farmName,
    cropType: farmers[1].cropType,
    phone: farmers[1].phone,
    serviceType: 'Diagnóstico fitosanitario',
    date: today,
    timeSlot: slotB,
    durationMinutes: settings.slotDurationMinutes,
    status: 'confirmada',
    notes: 'Inspección de tomate bajo malla.',
    autoAssigned: false,
    fromWaitlistId: '',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'appointments', generateDocId('apt')), {
    ownerId,
    farmerId: farmers[2].id,
    farmerName: farmers[2].name,
    farmName: farmers[2].farmName,
    cropType: farmers[2].cropType,
    phone: farmers[2].phone,
    serviceType: 'Análisis de suelo',
    date: tomorrow,
    timeSlot: slotC,
    durationMinutes: settings.slotDurationMinutes,
    status: 'confirmada',
    notes: 'Toma de muestras a 30 cm en espaldera.',
    autoAssigned: false,
    fromWaitlistId: '',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'waitlist', generateDocId('wlt')), {
    ownerId,
    farmerId: farmers[3].id,
    farmerName: farmers[3].name,
    farmName: farmers[3].farmName,
    cropType: farmers[3].cropType,
    phone: farmers[3].phone,
    serviceType: 'Visita de urgencia',
    preferredDate: today,
    timeWindow: 'manana',
    priority: 'alta',
    flexibleDays: 3,
    status: 'esperando',
    assignedAppointmentId: '',
    assignedDate: '',
    assignedTime: '',
    notes: 'Posible plaga de araña roja en parcela 2.',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'waitlist', generateDocId('wlt')), {
    ownerId,
    farmerId: farmers[2].id,
    farmerName: farmers[2].name,
    farmName: farmers[2].farmName,
    cropType: farmers[2].cropType,
    phone: farmers[2].phone,
    serviceType: 'Plan de fertilización',
    preferredDate: today,
    timeWindow: 'cualquiera',
    priority: 'normal',
    flexibleDays: 5,
    status: 'esperando',
    assignedAppointmentId: '',
    assignedDate: '',
    assignedTime: '',
    notes: 'Disponible si se libera cualquier turno esta semana.',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'sample_data');
  }
}
