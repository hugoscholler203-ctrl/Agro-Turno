import type { Timestamp } from 'firebase/firestore';

export type AppointmentStatus = 'confirmada' | 'completada' | 'cancelada';
export type WaitlistStatus = 'esperando' | 'asignada' | 'expirada';
export type WaitlistPriority = 'alta' | 'normal' | 'flexible';
export type TimeWindow = 'cualquiera' | 'manana' | 'tarde';
export type SlotDurationOption = 30 | 45 | 60 | 90 | 120;

export interface AgronomistSettings {
  id: string;
  ownerId: string;
  agronomistName: string;
  specialty: string;
  coverageZone: string;
  workDays: number[];
  workStart: string;
  workEnd: string;
  lunchBreakEnabled: boolean;
  lunchStart: string;
  lunchEnd: string;
  slotDurationMinutes: SlotDurationOption;
  autoPromoteEnabled: boolean;
  prioritizeEmergencies: boolean;
  maxWaitDays: number;
  whatsappTemplate: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface Farmer {
  id: string;
  ownerId: string;
  name: string;
  farmName: string;
  cropType: string;
  hectares: number;
  zone: string;
  phone: string;
  email: string;
  notes: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface Appointment {
  id: string;
  ownerId: string;
  farmerId: string;
  farmerName: string;
  farmName: string;
  cropType: string;
  phone: string;
  serviceType: string;
  date: string;
  timeSlot: string;
  durationMinutes: number;
  status: AppointmentStatus;
  notes: string;
  autoAssigned: boolean;
  fromWaitlistId: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface WaitlistEntry {
  id: string;
  ownerId: string;
  farmerId: string;
  farmerName: string;
  farmName: string;
  cropType: string;
  phone: string;
  serviceType: string;
  preferredDate: string;
  timeWindow: TimeWindow;
  priority: WaitlistPriority;
  flexibleDays: number;
  status: WaitlistStatus;
  assignedAppointmentId: string;
  assignedDate: string;
  assignedTime: string;
  notes: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export type AppView = 'agenda' | 'espera' | 'clientes' | 'ajustes';

export interface AutoAssignNotice {
  id: string;
  title: string;
  description: string;
  farmerName: string;
  farmName: string;
  phone: string;
  date: string;
  timeSlot: string;
  serviceType: string;
}
