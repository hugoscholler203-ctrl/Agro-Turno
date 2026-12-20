import { useEffect, useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import type { Farmer } from '../types';
import { createFarmer, updateFarmer } from '../lib/firestoreService';
import { CROP_OPTIONS, LIMITS } from '../lib/validation';

interface FarmerModalProps {
  open: boolean;
  ownerId: string;
  editingFarmer: Farmer | null;
  onClose: () => void;
  onSaved: (farmer?: Farmer) => void;
}

export function FarmerModal({
  open,
  ownerId,
  editingFarmer,
  onClose,
  onSaved,
}: FarmerModalProps) {
  const [name, setName] = useState('');
  const [farmName, setFarmName] = useState('');
  const [cropType, setCropType] = useState<string>(CROP_OPTIONS[0]);
  const [hectares, setHectares] = useState('10');
  const [zone, setZone] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (editingFarmer) {
      setName(editingFarmer.name);
      setFarmName(editingFarmer.farmName);
      setCropType(editingFarmer.cropType || CROP_OPTIONS[0]);
      setHectares(String(editingFarmer.hectares ?? 0));
      setZone(editingFarmer.zone);
      setPhone(editingFarmer.phone);
      setEmail(editingFarmer.email);
      setNotes(editingFarmer.notes);
    } else {
      setName('');
      setFarmName('');
      setCropType(CROP_OPTIONS[0]);
      setHectares('5');
      setZone('');
      setPhone('');
      setEmail('');
      setNotes('');
    }
    setError(null);
  }, [open, editingFarmer]);

  if (!open) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !farmName.trim()) {
      setError('Indica el nombre del agricultor y el nombre de la finca.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const payload = {
        name,
        farmName,
        cropType,
        hectares: Number(hectares) || 0,
        zone,
        phone,
        email,
        notes,
      };
      if (editingFarmer) {
        await updateFarmer(editingFarmer.id, payload);
        onSaved();
      } else {
        const created = await createFarmer(ownerId, payload);
        onSaved(created);
      }
      onClose();
    } catch {
      setError('No se pudo guardar el registro del agricultor. Inténtalo de nuevo.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/45 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label={editingFarmer ? 'Editar agricultor' : 'Nuevo agricultor'}
    >
      <div className="w-full sm:max-w-lg max-h-[92vh] bg-white rounded-t-3xl sm:rounded-2xl border border-[#DFE4DC] flex flex-col overflow-hidden">
        <div className="w-10 h-1 bg-[#C9D1C5] rounded-full mx-auto mt-3 sm:hidden" />
        <div className="px-6 py-4 flex items-center justify-between gap-4 border-b border-[#DFE4DC]">
          <h2 className="font-display text-lg font-bold text-[#17211B]">
            {editingFarmer ? 'Editar agricultor' : 'Nuevo agricultor'}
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
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block">
              <span className="text-xs font-medium text-[#526157]">Nombre completo</span>
              <input
                type="text"
                required
                maxLength={LIMITS.nameMax}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ej. Elena Torres"
                className="mt-1.5 w-full min-h-[44px] rounded-xl border border-[#C9D1C5] bg-white px-3.5 text-sm text-[#17211B] focus:outline-none focus:border-[#1F5B3F] focus:ring-2 focus:ring-[#1F5B3F]/15"
              />
            </label>

            <label className="block">
              <span className="text-xs font-medium text-[#526157]">Nombre de la finca</span>
              <input
                type="text"
                required
                maxLength={LIMITS.farmNameMax}
                value={farmName}
                onChange={(e) => setFarmName(e.target.value)}
                placeholder="Ej. Finca Las Acacias"
                className="mt-1.5 w-full min-h-[44px] rounded-xl border border-[#C9D1C5] bg-white px-3.5 text-sm text-[#17211B] focus:outline-none focus:border-[#1F5B3F] focus:ring-2 focus:ring-[#1F5B3F]/15"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block">
              <span className="text-xs font-medium text-[#526157]">Cultivo principal</span>
              <select
                value={cropType}
                onChange={(e) => setCropType(e.target.value)}
                className="mt-1.5 w-full min-h-[44px] rounded-xl border border-[#C9D1C5] bg-white px-3 text-sm text-[#17211B] focus:outline-none focus:border-[#1F5B3F] focus:ring-2 focus:ring-[#1F5B3F]/15"
              >
                {CROP_OPTIONS.map((crop) => (
                  <option key={crop} value={crop}>
                    {crop}
                  </option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className="text-xs font-medium text-[#526157]">Superficie (hectáreas)</span>
              <input
                type="number"
                min={0}
                max={LIMITS.hectaresMax}
                step="0.1"
                value={hectares}
                onChange={(e) => setHectares(e.target.value)}
                className="mt-1.5 w-full min-h-[44px] rounded-xl border border-[#C9D1C5] bg-white px-3.5 text-sm font-mono tabular-nums text-[#17211B] focus:outline-none focus:border-[#1F5B3F] focus:ring-2 focus:ring-[#1F5B3F]/15"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block">
              <span className="text-xs font-medium text-[#526157]">Teléfono / WhatsApp</span>
              <input
                type="tel"
                maxLength={LIMITS.phoneMax}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+34 600 000 000"
                className="mt-1.5 w-full min-h-[44px] rounded-xl border border-[#C9D1C5] bg-white px-3.5 text-sm font-mono tabular-nums text-[#17211B] focus:outline-none focus:border-[#1F5B3F] focus:ring-2 focus:ring-[#1F5B3F]/15"
              />
            </label>

            <label className="block">
              <span className="text-xs font-medium text-[#526157]">Zona o localidad</span>
              <input
                type="text"
                maxLength={LIMITS.zoneMax}
                value={zone}
                onChange={(e) => setZone(e.target.value)}
                placeholder="Ej. Valle Norte"
                className="mt-1.5 w-full min-h-[44px] rounded-xl border border-[#C9D1C5] bg-white px-3.5 text-sm text-[#17211B] focus:outline-none focus:border-[#1F5B3F] focus:ring-2 focus:ring-[#1F5B3F]/15"
              />
            </label>
          </div>

          <label className="block">
            <span className="text-xs font-medium text-[#526157]">Correo electrónico (opcional)</span>
            <input
              type="email"
              maxLength={LIMITS.emailMax}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="cliente@finca.es"
              className="mt-1.5 w-full min-h-[44px] rounded-xl border border-[#C9D1C5] bg-white px-3.5 text-sm text-[#17211B] focus:outline-none focus:border-[#1F5B3F] focus:ring-2 focus:ring-[#1F5B3F]/15"
            />
          </label>

          <label className="block">
            <span className="text-xs font-medium text-[#526157]">Notas técnicas de la parcela</span>
            <textarea
              rows={3}
              maxLength={LIMITS.notesMax}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Tipo de riego, acceso a la finca, historial de plagas..."
              className="mt-1.5 w-full rounded-xl border border-[#C9D1C5] bg-white px-3.5 py-2.5 text-sm text-[#17211B] focus:outline-none focus:border-[#1F5B3F] focus:ring-2 focus:ring-[#1F5B3F]/15 resize-none"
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
              {saving ? 'Guardando...' : editingFarmer ? 'Guardar cambios' : 'Registrar agricultor'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
