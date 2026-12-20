import { useEffect, useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import type { Farmer, TimeWindow, WaitlistPriority } from '../types';
import { createFarmer, createWaitlistEntry } from '../lib/firestoreService';
import { CROP_OPTIONS, LIMITS, SERVICE_OPTIONS } from '../lib/validation';

interface WaitlistModalProps {
  open: boolean;
  ownerId: string;
  farmers: Farmer[];
  defaultDate: string;
  defaultFarmerId?: string;
  defaultMaxWaitDays: number;
  onClose: () => void;
  onCreated: () => void;
}

export function WaitlistModal({
  open,
  ownerId,
  farmers,
  defaultDate,
  defaultFarmerId,
  defaultMaxWaitDays,
  onClose,
  onCreated,
}: WaitlistModalProps) {
  const [creatingNewFarmer, setCreatingNewFarmer] = useState(false);
  const [farmerId, setFarmerId] = useState('');
  const [newName, setNewName] = useState('');
  const [newFarm, setNewFarm] = useState('');
  const [newCrop, setNewCrop] = useState<string>(CROP_OPTIONS[0]);
  const [newPhone, setNewPhone] = useState('');

  const [serviceType, setServiceType] = useState<string>(SERVICE_OPTIONS[0]);
  const [preferredDate, setPreferredDate] = useState(defaultDate);
  const [timeWindow, setTimeWindow] = useState<TimeWindow>('cualquiera');
  const [priority, setPriority] = useState<WaitlistPriority>('normal');
  const [flexibleDays, setFlexibleDays] = useState(Math.min(7, defaultMaxWaitDays || 7));
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setPreferredDate(defaultDate);
    setTimeWindow('cualquiera');
    setPriority('normal');
    setFlexibleDays(Math.min(7, defaultMaxWaitDays || 7));
    setServiceType(SERVICE_OPTIONS[0]);
    setNotes('');
    setError(null);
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
  }, [open, defaultDate, defaultFarmerId, defaultMaxWaitDays, farmers]);

  if (!open) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      let targetFarmer: Farmer | undefined;
      if (creatingNewFarmer) {
        if (!newName.trim() || !newFarm.trim()) {
          setError('Indica el nombre del agricultor y su finca.');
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
          setError('Selecciona un agricultor válido.');
          setSaving(false);
          return;
        }
      }

      await createWaitlistEntry(ownerId, {
        farmer: targetFarmer,
        serviceType,
        preferredDate,
        timeWindow,
        priority,
        flexibleDays,
        notes,
      });
      onCreated();
      onClose();
    } catch {
      setError('No se pudo añadir la solicitud a la lista de espera.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/45 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Añadir a lista de espera"
    >
      <div className="w-full sm:max-w-lg max-h-[92vh] bg-white rounded-t-3xl sm:rounded-2xl border border-[#DFE4DC] flex flex-col overflow-hidden">
        <div className="w-10 h-1 bg-[#C9D1C5] rounded-full mx-auto mt-3 sm:hidden" />
        <div className="px-6 py-4 flex items-center justify-between gap-4 border-b border-[#DFE4DC]">
          <h2 className="font-display text-lg font-bold text-[#17211B]">
            Añadir a lista de espera automática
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
          {farmers.length > 0 && (
            <div className="flex items-center gap-1 p-1 bg-[#EFF2ED] rounded-xl">
              <button
                type="button"
                onClick={() => setCreatingNewFarmer(false)}
                className={`flex-1 min-h-[38px] rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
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
                className={`flex-1 min-h-[38px] rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  creatingNewFarmer
                    ? 'bg-white text-[#17211B] shadow-xs'
                    : 'text-[#526157] hover:text-[#17211B]'
                }`}
              >
                Registrar nuevo
              </button>
            </div>
          )}

          {!creatingNewFarmer ? (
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
              <span className="text-xs font-medium text-[#526157]">Motivo / servicio</span>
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

            <label className="block">
              <span className="text-xs font-medium text-[#526157]">Fecha deseada</span>
              <input
                type="date"
                required
                value={preferredDate}
                onChange={(e) => setPreferredDate(e.target.value)}
                className="mt-1.5 w-full min-h-[44px] rounded-xl border border-[#C9D1C5] bg-white px-3.5 text-sm font-mono tabular-nums text-[#17211B] focus:outline-none focus:border-[#1F5B3F]"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block">
              <span className="text-xs font-medium text-[#526157]">Franja horaria preferida</span>
              <select
                value={timeWindow}
                onChange={(e) => setTimeWindow(e.target.value as TimeWindow)}
                className="mt-1.5 w-full min-h-[44px] rounded-xl border border-[#C9D1C5] bg-white px-3 text-sm text-[#17211B] focus:outline-none focus:border-[#1F5B3F]"
              >
                <option value="cualquiera">Cualquier horario</option>
                <option value="manana">Mañana (antes 13:00)</option>
                <option value="tarde">Tarde (desde 13:00)</option>
              </select>
            </label>

            <label className="block">
              <span className="text-xs font-medium text-[#526157]">Flexibilidad (días alrededor)</span>
              <input
                type="number"
                min={0}
                max={60}
                value={flexibleDays}
                onChange={(e) => setFlexibleDays(Number(e.target.value) || 0)}
                className="mt-1.5 w-full min-h-[44px] rounded-xl border border-[#C9D1C5] bg-white px-3.5 text-sm font-mono tabular-nums text-[#17211B] focus:outline-none focus:border-[#1F5B3F]"
              />
            </label>
          </div>

          <div>
            <span className="block text-xs font-medium text-[#526157] mb-1.5">Prioridad en la cola</span>
            <div className="grid grid-cols-3 gap-2">
              {([
                { value: 'alta', label: 'Urgencia' },
                { value: 'normal', label: 'Normal' },
                { value: 'flexible', label: 'Flexible' },
              ] as const).map((item) => (
                <button
                  key={item.value}
                  type="button"
                  onClick={() => setPriority(item.value)}
                  className={`min-h-[42px] rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                    priority === item.value
                      ? item.value === 'alta'
                        ? 'bg-[#FEF3E6] border-[#D97706] text-[#9A4A06]'
                        : 'bg-[#E8F0EB] border-[#1F5B3F] text-[#1F5B3F]'
                      : 'bg-white border-[#DFE4DC] text-[#526157] hover:bg-[#EFF2ED]'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          <label className="block">
            <span className="text-xs font-medium text-[#526157]">Detalles de la solicitud</span>
            <textarea
              rows={2}
              maxLength={LIMITS.notesMax}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Ej. Síntomas de plaga, disponibilidad de acceso..."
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
              className="min-h-[44px] px-5 rounded-xl bg-[#1F5B3F] text-white text-sm font-semibold hover:bg-[#174630] disabled:opacity-60 transition-colors cursor-pointer"
            >
              {saving ? 'Guardando...' : 'Unir a lista de espera'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
