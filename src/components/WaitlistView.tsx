import { useMemo, useState } from 'react';
import {
  ArrowUp,
  Clock,
  MessageCircle,
  Plus,
  RefreshCw,
  Search,
  Trash2,
} from 'lucide-react';
import type {
  AgronomistSettings,
  Appointment,
  WaitlistEntry,
  WaitlistPriority,
  WaitlistStatus,
} from '../types';
import {
  buildWhatsAppUrl,
  formatDateShortES,
  getOpenSlotsForDate,
  sortWaitlistQueue,
} from '../lib/scheduler';
import { PRIORITY_LABELS, TIME_WINDOW_LABELS } from '../lib/validation';

interface WaitlistViewProps {
  selectedDate: string;
  settings: AgronomistSettings;
  appointments: Appointment[];
  waitlist: WaitlistEntry[];
  onOpenNewWaitlist: (date: string) => void;
  onPromoteEntry: (entry: WaitlistEntry, dateISO: string, timeSlot: string) => Promise<void>;
  onChangePriority: (entryId: string, priority: WaitlistPriority) => Promise<void>;
  onExpireEntry: (entryId: string) => Promise<void>;
  onDeleteEntry: (entryId: string) => Promise<void>;
  onAutoFillDay: (dateISO: string) => Promise<void>;
}

export function WaitlistView({
  selectedDate,
  settings,
  appointments,
  waitlist,
  onOpenNewWaitlist,
  onPromoteEntry,
  onChangePriority,
  onExpireEntry,
  onDeleteEntry,
  onAutoFillDay,
}: WaitlistViewProps) {
  const [statusFilter, setStatusFilter] = useState<'todas' | WaitlistStatus>('esperando');
  const [priorityFilter, setPriorityFilter] = useState<'todas' | WaitlistPriority>('todas');
  const [search, setSearch] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [sweeping, setSweeping] = useState(false);

  const openSlotsSelected = useMemo(
    () => getOpenSlotsForDate(selectedDate, settings, appointments),
    [selectedDate, settings, appointments],
  );

  const counts = useMemo(() => {
    let esperando = 0;
    let asignada = 0;
    let expirada = 0;
    for (const w of waitlist) {
      if (w.status === 'esperando') esperando++;
      else if (w.status === 'asignada') asignada++;
      else expirada++;
    }
    return { esperando, asignada, expirada, total: waitlist.length };
  }, [waitlist]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = waitlist.filter((entry) => {
      if (statusFilter !== 'todas' && entry.status !== statusFilter) return false;
      if (priorityFilter !== 'todas' && entry.priority !== priorityFilter) return false;
      if (q) {
        const hay = `${entry.farmerName} ${entry.farmName} ${entry.cropType} ${entry.serviceType}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    return sortWaitlistQueue(list, settings.prioritizeEmergencies);
  }, [waitlist, statusFilter, priorityFilter, search, settings.prioritizeEmergencies]);

  const handleSweep = async () => {
    setSweeping(true);
    try {
      await onAutoFillDay(selectedDate);
    } finally {
      setSweeping(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#17211B]">
            Lista de espera automática
          </h1>
          <p className="mt-1 text-sm text-[#526157]">
            Prioriza urgencias fitosanitarias y reasigna huecos liberados por orden de llegada.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleSweep}
            disabled={sweeping || counts.esperando === 0 || openSlotsSelected.length === 0}
            className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 rounded-xl border border-[#C9D1C5] bg-white text-[#17211B] text-sm font-medium hover:bg-[#EFF2ED] transition-colors whitespace-nowrap cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-4 h-4 ${sweeping ? 'animate-spin' : ''}`} />
            <span>Barrer huecos del {formatDateShortES(selectedDate)}</span>
          </button>
          <button
            type="button"
            onClick={() => onOpenNewWaitlist(selectedDate)}
            className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 rounded-xl bg-[#1F5B3F] text-white text-sm font-semibold hover:bg-[#174630] transition-colors whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Añadir solicitud</span>
          </button>
        </div>
      </div>

      {/* Controles de filtrado */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 bg-[#EFF2ED] rounded-xl overflow-x-auto no-scrollbar">
          {([
            { id: 'esperando', label: `En espera (${counts.esperando})` },
            { id: 'asignada', label: `Asignadas (${counts.asignada})` },
            { id: 'expirada', label: `Cerradas (${counts.expirada})` },
            { id: 'todas', label: `Todas (${counts.total})` },
          ] as const).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={`min-h-[38px] px-3 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                statusFilter === tab.id
                  ? 'bg-white text-[#17211B] shadow-xs'
                  : 'text-[#526157] hover:text-[#17211B]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
          <div className="relative flex-1 sm:w-56">
            <Search className="w-4 h-4 text-[#6D7B71] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar agricultor o finca..."
              className="w-full min-h-[42px] pl-9 pr-3 rounded-xl border border-[#DFE4DC] bg-white text-sm text-[#17211B] focus:outline-none focus:border-[#1F5B3F]"
            />
          </div>
          <select
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value as 'todas' | WaitlistPriority)}
            aria-label="Filtrar por prioridad"
            className="min-h-[42px] px-3 rounded-xl border border-[#DFE4DC] bg-white text-sm text-[#17211B] focus:outline-none focus:border-[#1F5B3F]"
          >
            <option value="todas">Todas las prioridades</option>
            <option value="alta">Alta · Urgencia</option>
            <option value="normal">Normal</option>
            <option value="flexible">Flexible</option>
          </select>
        </div>
      </div>

      {/* Lista de solicitudes */}
      <div className="bg-white border border-[#DFE4DC] rounded-2xl overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-10 text-center">
            <Clock className="w-8 h-8 text-[#6D7B71] mx-auto mb-3" />
            <h2 className="font-display text-base font-bold text-[#17211B]">
              Sin solicitudes en esta vista
            </h2>
            <p className="mt-1 text-sm text-[#526157] max-w-md mx-auto">
              Cuando un día esté completo o un cliente necesite adelantar una visita técnica, añádelo a la cola para asignarlo automáticamente en cuanto quede un espacio libre.
            </p>
            <button
              type="button"
              onClick={() => onOpenNewWaitlist(selectedDate)}
              className="mt-5 min-h-[44px] px-5 rounded-xl bg-[#1F5B3F] text-white text-sm font-semibold hover:bg-[#174630] transition-colors cursor-pointer"
            >
              Añadir a lista de espera
            </button>
          </div>
        ) : (
          <div className="divide-y divide-[#DFE4DC]">
            {filtered.map((entry, idx) => {
              const slotOptions = getOpenSlotsForDate(entry.preferredDate, settings, appointments);
              const fallbackSlot = slotOptions[0] || openSlotsSelected[0] || '';
              const fallbackDate = slotOptions.length > 0 ? entry.preferredDate : selectedDate;
              const isBusy = busyId === entry.id;
              const waUrl = buildWhatsAppUrl(entry.phone, settings.whatsappTemplate, {
                nombre: entry.farmerName,
                fecha: entry.assignedDate || entry.preferredDate,
                hora: entry.assignedTime || fallbackSlot || '09:00',
                finca: entry.farmName,
                servicio: entry.serviceType,
              });

              return (
                <div
                  key={entry.id}
                  className="p-4 sm:px-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#6D7B71]">
                      {entry.status === 'esperando' && (
                        <span className="font-mono tabular-nums font-medium text-[#17211B]">
                          Turno #{idx + 1}
                        </span>
                      )}
                      {entry.status === 'esperando' && <span aria-hidden="true">·</span>}
                      <span
                        className={
                          entry.priority === 'alta'
                            ? 'text-[#9A4A06] font-semibold'
                            : 'text-[#526157]'
                        }
                      >
                        {PRIORITY_LABELS[entry.priority]}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        {formatDateShortES(entry.preferredDate)} (±{entry.flexibleDays} d)
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{TIME_WINDOW_LABELS[entry.timeWindow]}</span>
                    </div>

                    <div className="mt-1 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                      <h3 className="text-base font-semibold text-[#17211B]">
                        {entry.farmerName}
                      </h3>
                      <span className="text-xs text-[#526157]">
                        {entry.farmName} · {entry.cropType}
                      </span>
                    </div>

                    <p className="mt-1 text-sm text-[#526157]">
                      {entry.serviceType}
                      {entry.status === 'asignada' && entry.assignedDate && (
                        <span className="text-[#1F5B3F] font-medium">
                          {' '}· Asignada el {formatDateShortES(entry.assignedDate)} a las {entry.assignedTime}
                        </span>
                      )}
                      {entry.status === 'expirada' && (
                        <span className="text-[#6D7B71]"> · Solicitud cerrada</span>
                      )}
                    </p>

                    {entry.notes && (
                      <p className="mt-1 text-xs text-[#6D7B71] line-clamp-2">{entry.notes}</p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {entry.status === 'esperando' && (
                      <>
                        {fallbackSlot && (
                          <button
                            type="button"
                            onClick={async () => {
                              setBusyId(entry.id);
                              try {
                                await onPromoteEntry(entry, fallbackDate, fallbackSlot);
                              } finally {
                                setBusyId(null);
                              }
                            }}
                            disabled={isBusy}
                            className="min-h-[40px] px-3.5 rounded-xl bg-[#1F5B3F] text-white text-xs font-semibold hover:bg-[#174630] transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60"
                          >
                            Asignar {formatDateShortES(fallbackDate)} {fallbackSlot}
                          </button>
                        )}
                        {entry.priority !== 'alta' && (
                          <button
                            type="button"
                            onClick={async () => {
                              setBusyId(entry.id);
                              try {
                                await onChangePriority(entry.id, 'alta');
                              } finally {
                                setBusyId(null);
                              }
                            }}
                            disabled={isBusy}
                            className="inline-flex items-center gap-1 min-h-[40px] px-3 rounded-xl border border-[#DFE4DC] bg-white text-[#9A4A06] text-xs font-medium hover:bg-[#FEF3E6] transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                            <span>Priorizar</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={async () => {
                            setBusyId(entry.id);
                            try {
                              await onExpireEntry(entry.id);
                            } finally {
                              setBusyId(null);
                            }
                          }}
                          disabled={isBusy}
                          className="min-h-[40px] px-3 rounded-xl text-xs font-medium text-[#526157] hover:bg-[#EFF2ED] transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60"
                        >
                          Cerrar
                        </button>
                      </>
                    )}

                    {waUrl && (
                      <a
                        href={waUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 min-h-[40px] px-3 rounded-xl border border-[#DFE4DC] bg-white text-xs font-medium text-[#17211B] hover:bg-[#EFF2ED] transition-colors whitespace-nowrap"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        <span>WhatsApp</span>
                      </a>
                    )}

                    <button
                      type="button"
                      onClick={async () => {
                        setBusyId(entry.id);
                        try {
                          await onDeleteEntry(entry.id);
                        } finally {
                          setBusyId(null);
                        }
                      }}
                      disabled={isBusy}
                      aria-label="Eliminar solicitud"
                      className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-[#6D7B71] hover:text-[#991B1B] hover:bg-[#FEEEEE] transition-colors cursor-pointer disabled:opacity-60"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
