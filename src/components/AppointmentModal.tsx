import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Clock, X } from 'lucide-react';
import type {
  AgronomistSettings,
  Appointment,
  Farmer,
  TimeWindow,
  WaitlistPriority,
} from '../types';
import {
  createAppointment,
  createFarmer,
  createWaitlistEntry,
  updateAppointmentDetails,
} from '../lib/firestoreService';
import { generateDailySlots, getOccupiedSlotMap } from '../lib/scheduler';
import { CROP_OPTIONS, LIMITS, SERVICE_OPTIONS } from '../lib/validation';

interface AppointmentModalProps {
  open: boolean;
  ownerId: string;
  settings: AgronomistSettings;
  farmers: Farmer[];
  appointments: Appointment[];
  defaultDate: string;
  defaultTimeSlot?: string;
  defaultFarmerId?: string;
  editingAppointment: Appointment | null;
  onClose: () => void;
  onSaved: (mode: 'cita' | 'espera') => void;
}

export function AppointmentModal({
  open,
  ownerId,
  settings,
  farmers,
  appointments,
  defaultDate,
  defaultTimeSlot,
  defaultFarmerId,
  editingAppointment,
  onClose,
  onSaved,
}: AppointmentModalProps) {
  const [creatingNewFarmer, setCreatingNewFarmer] = useState(false);
  const [farmerId, setFarmerId] = useState('');
  const [newName, setNewName] = useState('');
  const [newFarm, setNewFarm] = useState('');
  const [newCrop, setNewCrop] = useState<string>(CROP_OPTIONS[0]);
  const [newPhone, setNewPhone] = useState('');

  const [date, setDate] = useState(defaultDate);
  const [timeSlot, setTimeSlot] = useState(defaultTimeSlot || '');
  const [serviceType, setServiceType] = useState<string>(SERVICE_OPTIONS[0]);
  const [notes, setNotes] = useState('');
  const [priority, setPriority] = useState<WaitlistPriority>('normal');
  const [timeWindow, setTimeWindow] = useState<TimeWindow>('cualquiera');
  const [flexibleDays, setFlexibleDays] = useState(5);

  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const dailySlots = useMemo(() => generateDailySlots(date, settings), [date, settings]);
  const occupiedMap = useMemo(() => {
    const raw = getOccupiedSlotMap(appointments, date);
    if (editingAppointment && editingAppointment.date === date) {
      raw.delete(editingAppointment.timeSlot);
    }
    return raw;
  }, [appointments, date, editingAppointment]);

  const openSlots = useMemo(
    () => dailySlots.filter((s) => !occupiedMap.has(s)),
    [dailySlots, occupiedMap],
  );
  const isSelectedSlotBusy = Boolean(timeSlot) && occupiedMap.has(timeSlot);
  const dayIsFull = openSlots.length === 0;
  const waitlistMode = !editingAppointment && (dayIsFull || isSelectedSlotBusy);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (editingAppointment) {
      setDate(editingAppointment.date);
      setTimeSlot(editingAppointment.timeSlot);
      setServiceType(editingAppointment.serviceType);
      setNotes(editingAppointment.notes);
      setFarmerId(editingAppointment.farmerId);
      setCreatingNewFarmer(false);
    } else {
      setDate(defaultDate);
      setTimeSlot(defaultTimeSlot || '');
      setServiceType(SERVICE_OPTIONS[0]);
      setNotes('');
      setPriority('normal');
      setTimeWindow('cualquiera');
      setFlexibleDays(Math.min(7, settings.maxWaitDays || 7));
      if (defaultFarmerId && farmers.some((f) => f.id === defaultFarmerId)) {
        setFarmerId(defaultFarmerId);
        setCreatingNewFarmer(false);
      } else if (farmers.length > 0) {
        setFarmerId(farmers[0].id);
        setCreatingNewFarmer(false);
      } else {
        setFarmerId('');
        setCreatingNewFarmer(true);
      }
      setNewName('');
      setNewFarm('');
      setNewCrop(CROP_OPTIONS[0]);
      setNewPhone('');
    }
  }, [open, editingAppointment, defaultDate, defaultTimeSlot, defaultFarmerId, farmers, settings.maxWaitDays]);

  useEffect(() => {
    if (!open || editingAppointment) return;
    if (!timeSlot && openSlots.length > 0) {
      setTimeSlot(openSlots[0]);
    }
  }, [open, editingAppointment, timeSlot, openSlots]);

  if (!open) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      if (editingAppointment) {
        if (!timeSlot) {
          setError('Elige un horario para la cita.');
          setSaving(false);
          return;
        }
        await updateAppointmentDetails(editingAppointment.id, {
          date,
          timeSlot,
          durationMinutes: editingAppointment.durationMinutes,
          serviceType,
          notes,
        });
        onSaved('cita');
        onClose();
        return;
      }

      let targetFarmer: Farmer | undefined;
      if (creatingNewFarmer) {
        if (!newName.trim() || !newFarm.trim()) {
          setError('Indica el nombre del agricultor y el nombre de la finca.');
          setSaving(false);
          return;
        }
        targetFarmer = await createFarmer(ownerId, {
          name: newName,
          farmName: newFarm,
          cropType: newCrop,
          hectares: 0,
          zone: '',
          phone: newPhone,
          email: '',
          notes: '',
        });
      } else {
        targetFarmer = farmers.find((f) => f.id === farmerId);
        if (!targetFarmer) {
          setError('Selecciona un agricultor para agendar.');
          setSaving(false);
          return;
        }
      }

      if (waitlistMode) {
        await createWaitlistEntry(ownerId, {
          farmer: targetFarmer,
          serviceType,
          preferredDate: date,
          timeWindow,
          priority,
          flexibleDays,
          notes,
        });
        onSaved('espera');
      } else {
        if (!timeSlot) {
          setError('Selecciona un horario libre.');
          setSaving(false);
          return;
        }
        await createAppointment(ownerId, {
          farmer: targetFarmer,
          serviceType,
          date,
          timeSlot,
          durationMinutes: settings.slotDurationMinutes,
          notes,
        });
        onSaved('cita');
      }
      onClose();
    } catch {
      setError('No pudimos guardar la reserva. Verifica los datos e inténtalo de nuevo.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/45 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label={editingAppointment ? 'Reprogramar cita' : 'Nueva cita'}
    >
      <div className="w-full sm:max-w-lg max-h-[92vh] bg-white rounded-t-3xl sm:rounded-2xl border border-[#DFE4DC] flex flex-col overflow-hidden">
        <div className="w-10 h-1 bg-[#C9D1C5] rounded-full mx-auto mt-3 sm:hidden" />
        <div className="px-6 py-4 flex items-center justify-between gap-4 border-b border-[#DFE4DC]">
          <h2 className="font-display text-lg font-bold text-[#17211B]">
            {editingAppointment
              ? 'Reprogramar cita'
              : waitlistMode
                ? 'Día o turno ocupado · Lista de espera'
                : 'Agendar nueva cita'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] min-w-[40px] -mr-2 flex items-center justify-center rounded-lg text-[#526157] hover:bg-[#EFF2ED] cursor-pointer"
            aria-label="Cerrar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="overflow-y-auto px-6 py-5 space-y-4">
          {!editingAppointment && farmers.length > 0 && (
            <div className="flex items-center gap-1 p-1 bg-[#EFF2ED] rounded-xl">
              <button
                type="button"
                onClick={() => setCreatingNewFarmer(false)}
                className={`flex-1 min-h-[38px] rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  !creatingNewFarmer
                    ? 'bg-white text-[#17211B] shadow-xs'
                    : 'text-[#526157] hover:text-[#17211B]'
                }`}
              >
                Agricultor existente
              </button>
              <button
                type="button"
                onClick={() => setCreatingNewFarmer(true)}
                className={`flex-1 min-h-[38px] rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  creatingNewFarmer
                    ? 'bg-white text-[#17211B] shadow-xs'
                    : 'text-[#526157] hover:text-[#17211B]'
                }`}
              >
                Registrar nuevo
              </button>
            </div>
          )}

          {editingAppointment ? (
            <div className="py-2 border-b border-[#DFE4DC]">
              <p className="text-sm font-semibold text-[#17211B]">{editingAppointment.farmerName}</p>
              <p className="text-xs text-[#526157]">
                {editingAppointment.farmName} · {editingAppointment.cropType}
              </p>
            </div>
          ) : !creatingNewFarmer ? (
            <label className="block">
              <span className="text-xs font-medium text-[#526157]">Agricultor o cliente</span>
              <select
                value={farmerId}
                onChange={(e) => setFarmerId(e.target.value)}
                className="mt-1.5 w-full min-h-[44px] rounded-xl border border-[#C9D1C5] bg-white px-3 text-sm text-[#17211B] focus:outline-none focus:border-[#1F5B3F]"
              >
                {farmers.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name} · {f.farmName} ({f.cropType})
                  </option>
                ))}
              </select>
            </label>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                required
                maxLength={LIMITS.nameMax}
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Nombre del agricultor"
                className="w-full min-h-[44px] rounded-xl border border-[#C9D1C5] px-3.5 text-sm focus:outline-none focus:border-[#1F5B3F]"
              />
              <input
                type="text"
                required
                maxLength={LIMITS.farmNameMax}
                value={newFarm}
                onChange={(e) => setNewFarm(e.target.value)}
                placeholder="Nombre de la finca"
                className="w-full min-h-[44px] rounded-xl border border-[#C9D1C5] px-3.5 text-sm focus:outline-none focus:border-[#1F5B3F]"
              />
              <select
                value={newCrop}
                onChange={(e) => setNewCrop(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-[#C9D1C5] bg-white px-3 text-sm focus:outline-none focus:border-[#1F5B3F]"
              >
                {CROP_OPTIONS.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <input
                type="tel"
                maxLength={LIMITS.phoneMax}
                value={newPhone}
                onChange={(e) => setNewPhone(e.target.value)}
                placeholder="Teléfono / WhatsApp"
                className="w-full min-h-[44px] rounded-xl border border-[#C9D1C5] px-3.5 text-sm font-mono tabular-nums focus:outline-none focus:border-[#1F5B3F]"
              />
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block">
              <span className="text-xs font-medium text-[#526157]">Fecha</span>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => {
                  setDate(e.target.value);
                  setTimeSlot('');
                }}
                className="mt-1.5 w-full min-h-[44px] rounded-xl border border-[#C9D1C5] bg-white px-3.5 text-sm font-mono tabular-nums text-[#17211B] focus:outline-none focus:border-[#1F5B3F]"
              />
            </label>

            <label className="block">
              <span className="text-xs font-medium text-[#526157]">Servicio agronómico</span>
              <select
                value={serviceType}
                onChange={(e) => setServiceType(e.target.value)}
                className="mt-1.5 w-full min-h-[44px] rounded-xl border border-[#C9D1C5] bg-white px-3 text-sm text-[#17211B] focus:outline-none focus:border-[#1F5B3F]"
              >
                {SERVICE_OPTIONS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-medium text-[#526157]">Horarios del día</span>
              <span className="text-xs font-mono tabular-nums text-[#6D7B71]">
                {openSlots.length} {openSlots.length === 1 ? 'libre' : 'libres'}
              </span>
            </div>
            {dailySlots.length === 0 ? (
              <div className="rounded-xl bg-[#FEF3E6] px-4 py-3 text-sm text-[#9A4A06]">
                Este día no está configurado como jornada laboral. Puedes registrar al agricultor en la lista de espera automática.
              </div>
            ) : (
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                {dailySlots.map((slot) => {
                  const busy = occupiedMap.has(slot);
                  const selected = timeSlot === slot;
                  return (
                    <button
                      key={slot}
                      type="button"
                      onClick={() => setTimeSlot(slot)}
                      className={`min-h-[42px] rounded-xl border text-xs font-mono tabular-nums font-medium transition-colors cursor-pointer ${
                        selected
                          ? busy
                            ? 'bg-[#FEF3E6] border-[#D97706] text-[#9A4A06]'
                            : 'bg-[#1F5B3F] border-[#1F5B3F] text-white'
                          : busy
                            ? 'bg-[#EFF2ED] border-[#DFE4DC] text-[#6D7B71] line-through'
                            : 'bg-white border-[#C9D1C5] text-[#17211B] hover:border-[#1F5B3F]'
                      }`}
                    >
                      {slot}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {waitlistMode && (
            <div className="rounded-xl bg-[#FEF3E6] p-4 space-y-3">
              <div className="flex items-start gap-2.5 text-[#9A4A06]">
                <Clock className="w-4 h-4 mt-0.5 shrink-0" />
                <p className="text-xs leading-relaxed">
                  {dayIsFull
                    ? 'No quedan huecos libres ese día. El agricultor se guardará en la lista de espera y recibirá el primer turno que se libere automáticamente.'
                    : `El turno de las ${timeSlot} ya está ocupado. Al guardar, quedará en lista de espera automática para esa fecha.`}
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <select
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as WaitlistPriority)}
                  className="min-h-[40px] rounded-lg border border-[#E5C9A1] bg-white px-2.5 text-xs text-[#17211B]"
                >
                  <option value="alta">Alta · Urgencia</option>
                  <option value="normal">Normal</option>
                  <option value="flexible">Flexible</option>
                </select>
                <select
                  value={timeWindow}
                  onChange={(e) => setTimeWindow(e.target.value as TimeWindow)}
                  className="min-h-[40px] rounded-lg border border-[#E5C9A1] bg-white px-2.5 text-xs text-[#17211B]"
                >
                  <option value="cualquiera">Cualquier hora</option>
                  <option value="manana">Mañana</option>
                  <option value="tarde">Tarde</option>
                </select>
                <input
                  type="number"
                  min={0}
                  max={60}
                  value={flexibleDays}
                  onChange={(e) => setFlexibleDays(Number(e.target.value) || 0)}
                  aria-label="Días flexibles"
                  title="Días de margen"
                  className="min-h-[40px] rounded-lg border border-[#E5C9A1] bg-white px-2.5 text-xs font-mono tabular-nums text-[#17211B]"
                />
              </div>
            </div>
          )}

          <label className="block">
            <span className="text-xs font-medium text-[#526157]">Observaciones de la visita</span>
            <textarea
              rows={2}
              maxLength={LIMITS.notesMax}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Lote, síntomas detectados, muestras requeridas..."
              className="mt-1.5 w-full rounded-xl border border-[#C9D1C5] bg-white px-3.5 py-2.5 text-sm text-[#17211B] focus:outline-none focus:border-[#1F5B3F] resize-none"
            />
          </label>

          {error && (
            <p className="text-sm text-[#991B1B] bg-[#FEEEEE] rounded-xl px-3.5 py-2.5">
              {error}
            </p>
          )}

          <div className="pt-2 flex items-center justify-end gap-3 border-t border-[#DFE4DC]">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-4 rounded-xl text-sm font-medium text-[#526157] hover:bg-[#EFF2ED] cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className={`min-h-[44px] px-5 rounded-xl text-white text-sm font-semibold disabled:opacity-60 transition-colors cursor-pointer ${
                waitlistMode ? 'bg-[#9A4A06] hover:bg-[#7C3B05]' : 'bg-[#1F5B3F] hover:bg-[#174630]'
              }`}
            >
              {saving
                ? 'Guardando...'
                : editingAppointment
                  ? 'Guardar cambios'
                  : waitlistMode
                    ? 'Guardar en lista de espera'
                    : 'Confirmar cita'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
