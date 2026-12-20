import { useMemo, useState } from 'react';
import {
  CalendarPlus,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  MessageCircle,
  RefreshCw,
} from 'lucide-react';
import type {
  AgronomistSettings,
  Appointment,
  WaitlistEntry,
} from '../types';
import {
  buildWhatsAppUrl,
  findBestWaitlistMatch,
  formatDateLongES,
  formatDateShortES,
  formatDayNumber,
  formatWeekdayShort,
  generateDailySlots,
  getOccupiedSlotMap,
  sortWaitlistQueue,
} from '../lib/scheduler';
import { addDaysISO, PRIORITY_LABELS, toISODate } from '../lib/validation';

interface AgendaViewProps {
  selectedDate: string;
  onSelectDate: (date: string) => void;
  settings: AgronomistSettings;
  appointments: Appointment[];
  waitlist: WaitlistEntry[];
  hasAnyData: boolean;
  onOpenNewAppointment: (date: string, timeSlot?: string) => void;
  onOpenEditAppointment: (appointment: Appointment) => void;
  onCompleteAppointment: (appointment: Appointment) => Promise<void>;
  onCancelAndReassign: (appointment: Appointment) => Promise<void>;
  onPromoteWaitlist: (entry: WaitlistEntry, dateISO: string, timeSlot: string) => Promise<void>;
  onAutoFillDay: (dateISO: string) => Promise<void>;
  onOpenNewWaitlist: (date: string) => void;
  onLoadSampleData: () => Promise<void>;
}

const EMPTY_IMAGE = '/src/assets/images/crop_consulting_soil_1797739243443.jpg';

export function AgendaView({
  selectedDate,
  onSelectDate,
  settings,
  appointments,
  waitlist,
  hasAnyData,
  onOpenNewAppointment,
  onOpenEditAppointment,
  onCompleteAppointment,
  onCancelAndReassign,
  onPromoteWaitlist,
  onAutoFillDay,
  onOpenNewWaitlist,
  onLoadSampleData,
}: AgendaViewProps) {
  const [busyId, setBusyId] = useState<string | null>(null);
  const [fillingDay, setFillingDay] = useState(false);
  const [loadingSample, setLoadingSample] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);

  const todayISO = useMemo(() => toISODate(new Date()), []);

  const weekDates = useMemo(() => {
    const startOffset = -1;
    return Array.from({ length: 7 }, (_, i) => addDaysISO(selectedDate, i + startOffset));
  }, [selectedDate]);

  const dailySlots = useMemo(
    () => generateDailySlots(selectedDate, settings),
    [selectedDate, settings],
  );
  const occupiedMap = useMemo(
    () => getOccupiedSlotMap(appointments, selectedDate),
    [appointments, selectedDate],
  );
  const canceledToday = useMemo(
    () => appointments.filter((a) => a.date === selectedDate && a.status === 'cancelada'),
    [appointments, selectedDate],
  );
  const activeWaitlist = useMemo(
    () => sortWaitlistQueue(waitlist.filter((w) => w.status === 'esperando'), settings.prioritizeEmergencies),
    [waitlist, settings.prioritizeEmergencies],
  );

  const dayAppointmentsCount = occupiedMap.size;
  const openSlots = useMemo(
    () => dailySlots.filter((s) => !occupiedMap.has(s)),
    [dailySlots, occupiedMap],
  );
  const autoAssignedTotal = useMemo(
    () => appointments.filter((a) => a.autoAssigned && a.status !== 'cancelada').length,
    [appointments],
  );

  const matchableCount = useMemo(() => {
    let count = 0;
    const used = new Set<string>();
    for (const slot of openSlots) {
      const candidate = findBestWaitlistMatch(
        activeWaitlist.filter((w) => !used.has(w.id)),
        selectedDate,
        slot,
        settings.prioritizeEmergencies,
      );
      if (candidate) {
        used.add(candidate.id);
        count++;
      }
    }
    return count;
  }, [openSlots, activeWaitlist, selectedDate, settings.prioritizeEmergencies]);

  const handleComplete = async (apt: Appointment) => {
    setBusyId(apt.id);
    try {
      await onCompleteAppointment(apt);
    } finally {
      setBusyId(null);
    }
  };

  const handleCancel = async (apt: Appointment) => {
    setBusyId(apt.id);
    try {
      await onCancelAndReassign(apt);
    } finally {
      setBusyId(null);
    }
  };

  const handleAutoFill = async () => {
    setFillingDay(true);
    try {
      await onAutoFillDay(selectedDate);
    } finally {
      setFillingDay(false);
    }
  };

  const handleSample = async () => {
    setLoadingSample(true);
    try {
      await onLoadSampleData();
    } finally {
      setLoadingSample(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Encabezado de fecha + controles */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#17211B] capitalize">
            {formatDateLongES(selectedDate)}
          </h1>
          <p className="mt-1 text-sm text-[#526157]">
            {settings.autoPromoteEnabled
              ? 'Reasignación automática activa al liberar un turno.'
              : 'Modo confirmación manual para lista de espera.'}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onSelectDate(addDaysISO(selectedDate, -1))}
            className="min-h-[42px] min-w-[42px] flex items-center justify-center rounded-xl border border-[#DFE4DC] bg-white text-[#17211B] hover:bg-[#EFF2ED] transition-colors cursor-pointer"
            aria-label="Día anterior"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => onSelectDate(todayISO)}
            className="min-h-[42px] px-4 rounded-xl border border-[#DFE4DC] bg-white text-sm font-medium text-[#17211B] hover:bg-[#EFF2ED] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Hoy
          </button>
          <button
            type="button"
            onClick={() => onSelectDate(addDaysISO(selectedDate, 1))}
            className="min-h-[42px] min-w-[42px] flex items-center justify-center rounded-xl border border-[#DFE4DC] bg-white text-[#17211B] hover:bg-[#EFF2ED] transition-colors cursor-pointer"
            aria-label="Día siguiente"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Selector horizontal de 7 días */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
        {weekDates.map((iso) => {
          const isSelected = iso === selectedDate;
          const isToday = iso === todayISO;
          const count = appointments.filter((a) => a.date === iso && a.status !== 'cancelada').length;
          return (
            <button
              key={iso}
              type="button"
              onClick={() => onSelectDate(iso)}
              className={`min-w-[68px] flex-1 min-h-[72px] rounded-2xl border px-3 py-2 flex flex-col items-center justify-center transition-colors cursor-pointer shrink-0 ${
                isSelected
                  ? 'bg-[#1F5B3F] border-[#1F5B3F] text-white'
                  : 'bg-white border-[#DFE4DC] text-[#17211B] hover:border-[#C9D1C5]'
              }`}
            >
              <span className={`text-[11px] font-medium ${isSelected ? 'text-[#DCE8DF]' : 'text-[#6D7B71]'}`}>
                {formatWeekdayShort(iso)}
              </span>
              <span className="mt-0.5 font-mono text-lg font-semibold tabular-nums leading-none">
                {formatDayNumber(iso)}
              </span>
              <span className={`mt-1.5 text-[11px] tabular-nums whitespace-nowrap ${
                isSelected ? 'text-white/90' : isToday ? 'text-[#1F5B3F] font-medium' : 'text-[#6D7B71]'
              }`}>
                {count > 0 ? `${count} ${count === 1 ? 'cita' : 'citas'}` : isToday ? 'Hoy' : 'Libre'}
              </span>
            </button>
          );
        })}
      </div>

      {/* Fila de métricas de ancho completo */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white border border-[#DFE4DC] rounded-2xl p-4 sm:p-5">
          <p className="text-xs font-medium text-[#6D7B71]">Citas programadas</p>
          <p className="mt-2 font-mono text-2xl sm:text-3xl font-semibold tabular-nums text-[#17211B]">
            {dayAppointmentsCount}
          </p>
        </div>
        <div className="bg-white border border-[#DFE4DC] rounded-2xl p-4 sm:p-5">
          <p className="text-xs font-medium text-[#6D7B71]">Huecos libres hoy</p>
          <p className="mt-2 font-mono text-2xl sm:text-3xl font-semibold tabular-nums text-[#1F5B3F]">
            {openSlots.length}
          </p>
        </div>
        <div className="bg-white border border-[#DFE4DC] rounded-2xl p-4 sm:p-5">
          <p className="text-xs font-medium text-[#6D7B71]">En lista de espera</p>
          <p className="mt-2 font-mono text-2xl sm:text-3xl font-semibold tabular-nums text-[#9A4A06]">
            {activeWaitlist.length}
          </p>
        </div>
        <div className="bg-white border border-[#DFE4DC] rounded-2xl p-4 sm:p-5">
          <p className="text-xs font-medium text-[#6D7B71]">Reasignadas auto.</p>
          <p className="mt-2 font-mono text-2xl sm:text-3xl font-semibold tabular-nums text-[#17211B]">
            {autoAssignedTotal}
          </p>
        </div>
      </div>

      {/* Estado inicial vacío */}
      {!hasAnyData && (
        <section className="bg-white border border-[#DFE4DC] rounded-2xl overflow-hidden grid grid-cols-1 md:grid-cols-12">
          <div className="md:col-span-5 h-52 md:h-auto bg-[#EFF2ED] overflow-hidden">
            {!imgFailed ? (
              <img
                src={EMPTY_IMAGE}
                alt="Suelo fértil agrícola con plántulas jóvenes y cuaderno de campo"
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full bg-gradient-to-br from-[#E8F0EB] to-[#DCE8DF] flex items-center justify-center p-6 text-[#1F5B3F]">
                <CalendarPlus className="w-10 h-10" />
              </div>
            )}
          </div>
          <div className="md:col-span-7 p-6 sm:p-8 flex flex-col justify-center">
            <h2 className="font-display text-xl font-bold text-[#17211B]">
              Prepara tu agenda agrícola
            </h2>
            <p className="mt-2 text-sm text-[#526157] leading-relaxed max-w-lg">
              Agenda tu primera visita o carga un conjunto breve de agricultores, citas y solicitudes de espera para probar la reasignación automática al instante.
            </p>
            <div className="mt-5 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onOpenNewAppointment(selectedDate)}
                className="min-h-[44px] px-5 rounded-xl bg-[#1F5B3F] text-white text-sm font-semibold hover:bg-[#174630] transition-colors whitespace-nowrap cursor-pointer"
              >
                Agendar primera cita
              </button>
              <button
                type="button"
                onClick={handleSample}
                disabled={loadingSample}
                className="min-h-[44px] px-4 rounded-xl border border-[#C9D1C5] bg-white text-[#17211B] text-sm font-medium hover:bg-[#EFF2ED] transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60"
              >
                {loadingSample ? 'Cargando ejemplo...' : 'Cargar datos de ejemplo'}
              </button>
            </div>
          </div>
        </section>
      )}

      {/* Aviso de huecos rellenables */}
      {matchableCount > 0 && (
        <div className="bg-[#E8F0EB] border border-[#C6D8CB] rounded-2xl p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-sm text-[#17211B]">
            Hay <strong className="font-mono tabular-nums">{matchableCount}</strong>{' '}
            {matchableCount === 1
              ? 'solicitud en espera compatible con un hueco libre hoy.'
              : 'solicitudes en espera compatibles con huecos libres hoy.'}
          </p>
          <button
            type="button"
            onClick={handleAutoFill}
            disabled={fillingDay}
            className="inline-flex items-center justify-center gap-2 min-h-[42px] px-4 rounded-xl bg-[#1F5B3F] text-white text-sm font-semibold hover:bg-[#174630] transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`w-4 h-4 ${fillingDay ? 'animate-spin' : ''}`} />
            <span>{fillingDay ? 'Asignando...' : 'Rellenar huecos automáticamente'}</span>
          </button>
        </div>
      )}

      {/* Cuadrícula principal: Línea temporal + Cola prioritaria */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-8 bg-white border border-[#DFE4DC] rounded-2xl overflow-hidden">
          <div className="px-5 py-4 border-b border-[#DFE4DC] flex items-center justify-between gap-4">
            <h2 className="font-display text-base font-bold text-[#17211B]">
              Horarios del día
            </h2>
            <span className="text-xs font-mono tabular-nums text-[#6D7B71]">
              {settings.workStart} – {settings.workEnd} · {settings.slotDurationMinutes} min
            </span>
          </div>

          {dailySlots.length === 0 ? (
            <div className="p-8 text-center">
              <p className="text-sm font-medium text-[#17211B]">Día no laborable en tu configuración</p>
              <p className="mt-1 text-sm text-[#526157]">
                Puedes añadir agricultores a la lista de espera o habilitar este día en Ajustes.
              </p>
              <button
                type="button"
                onClick={() => onOpenNewWaitlist(selectedDate)}
                className="mt-4 min-h-[44px] px-5 rounded-xl bg-[#1F5B3F] text-white text-sm font-medium hover:bg-[#174630] transition-colors cursor-pointer"
              >
                Añadir a lista de espera
              </button>
            </div>
          ) : (
            <div className="divide-y divide-[#DFE4DC]">
              {dailySlots.map((slot) => {
                const appointment = occupiedMap.get(slot);
                const candidate = !appointment
                  ? findBestWaitlistMatch(
                      activeWaitlist,
                      selectedDate,
                      slot,
                      settings.prioritizeEmergencies,
                    )
                  : null;

                if (appointment) {
                  const waUrl = buildWhatsAppUrl(appointment.phone, settings.whatsappTemplate, {
                    nombre: appointment.farmerName,
                    fecha: appointment.date,
                    hora: appointment.timeSlot,
                    finca: appointment.farmName,
                    servicio: appointment.serviceType,
                  });
                  const isBusy = busyId === appointment.id;
                  const isDone = appointment.status === 'completada';

                  return (
                    <div
                      key={slot}
                      className={`p-4 sm:px-5 flex flex-col sm:flex-row sm:items-start gap-3 sm:gap-5 ${
                        isDone ? 'bg-[#F7F8F6]' : 'bg-white'
                      }`}
                    >
                      <div className="sm:w-16 shrink-0 flex sm:flex-col items-baseline justify-between gap-2">
                        <span className="font-mono text-sm font-semibold tabular-nums text-[#17211B]">
                          {slot}
                        </span>
                        <span
                          className={`text-xs font-medium ${
                            isDone ? 'text-[#1F5B3F]' : 'text-[#526157]'
                          }`}
                        >
                          {isDone ? 'Completada' : 'Confirmada'}
                        </span>
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                          <h3 className="text-sm sm:text-base font-semibold text-[#17211B] truncate">
                            {appointment.farmerName}
                          </h3>
                          <span className="text-xs text-[#6D7B71]">
                            {appointment.farmName} · {appointment.cropType}
                          </span>
                        </div>
                        <p className="mt-1 text-xs sm:text-sm text-[#526157]">
                          {appointment.serviceType}
                          {appointment.autoAssigned ? ' · Reasignada desde lista de espera' : ''}
                        </p>
                        {appointment.notes && (
                          <p className="mt-1 text-xs text-[#6D7B71] line-clamp-2">
                            {appointment.notes}
                          </p>
                        )}

                        <div className="mt-3 flex flex-wrap items-center gap-2">
                          {!isDone && (
                            <>
                              <button
                                type="button"
                                onClick={() => handleComplete(appointment)}
                                disabled={isBusy}
                                className="inline-flex items-center gap-1.5 min-h-[38px] px-3 rounded-lg bg-[#E8F0EB] text-[#1F5B3F] text-xs font-semibold hover:bg-[#D8E6DC] transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60"
                              >
                                <Check className="w-3.5 h-3.5" />
                                <span>Completar</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => onOpenEditAppointment(appointment)}
                                disabled={isBusy}
                                className="min-h-[38px] px-3 rounded-lg border border-[#DFE4DC] bg-white text-[#17211B] text-xs font-medium hover:bg-[#EFF2ED] transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60"
                              >
                                Reprogramar
                              </button>
                              <button
                                type="button"
                                onClick={() => handleCancel(appointment)}
                                disabled={isBusy}
                                className="min-h-[38px] px-3 rounded-lg text-[#991B1B] hover:bg-[#FEEEEE] text-xs font-medium transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60"
                              >
                                {isBusy
                                  ? 'Procesando...'
                                  : settings.autoPromoteEnabled
                                    ? 'Cancelar y reasignar'
                                    : 'Cancelar'}
                              </button>
                            </>
                          )}
                          {waUrl && (
                            <a
                              href={waUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 min-h-[38px] px-3 rounded-lg text-[#526157] hover:bg-[#EFF2ED] text-xs font-medium transition-colors whitespace-nowrap"
                            >
                              <MessageCircle className="w-3.5 h-3.5" />
                              <span>WhatsApp</span>
                            </a>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                }

                return (
                  <div
                    key={slot}
                    className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#F7F8F6] transition-colors"
                  >
                    <div className="flex items-center gap-4 min-w-0">
                      <span className="sm:w-16 shrink-0 font-mono text-sm tabular-nums text-[#6D7B71]">
                        {slot}
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm text-[#526157]">Turno disponible</p>
                        {candidate && (
                          <p className="text-xs text-[#9A4A06] truncate">
                            Sugerido en espera: {candidate.farmerName} ({candidate.farmName})
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0 sm:ml-auto">
                      {candidate && (
                        <button
                          type="button"
                          onClick={async () => {
                            setBusyId(candidate.id);
                            try {
                              await onPromoteWaitlist(candidate, selectedDate, slot);
                            } finally {
                              setBusyId(null);
                            }
                          }}
                          disabled={busyId === candidate.id}
                          className="min-h-[38px] px-3 rounded-lg bg-[#FEF3E6] text-[#9A4A06] text-xs font-semibold hover:bg-[#FDE6CA] transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60"
                        >
                          Asignar espera
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onOpenNewAppointment(selectedDate, slot)}
                        className="min-h-[38px] px-3 rounded-lg border border-[#C9D1C5] bg-white text-[#17211B] text-xs font-medium hover:border-[#1F5B3F] hover:text-[#1F5B3F] transition-colors whitespace-nowrap cursor-pointer"
                      >
                        Agendar
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {canceledToday.length > 0 && (
            <div className="px-5 py-3.5 bg-[#F7F8F6] border-t border-[#DFE4DC]">
              <p className="text-xs text-[#6D7B71]">
                Canceladas hoy: {canceledToday.map((c) => `${c.timeSlot} ${c.farmerName}`).join(' · ')}
              </p>
            </div>
          )}
        </section>

        {/* Cola prioritaria lateral */}
        <aside className="lg:col-span-4 bg-white border border-[#DFE4DC] rounded-2xl overflow-hidden">
          <div className="px-5 py-4 border-b border-[#DFE4DC] flex items-center justify-between gap-2">
            <h2 className="font-display text-base font-bold text-[#17211B]">
              Cola prioritaria
            </h2>
            <button
              type="button"
              onClick={() => onOpenNewWaitlist(selectedDate)}
              className="text-xs font-semibold text-[#1F5B3F] hover:underline whitespace-nowrap cursor-pointer"
            >
              + Añadir
            </button>
          </div>

          {activeWaitlist.length === 0 ? (
            <div className="p-6 text-center">
              <Clock className="w-6 h-6 text-[#6D7B71] mx-auto mb-2" />
              <p className="text-sm text-[#526157]">No hay agricultores esperando turno.</p>
            </div>
          ) : (
            <div className="divide-y divide-[#DFE4DC]">
              {activeWaitlist.slice(0, 6).map((entry, idx) => (
                <div key={entry.id} className="p-4 sm:px-5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs text-[#6D7B71] font-mono tabular-nums">
                        #{idx + 1} · {PRIORITY_LABELS[entry.priority]} · {formatDateShortES(entry.preferredDate)}
                      </p>
                      <p className="mt-1 text-sm font-semibold text-[#17211B] truncate">
                        {entry.farmerName}
                      </p>
                      <p className="text-xs text-[#526157] truncate">
                        {entry.farmName} · {entry.serviceType}
                      </p>
                    </div>
                  </div>
                  {openSlots.length > 0 && (
                    <button
                      type="button"
                      onClick={async () => {
                        setBusyId(entry.id);
                        try {
                          await onPromoteWaitlist(entry, selectedDate, openSlots[0]);
                        } finally {
                          setBusyId(null);
                        }
                      }}
                      disabled={busyId === entry.id}
                      className="mt-3 min-h-[36px] w-full rounded-lg border border-[#C9D1C5] bg-white text-xs font-medium text-[#1F5B3F] hover:bg-[#E8F0EB] transition-colors cursor-pointer disabled:opacity-60"
                    >
                      Asignar a las {openSlots[0]}
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
