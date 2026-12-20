import { useMemo, useState } from 'react';
import {
  CalendarPlus,
  Clock,
  Pencil,
  Phone,
  Plus,
  Search,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import type { Appointment, Farmer, WaitlistEntry } from '../types';
import { formatDateShortES } from '../lib/scheduler';
import { CROP_OPTIONS } from '../lib/validation';

interface FarmersViewProps {
  farmers: Farmer[];
  appointments: Appointment[];
  waitlist: WaitlistEntry[];
  onOpenNewFarmer: () => void;
  onOpenEditFarmer: (farmer: Farmer) => void;
  onDeleteFarmer: (farmerId: string) => Promise<void>;
  onScheduleForFarmer: (farmerId: string) => void;
  onWaitlistForFarmer: (farmerId: string) => void;
}

export function FarmersView({
  farmers,
  appointments,
  waitlist,
  onOpenNewFarmer,
  onOpenEditFarmer,
  onDeleteFarmer,
  onScheduleForFarmer,
  onWaitlistForFarmer,
}: FarmersViewProps) {
  const [search, setSearch] = useState('');
  const [cropFilter, setCropFilter] = useState('todos');
  const [selectedFarmerId, setSelectedFarmerId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return farmers
      .filter((f) => {
        if (cropFilter !== 'todos' && f.cropType !== cropFilter) return false;
        if (q) {
          const hay = `${f.name} ${f.farmName} ${f.cropType} ${f.zone} ${f.phone}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => a.name.localeCompare(b.name, 'es'));
  }, [farmers, search, cropFilter]);

  const activeFarmer = useMemo(
    () => farmers.find((f) => f.id === selectedFarmerId) || null,
    [farmers, selectedFarmerId],
  );

  const activeFarmerAppointments = useMemo(
    () =>
      activeFarmer
        ? appointments
            .filter((a) => a.farmerId === activeFarmer.id)
            .sort((a, b) => `${b.date} ${b.timeSlot}`.localeCompare(`${a.date} ${a.timeSlot}`))
        : [],
    [activeFarmer, appointments],
  );

  const activeFarmerWaitlist = useMemo(
    () =>
      activeFarmer ? waitlist.filter((w) => w.farmerId === activeFarmer.id) : [],
    [activeFarmer, waitlist],
  );

  const totalHectares = useMemo(
    () => farmers.reduce((sum, f) => sum + (Number(f.hectares) || 0), 0),
    [farmers],
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#17211B]">
            Agricultores y fincas
          </h1>
          <p className="mt-1 text-sm text-[#526157] font-mono tabular-nums">
            {farmers.length} {farmers.length === 1 ? 'cliente' : 'clientes'} · {totalHectares.toFixed(1)} ha gestionadas
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenNewFarmer}
          className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 rounded-xl bg-[#1F5B3F] text-white text-sm font-semibold hover:bg-[#174630] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Nuevo agricultor</span>
        </button>
      </div>

      {/* Filtros */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-[#6D7B71] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por nombre, finca, zona o teléfono..."
            className="w-full min-h-[42px] pl-9 pr-3 rounded-xl border border-[#DFE4DC] bg-white text-sm text-[#17211B] focus:outline-none focus:border-[#1F5B3F]"
          />
        </div>
        <select
          value={cropFilter}
          onChange={(e) => setCropFilter(e.target.value)}
          aria-label="Filtrar por cultivo"
          className="min-h-[42px] px-3 rounded-xl border border-[#DFE4DC] bg-white text-sm text-[#17211B] focus:outline-none focus:border-[#1F5B3F]"
        >
          <option value="todos">Todos los cultivos</option>
          {CROP_OPTIONS.map((crop) => (
            <option key={crop} value={crop}>
              {crop}
            </option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className={`${activeFarmer ? 'lg:col-span-7' : 'lg:col-span-12'} bg-white border border-[#DFE4DC] rounded-2xl overflow-hidden`}>
          {filtered.length === 0 ? (
            <div className="p-10 text-center">
              <Users className="w-8 h-8 text-[#6D7B71] mx-auto mb-3" />
              <h2 className="font-display text-base font-bold text-[#17211B]">
                No hay agricultores registrados
              </h2>
              <p className="mt-1 text-sm text-[#526157] max-w-sm mx-auto">
                Registra a tus clientes con su cultivo, superficie y WhatsApp para agendar visitas y activar avisos automáticos.
              </p>
              <button
                type="button"
                onClick={onOpenNewFarmer}
                className="mt-5 min-h-[44px] px-5 rounded-xl bg-[#1F5B3F] text-white text-sm font-semibold hover:bg-[#174630] transition-colors cursor-pointer"
              >
                Registrar primer agricultor
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#DFE4DC] text-xs font-medium text-[#6D7B71]">
                    <th className="px-5 py-3.5">Agricultor y finca</th>
                    <th className="px-4 py-3.5 hidden sm:table-cell">Cultivo</th>
                    <th className="px-4 py-3.5 text-right hidden md:table-cell">Superficie</th>
                    <th className="px-4 py-3.5 hidden sm:table-cell">Teléfono</th>
                    <th className="px-5 py-3.5 text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#DFE4DC]">
                  {filtered.map((farmer) => {
                    const isSelected = selectedFarmerId === farmer.id;
                    return (
                      <tr
                        key={farmer.id}
                        onClick={() => setSelectedFarmerId(farmer.id)}
                        className={`cursor-pointer transition-colors ${
                          isSelected ? 'bg-[#E8F0EB]/60' : 'hover:bg-[#F7F8F6]'
                        }`}
                      >
                        <td className="px-5 py-3.5">
                          <p className="text-sm font-semibold text-[#17211B]">{farmer.name}</p>
                          <p className="text-xs text-[#526157]">
                            {farmer.farmName}
                            {farmer.zone ? ` · ${farmer.zone}` : ''}
                          </p>
                        </td>
                        <td className="px-4 py-3.5 text-sm text-[#526157] hidden sm:table-cell">
                          {farmer.cropType}
                        </td>
                        <td className="px-4 py-3.5 text-right font-mono text-sm tabular-nums text-[#17211B] hidden md:table-cell">
                          {Number(farmer.hectares || 0).toFixed(1)} ha
                        </td>
                        <td className="px-4 py-3.5 font-mono text-xs tabular-nums text-[#526157] hidden sm:table-cell">
                          {farmer.phone || '—'}
                        </td>
                        <td className="px-5 py-3.5 text-right" onClick={(e) => e.stopPropagation()}>
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => onScheduleForFarmer(farmer.id)}
                              className="min-h-[36px] px-2.5 rounded-lg text-xs font-semibold text-[#1F5B3F] hover:bg-[#E8F0EB] transition-colors whitespace-nowrap cursor-pointer"
                            >
                              Citar
                            </button>
                            <button
                              type="button"
                              onClick={() => onOpenEditFarmer(farmer)}
                              aria-label={`Editar ${farmer.name}`}
                              className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-[#526157] hover:bg-[#EFF2ED] cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Panel de detalle del agricultor */}
        {activeFarmer && (
          <aside className="lg:col-span-5 bg-white border border-[#DFE4DC] rounded-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-[#DFE4DC] flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h2 className="font-display text-lg font-bold text-[#17211B] truncate">
                  {activeFarmer.name}
                </h2>
                <p className="text-xs text-[#526157]">
                  {activeFarmer.farmName} · {activeFarmer.cropType} · {Number(activeFarmer.hectares || 0).toFixed(1)} ha
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedFarmerId(null)}
                aria-label="Cerrar detalle"
                className="min-h-[38px] min-w-[38px] -mr-2 -mt-1 flex items-center justify-center rounded-lg text-[#526157] hover:bg-[#EFF2ED] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-5">
              <div className="space-y-1.5 text-sm text-[#526157]">
                {activeFarmer.phone && (
                  <p className="flex items-center gap-2 font-mono tabular-nums text-[#17211B]">
                    <Phone className="w-4 h-4 text-[#6D7B71]" />
                    <a href={`tel:${activeFarmer.phone}`} className="hover:underline">
                      {activeFarmer.phone}
                    </a>
                  </p>
                )}
                {activeFarmer.email && <p>{activeFarmer.email}</p>}
                {activeFarmer.zone && <p>Zona: {activeFarmer.zone}</p>}
                {activeFarmer.notes && (
                  <p className="pt-2 text-xs leading-relaxed text-[#526157] border-t border-[#DFE4DC]">
                    {activeFarmer.notes}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => onScheduleForFarmer(activeFarmer.id)}
                  className="inline-flex items-center justify-center gap-1.5 min-h-[42px] px-3 rounded-xl bg-[#1F5B3F] text-white text-xs font-semibold hover:bg-[#174630] transition-colors cursor-pointer"
                >
                  <CalendarPlus className="w-3.5 h-3.5" />
                  <span>Nueva cita</span>
                </button>
                <button
                  type="button"
                  onClick={() => onWaitlistForFarmer(activeFarmer.id)}
                  className="inline-flex items-center justify-center gap-1.5 min-h-[42px] px-3 rounded-xl border border-[#C9D1C5] bg-white text-[#17211B] text-xs font-medium hover:bg-[#EFF2ED] transition-colors cursor-pointer"
                >
                  <Clock className="w-3.5 h-3.5" />
                  <span>A espera</span>
                </button>
              </div>

              <div className="pt-3 border-t border-[#DFE4DC]">
                <h3 className="text-xs font-semibold text-[#6D7B71] mb-2">
                  Historial de citas ({activeFarmerAppointments.length})
                </h3>
                {activeFarmerAppointments.length === 0 ? (
                  <p className="text-xs text-[#6D7B71]">Aún sin citas registradas.</p>
                ) : (
                  <ul className="space-y-2">
                    {activeFarmerAppointments.slice(0, 5).map((apt) => (
                      <li key={apt.id} className="text-xs text-[#526157] flex items-center justify-between gap-2">
                        <span className="truncate">
                          <span className="font-mono tabular-nums text-[#17211B]">
                            {formatDateShortES(apt.date)} {apt.timeSlot}
                          </span>{' '}
                          · {apt.serviceType}
                        </span>
                        <span className="shrink-0 capitalize text-[#6D7B71]">{apt.status}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {activeFarmerWaitlist.length > 0 && (
                <div className="pt-3 border-t border-[#DFE4DC]">
                  <h3 className="text-xs font-semibold text-[#6D7B71] mb-2">
                    Solicitudes en espera ({activeFarmerWaitlist.length})
                  </h3>
                  <ul className="space-y-1.5">
                    {activeFarmerWaitlist.map((w) => (
                      <li key={w.id} className="text-xs text-[#526157] flex items-center justify-between gap-2">
                        <span className="truncate">
                          {formatDateShortES(w.preferredDate)} · {w.serviceType}
                        </span>
                        <span className="shrink-0 capitalize text-[#9A4A06]">{w.status}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="pt-3 border-t border-[#DFE4DC] flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => onOpenEditFarmer(activeFarmer)}
                  className="text-xs font-medium text-[#17211B] hover:underline cursor-pointer"
                >
                  Editar datos
                </button>
                <button
                  type="button"
                  disabled={deletingId === activeFarmer.id}
                  onClick={async () => {
                    setDeletingId(activeFarmer.id);
                    try {
                      await onDeleteFarmer(activeFarmer.id);
                      setSelectedFarmerId(null);
                    } finally {
                      setDeletingId(null);
                    }
                  }}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#991B1B] hover:underline cursor-pointer disabled:opacity-50"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Eliminar</span>
                </button>
              </div>
            </div>
          </aside>
        )}
      </div>
    </div>
  );
}
