import { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  query,
  where,
} from 'firebase/firestore';
import {
  CalendarDays,
  Clock,
  MessageCircle,
  Plus,
  Settings,
  Users,
  X,
} from 'lucide-react';
import type {
  AgronomistSettings,
  Appointment,
  AppView,
  AutoAssignNotice,
  Farmer,
  WaitlistEntry,
  WaitlistPriority,
} from './types';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from './lib/firebase';
import {
  autoFillOpenSlotsForDate,
  cancelAppointmentAndAutoAssign,
  completeAppointment,
  deleteFarmer,
  deleteWaitlistEntry,
  expireWaitlistEntry,
  loadSampleDataOnce,
  promoteWaitlistEntryToSlot,
  saveSettings,
  updateWaitlistPriority,
} from './lib/firestoreService';
import { buildWhatsAppUrl, formatDateShortES } from './lib/scheduler';
import { buildDefaultSettings, toISODate } from './lib/validation';
import { AgendaView } from './components/AgendaView';
import { AppointmentModal } from './components/AppointmentModal';
import { FarmerModal } from './components/FarmerModal';
import { FarmersView } from './components/FarmersView';
import { OfflineBanner } from './components/OfflineBanner';
import { SettingsView } from './components/SettingsView';
import { WaitlistModal } from './components/WaitlistModal';
import { WaitlistView } from './components/WaitlistView';
import { WelcomeScreen } from './components/WelcomeScreen';

const NAV_ITEMS: Array<{ id: AppView; label: string; mobileLabel: string; icon: typeof CalendarDays }> = [
  { id: 'agenda', label: 'Agenda', mobileLabel: 'Agenda', icon: CalendarDays },
  { id: 'espera', label: 'Lista de espera', mobileLabel: 'Espera', icon: Clock },
  { id: 'clientes', label: 'Agricultores', mobileLabel: 'Clientes', icon: Users },
  { id: 'ajustes', label: 'Ajustes', mobileLabel: 'Ajustes', icon: Settings },
];

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);

  const [view, setView] = useState<AppView>('agenda');
  const [selectedDate, setSelectedDate] = useState(() => toISODate(new Date()));

  const [settingsDoc, setSettingsDoc] = useState<AgronomistSettings | null>(null);
  const [hasSettingsInDb, setHasSettingsInDb] = useState(false);
  const [farmers, setFarmers] = useState<Farmer[]>([]);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [waitlist, setWaitlist] = useState<WaitlistEntry[]>([]);
  const [dataLoading, setDataLoading] = useState(true);

  const [appointmentModalOpen, setAppointmentModalOpen] = useState(false);
  const [appointmentDefaultSlot, setAppointmentDefaultSlot] = useState<string | undefined>(undefined);
  const [appointmentDefaultFarmerId, setAppointmentDefaultFarmerId] = useState<string | undefined>(undefined);
  const [editingAppointment, setEditingAppointment] = useState<Appointment | null>(null);

  const [waitlistModalOpen, setWaitlistModalOpen] = useState(false);
  const [waitlistDefaultDate, setWaitlistDefaultDate] = useState(selectedDate);
  const [waitlistDefaultFarmerId, setWaitlistDefaultFarmerId] = useState<string | undefined>(undefined);

  const [farmerModalOpen, setFarmerModalOpen] = useState(false);
  const [editingFarmer, setEditingFarmer] = useState<Farmer | null>(null);

  const [autoNotice, setAutoNotice] = useState<AutoAssignNotice | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (!nextUser) {
        setSettingsDoc(null);
        setHasSettingsInDb(false);
        setFarmers([]);
        setAppointments([]);
        setWaitlist([]);
        setDataLoading(false);
      }
    });
    return unsub;
  }, []);

  const uid = user?.uid ?? null;

  useEffect(() => {
    if (!authReady || !uid) return;
    setDataLoading(true);
    let settled = 0;
    const markSettled = () => {
      settled += 1;
      if (settled >= 3) setDataLoading(false);
    };

    const unsubSettings = onSnapshot(
      doc(db, 'settings', uid),
      (snap) => {
        if (snap.exists()) {
          setHasSettingsInDb(true);
          setSettingsDoc({
            id: snap.id,
            ...(snap.data() as Omit<AgronomistSettings, 'id'>),
          });
        } else {
          setHasSettingsInDb(false);
          setSettingsDoc(buildDefaultSettings(uid, user?.displayName));
        }
      },
      (err) => {
        handleFirestoreError(err, OperationType.GET, `settings/${uid}`);
      },
    );

    const farmersQuery = query(
      collection(db, 'farmers'),
      where('ownerId', '==', uid),
      limit(150),
    );
    const unsubFarmers = onSnapshot(
      farmersQuery,
      (snap) => {
        setFarmers(
          snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<Farmer, 'id'>),
          })),
        );
        markSettled();
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'farmers');
      },
    );

    const appointmentsQuery = query(
      collection(db, 'appointments'),
      where('ownerId', '==', uid),
      limit(200),
    );
    const unsubAppointments = onSnapshot(
      appointmentsQuery,
      (snap) => {
        setAppointments(
          snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<Appointment, 'id'>),
          })),
        );
        markSettled();
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'appointments');
      },
    );

    const waitlistQuery = query(
      collection(db, 'waitlist'),
      where('ownerId', '==', uid),
      limit(150),
    );
    const unsubWaitlist = onSnapshot(
      waitlistQuery,
      (snap) => {
        setWaitlist(
          snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<WaitlistEntry, 'id'>),
          })),
        );
        markSettled();
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'waitlist');
      },
    );

    return () => {
      unsubSettings();
      unsubFarmers();
      unsubAppointments();
      unsubWaitlist();
    };
  }, [authReady, uid, user?.displayName]);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => setToastMessage(null), 4000);
    return () => window.clearTimeout(timer);
  }, [toastMessage]);

  const effectiveSettings = useMemo(
    () => settingsDoc || buildDefaultSettings(uid || 'default', user?.displayName),
    [settingsDoc, uid, user?.displayName],
  );

  const hasAnyData = farmers.length > 0 || appointments.length > 0 || waitlist.length > 0;

  const showToast = (msg: string) => setToastMessage(msg);

  const handleSignIn = async () => {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      console.error(err);
      setAuthError('No pudimos iniciar sesión con Google. Comprueba que las ventanas emergentes estén permitidas.');
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
  };

  const openNewAppointment = (date: string, timeSlot?: string, farmerId?: string) => {
    setSelectedDate(date);
    setEditingAppointment(null);
    setAppointmentDefaultSlot(timeSlot);
    setAppointmentDefaultFarmerId(farmerId);
    setAppointmentModalOpen(true);
  };

  const openEditAppointment = (appointment: Appointment) => {
    setEditingAppointment(appointment);
    setAppointmentDefaultSlot(appointment.timeSlot);
    setAppointmentDefaultFarmerId(appointment.farmerId);
    setAppointmentModalOpen(true);
  };

  const openNewWaitlist = (date: string, farmerId?: string) => {
    setWaitlistDefaultDate(date);
    setWaitlistDefaultFarmerId(farmerId);
    setWaitlistModalOpen(true);
  };

  const handleCancelAndReassign = async (appointment: Appointment) => {
    if (!uid) return;
    const result = await cancelAppointmentAndAutoAssign(
      uid,
      appointment,
      waitlist,
      effectiveSettings,
    );
    if (result.promoted) {
      setAutoNotice({
        id: result.promoted.id,
        title: 'Turno reasignado automáticamente',
        description: `${result.promoted.farmerName} (${result.promoted.farmName}) ocupó el horario liberado del ${formatDateShortES(appointment.date)} a las ${appointment.timeSlot}.`,
        farmerName: result.promoted.farmerName,
        farmName: result.promoted.farmName,
        phone: result.promoted.phone,
        date: appointment.date,
        timeSlot: appointment.timeSlot,
        serviceType: result.promoted.serviceType,
      });
    } else {
      showToast(
        effectiveSettings.autoPromoteEnabled
          ? 'Cita cancelada. No había solicitudes compatibles en lista de espera.'
          : 'Cita cancelada y horario liberado.',
      );
    }
  };

  const handlePromoteWaitlist = async (entry: WaitlistEntry, dateISO: string, timeSlot: string) => {
    if (!uid) return;
    await promoteWaitlistEntryToSlot(
      uid,
      entry,
      dateISO,
      timeSlot,
      effectiveSettings.slotDurationMinutes,
      false,
    );
    setAutoNotice({
      id: entry.id,
      title: 'Solicitud promovida a cita confirmada',
      description: `${entry.farmerName} quedó asignado el ${formatDateShortES(dateISO)} a las ${timeSlot}.`,
      farmerName: entry.farmerName,
      farmName: entry.farmName,
      phone: entry.phone,
      date: dateISO,
      timeSlot,
      serviceType: entry.serviceType,
    });
  };

  const handleAutoFillDay = async (dateISO: string) => {
    if (!uid) return;
    const assigned = await autoFillOpenSlotsForDate(
      uid,
      dateISO,
      effectiveSettings,
      appointments,
      waitlist,
    );
    if (assigned.length === 0) {
      showToast('No hay huecos compatibles para asignar automáticamente en esta fecha.');
      return;
    }
    const first = assigned[0];
    setAutoNotice({
      id: `${dateISO}_${assigned.length}`,
      title:
        assigned.length === 1
          ? '1 turno asignado automáticamente'
          : `${assigned.length} turnos asignados automáticamente`,
      description:
        assigned.length === 1
          ? `${first.entry.farmerName} quedó confirmado el ${formatDateShortES(dateISO)} a las ${first.timeSlot}.`
          : `Asignados: ${assigned.map((a) => `${a.timeSlot} ${a.entry.farmerName}`).join(', ')}.`,
      farmerName: first.entry.farmerName,
      farmName: first.entry.farmName,
      phone: first.entry.phone,
      date: dateISO,
      timeSlot: first.timeSlot,
      serviceType: first.entry.serviceType,
    });
  };

  const handleSaveSettings = async (
    data: Omit<AgronomistSettings, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
  ) => {
    if (!uid) return;
    await saveSettings(uid, data, hasSettingsInDb);
  };

  const handleLoadSampleData = async () => {
    if (!uid) return;
    await loadSampleDataOnce(uid, effectiveSettings);
    showToast('Datos de ejemplo cargados en tu agenda.');
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#F7F8F6] flex items-center justify-center">
        <p className="text-sm text-[#526157]">Cargando AgroTurno...</p>
      </div>
    );
  }

  if (!user) {
    return <WelcomeScreen onSignIn={handleSignIn} authError={authError} />;
  }

  const noticeWhatsAppUrl = autoNotice
    ? buildWhatsAppUrl(autoNotice.phone, effectiveSettings.whatsappTemplate, {
        nombre: autoNotice.farmerName,
        fecha: autoNotice.date,
        hora: autoNotice.timeSlot,
        finca: autoNotice.farmName,
        servicio: autoNotice.serviceType,
      })
    : null;

  return (
    <div className="min-h-screen bg-[#F7F8F6] text-[#17211B] flex flex-col">
      {/* Barra superior (Contrato de 3 zonas) */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-[#DFE4DC]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-14 md:h-16 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => setView('agenda')}
            className="font-display text-lg font-bold tracking-tight text-[#17211B] whitespace-nowrap shrink-0 cursor-pointer"
          >
            AgroTurno
          </button>

          <nav className="hidden md:flex items-center gap-6" aria-label="Navegación principal">
            {NAV_ITEMS.map((item) => {
              const active = view === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setView(item.id)}
                  className={`py-1.5 text-sm font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'border-[#1F5B3F] text-[#17211B]'
                      : 'border-transparent text-[#526157] hover:text-[#17211B]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          <button
            type="button"
            onClick={() => openNewAppointment(selectedDate)}
            className="inline-flex items-center gap-1.5 min-h-[38px] md:min-h-[40px] px-3.5 md:px-4 rounded-xl bg-[#1F5B3F] text-white text-sm font-semibold hover:bg-[#174630] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Nueva cita</span>
          </button>
        </div>
      </header>

      {/* Contenido principal */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 pb-24 md:pb-12 space-y-6">
        {/* Aviso destacado de reasignación automática */}
        {autoNotice && (
          <div
            role="status"
            className="bg-[#E8F0EB] border border-[#BBD0C1] rounded-2xl p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          >
            <div className="min-w-0">
              <p className="text-sm font-semibold text-[#17211B]">{autoNotice.title}</p>
              <p className="text-xs sm:text-sm text-[#526157] mt-0.5">{autoNotice.description}</p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {noticeWhatsAppUrl && (
                <a
                  href={noticeWhatsAppUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 rounded-xl bg-[#1F5B3F] text-white text-xs font-semibold hover:bg-[#174630] transition-colors whitespace-nowrap"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>Avisar por WhatsApp</span>
                </a>
              )}
              <button
                type="button"
                onClick={() => setAutoNotice(null)}
                aria-label="Cerrar aviso"
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-[#526157] hover:bg-white/70 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {dataLoading ? (
          <div className="space-y-4">
            <div className="h-10 w-64 bg-[#EFF2ED] rounded-xl animate-pulse" />
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              {[0, 1, 2, 3].map((k) => (
                <div key={k} className="h-24 bg-white border border-[#DFE4DC] rounded-2xl animate-pulse" />
              ))}
            </div>
            <div className="h-72 bg-white border border-[#DFE4DC] rounded-2xl animate-pulse" />
          </div>
        ) : view === 'agenda' ? (
          <AgendaView
            selectedDate={selectedDate}
            onSelectDate={setSelectedDate}
            settings={effectiveSettings}
            appointments={appointments}
            waitlist={waitlist}
            hasAnyData={hasAnyData}
            onOpenNewAppointment={(date, slot) => openNewAppointment(date, slot)}
            onOpenEditAppointment={openEditAppointment}
            onCompleteAppointment={async (apt) => {
              await completeAppointment(apt.id);
              showToast('Visita marcada como completada.');
            }}
            onCancelAndReassign={handleCancelAndReassign}
            onPromoteWaitlist={handlePromoteWaitlist}
            onAutoFillDay={handleAutoFillDay}
            onOpenNewWaitlist={(date) => openNewWaitlist(date)}
            onLoadSampleData={handleLoadSampleData}
          />
        ) : view === 'espera' ? (
          <WaitlistView
            selectedDate={selectedDate}
            settings={effectiveSettings}
            appointments={appointments}
            waitlist={waitlist}
            onOpenNewWaitlist={(date) => openNewWaitlist(date)}
            onPromoteEntry={handlePromoteWaitlist}
            onChangePriority={async (id: string, priority: WaitlistPriority) => {
              await updateWaitlistPriority(id, priority);
              showToast('Prioridad actualizada.');
            }}
            onExpireEntry={async (id: string) => {
              await expireWaitlistEntry(id);
              showToast('Solicitud cerrada.');
            }}
            onDeleteEntry={async (id: string) => {
              await deleteWaitlistEntry(id);
              showToast('Solicitud eliminada.');
            }}
            onAutoFillDay={handleAutoFillDay}
          />
        ) : view === 'clientes' ? (
          <FarmersView
            farmers={farmers}
            appointments={appointments}
            waitlist={waitlist}
            onOpenNewFarmer={() => {
              setEditingFarmer(null);
              setFarmerModalOpen(true);
            }}
            onOpenEditFarmer={(farmer) => {
              setEditingFarmer(farmer);
              setFarmerModalOpen(true);
            }}
            onDeleteFarmer={async (id) => {
              await deleteFarmer(id);
              showToast('Agricultor eliminado del directorio.');
            }}
            onScheduleForFarmer={(farmerId) => openNewAppointment(selectedDate, undefined, farmerId)}
            onWaitlistForFarmer={(farmerId) => openNewWaitlist(selectedDate, farmerId)}
          />
        ) : (
          <SettingsView
            settings={effectiveSettings}
            userEmail={user.email}
            userPhoto={user.photoURL}
            onSave={handleSaveSettings}
            onLoadSampleData={handleLoadSampleData}
            onSignOut={handleSignOut}
            hasAnyData={hasAnyData}
          />
        )}
      </main>

      {/* Barra inferior táctil en móvil */}
      <nav
        className="md:hidden fixed bottom-0 left-0 right-0 z-30 bg-white/95 backdrop-blur-md border-t border-[#DFE4DC] pb-safe"
        aria-label="Navegación móvil"
      >
        <div className="grid grid-cols-4 h-15 items-center">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = view === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setView(item.id)}
                className={`h-full flex flex-col items-center justify-center gap-0.5 transition-colors cursor-pointer ${
                  active ? 'text-[#1F5B3F]' : 'text-[#6D7B71]'
                }`}
              >
                <Icon className="w-5 h-5" strokeWidth={active ? 2.4 : 1.9} />
                <span className="text-[11px] font-medium whitespace-nowrap">
                  {item.mobileLabel}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Aviso breve (toast) */}
      {toastMessage && (
        <div
          role="status"
          className="fixed bottom-20 md:bottom-6 left-1/2 -translate-x-1/2 z-50 max-w-sm w-[calc(100%-2rem)] bg-[#17211B] text-white text-sm font-medium rounded-xl px-4 py-3 text-center shadow-lg"
        >
          {toastMessage}
        </div>
      )}

      <OfflineBanner />

      {/* Modales y hojas inferiores */}
      <AppointmentModal
        open={appointmentModalOpen}
        ownerId={user.uid}
        settings={effectiveSettings}
        farmers={farmers}
        appointments={appointments}
        defaultDate={selectedDate}
        defaultTimeSlot={appointmentDefaultSlot}
        defaultFarmerId={appointmentDefaultFarmerId}
        editingAppointment={editingAppointment}
        onClose={() => setAppointmentModalOpen(false)}
        onSaved={(mode) => {
          if (editingAppointment) {
            showToast('Cita reprogramada correctamente.');
          } else if (mode === 'espera') {
            showToast('Solicitud añadida a la lista de espera automática.');
          } else {
            showToast('Cita confirmada en la agenda.');
          }
        }}
      />

      <WaitlistModal
        open={waitlistModalOpen}
        ownerId={user.uid}
        farmers={farmers}
        defaultDate={waitlistDefaultDate}
        defaultFarmerId={waitlistDefaultFarmerId}
        defaultMaxWaitDays={effectiveSettings.maxWaitDays}
        onClose={() => setWaitlistModalOpen(false)}
        onCreated={() => showToast('Agricultor añadido a la lista de espera.')}
      />

      <FarmerModal
        open={farmerModalOpen}
        ownerId={user.uid}
        editingFarmer={editingFarmer}
        onClose={() => setFarmerModalOpen(false)}
        onSaved={() =>
          showToast(editingFarmer ? 'Datos actualizados.' : 'Agricultor registrado.')
        }
      />
    </div>
  );
}
