import { useEffect, useState, type FormEvent } from 'react';
import { LogOut } from 'lucide-react';
import type { AgronomistSettings, SlotDurationOption } from '../types';
import { LIMITS, SLOT_DURATION_OPTIONS } from '../lib/validation';
import { PWAInstallButton } from './PWAInstallButton';

interface SettingsViewProps {
  settings: AgronomistSettings;
  userEmail: string | null;
  userPhoto: string | null;
  onSave: (data: Omit<AgronomistSettings, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  onLoadSampleData: () => Promise<void>;
  onSignOut: () => Promise<void>;
  hasAnyData: boolean;
}

const WEEKDAYS = [
  { id: 1, label: 'Lun' },
  { id: 2, label: 'Mar' },
  { id: 3, label: 'Mié' },
  { id: 4, label: 'Jue' },
  { id: 5, label: 'Vie' },
  { id: 6, label: 'Sáb' },
  { id: 0, label: 'Dom' },
];

const FALLBACK_AVATAR = '/src/assets/images/agronomist_avatar_1797739245562.jpg';

export function SettingsView({
  settings,
  userEmail,
  userPhoto,
  onSave,
  onLoadSampleData,
  onSignOut,
  hasAnyData,
}: SettingsViewProps) {
  const [agronomistName, setAgronomistName] = useState(settings.agronomistName);
  const [specialty, setSpecialty] = useState(settings.specialty);
  const [coverageZone, setCoverageZone] = useState(settings.coverageZone);
  const [workDays, setWorkDays] = useState<number[]>(settings.workDays);
  const [workStart, setWorkStart] = useState(settings.workStart);
  const [workEnd, setWorkEnd] = useState(settings.workEnd);
  const [lunchBreakEnabled, setLunchBreakEnabled] = useState(settings.lunchBreakEnabled);
  const [lunchStart, setLunchStart] = useState(settings.lunchStart);
  const [lunchEnd, setLunchEnd] = useState(settings.lunchEnd);
  const [slotDurationMinutes, setSlotDurationMinutes] = useState<SlotDurationOption>(
    settings.slotDurationMinutes,
  );
  const [autoPromoteEnabled, setAutoPromoteEnabled] = useState(settings.autoPromoteEnabled);
  const [prioritizeEmergencies, setPrioritizeEmergencies] = useState(settings.prioritizeEmergencies);
  const [maxWaitDays, setMaxWaitDays] = useState(settings.maxWaitDays);
  const [whatsappTemplate, setWhatsappTemplate] = useState(settings.whatsappTemplate);

  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loadingSample, setLoadingSample] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);

  useEffect(() => {
    setAgronomistName(settings.agronomistName);
    setSpecialty(settings.specialty);
    setCoverageZone(settings.coverageZone);
    setWorkDays(settings.workDays);
    setWorkStart(settings.workStart);
    setWorkEnd(settings.workEnd);
    setLunchBreakEnabled(settings.lunchBreakEnabled);
    setLunchStart(settings.lunchStart);
    setLunchEnd(settings.lunchEnd);
    setSlotDurationMinutes(settings.slotDurationMinutes);
    setAutoPromoteEnabled(settings.autoPromoteEnabled);
    setPrioritizeEmergencies(settings.prioritizeEmergencies);
    setMaxWaitDays(settings.maxWaitDays);
    setWhatsappTemplate(settings.whatsappTemplate);
  }, [settings]);

  const toggleDay = (day: number) => {
    setWorkDays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day],
    );
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (workEnd <= workStart) {
      setError('La hora de cierre debe ser posterior a la hora de inicio.');
      return;
    }
    setSaving(true);
    setError(null);
    setSavedNotice(false);
    try {
      await onSave({
        agronomistName,
        specialty,
        coverageZone,
        workDays,
        workStart,
        workEnd,
        lunchBreakEnabled,
        lunchStart,
        lunchEnd,
        slotDurationMinutes,
        autoPromoteEnabled,
        prioritizeEmergencies,
        maxWaitDays,
        whatsappTemplate,
      });
      setSavedNotice(true);
    } catch {
      setError('No se pudieron guardar los ajustes.');
    } finally {
      setSaving(false);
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

  const previewAvatar = !avatarFailed ? userPhoto || FALLBACK_AVATAR : null;

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#17211B]">
          Ajustes y automatización
        </h1>
        <p className="mt-1 text-sm text-[#526157]">
          Define tus horarios de visita, reglas de lista de espera y la instalación móvil.
        </p>
      </div>

      {/* Instalación móvil PWA */}
      <section className="bg-white border border-[#DFE4DC] rounded-2xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-base font-bold text-[#17211B]">
            Instalar AgroTurno en el móvil o escritorio
          </h2>
          <p className="mt-1 text-sm text-[#526157]">
            Úsala en pantalla completa como una aplicación nativa con soporte de caché en zonas rurales.
          </p>
        </div>
        <PWAInstallButton variant="card" />
      </section>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Perfil del agrónomo */}
        <section className="bg-white border border-[#DFE4DC] rounded-2xl p-5 sm:p-6 space-y-5">
          <div className="flex items-center gap-4 pb-4 border-b border-[#DFE4DC]">
            {previewAvatar ? (
              <img
                src={previewAvatar}
                alt={agronomistName}
                referrerPolicy="no-referrer"
                onError={() => setAvatarFailed(true)}
                className="w-14 h-14 rounded-full object-cover border border-[#DFE4DC] shrink-0"
              />
            ) : (
              <div className="w-14 h-14 rounded-full bg-[#E8F0EB] text-[#1F5B3F] flex items-center justify-center font-display font-bold text-lg shrink-0">
                {agronomistName.slice(0, 1).toUpperCase()}
              </div>
            )}
            <div className="min-w-0">
              <h2 className="font-display text-base font-bold text-[#17211B] truncate">
                Perfil profesional
              </h2>
              <p className="text-xs text-[#6D7B71] truncate">{userEmail || 'Cuenta autenticada'}</p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block">
              <span className="text-xs font-medium text-[#526157]">Nombre visible</span>
              <input
                type="text"
                required
                maxLength={LIMITS.nameMax}
                value={agronomistName}
                onChange={(e) => setAgronomistName(e.target.value)}
                className="mt-1.5 w-full min-h-[44px] rounded-xl border border-[#C9D1C5] bg-white px-3.5 text-sm focus:outline-none focus:border-[#1F5B3F]"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-[#526157]">Zona de cobertura</span>
              <input
                type="text"
                maxLength={LIMITS.zoneMax}
                value={coverageZone}
                onChange={(e) => setCoverageZone(e.target.value)}
                className="mt-1.5 w-full min-h-[44px] rounded-xl border border-[#C9D1C5] bg-white px-3.5 text-sm focus:outline-none focus:border-[#1F5B3F]"
              />
            </label>
          </div>
          <label className="block">
            <span className="text-xs font-medium text-[#526157]">Especialidad agronómica</span>
            <input
              type="text"
              maxLength={LIMITS.specialtyMax}
              value={specialty}
              onChange={(e) => setSpecialty(e.target.value)}
              className="mt-1.5 w-full min-h-[44px] rounded-xl border border-[#C9D1C5] bg-white px-3.5 text-sm focus:outline-none focus:border-[#1F5B3F]"
            />
          </label>
        </section>

        {/* Jornada y duración */}
        <section className="bg-white border border-[#DFE4DC] rounded-2xl p-5 sm:p-6 space-y-5">
          <h2 className="font-display text-base font-bold text-[#17211B]">
            Horario de atención y duración de visitas
          </h2>

          <div>
            <span className="block text-xs font-medium text-[#526157] mb-2">Días laborables</span>
            <div className="flex flex-wrap gap-2">
              {WEEKDAYS.map((day) => {
                const active = workDays.includes(day.id);
                return (
                  <button
                    key={day.id}
                    type="button"
                    onClick={() => toggleDay(day.id)}
                    className={`min-h-[40px] min-w-[52px] px-3 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#1F5B3F] border-[#1F5B3F] text-white'
                        : 'bg-white border-[#DFE4DC] text-[#526157] hover:bg-[#EFF2ED]'
                    }`}
                  >
                    {day.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <label className="block">
              <span className="text-xs font-medium text-[#526157]">Hora inicio</span>
              <input
                type="time"
                value={workStart}
                onChange={(e) => setWorkStart(e.target.value)}
                className="mt-1.5 w-full min-h-[44px] rounded-xl border border-[#C9D1C5] bg-white px-3 font-mono text-sm tabular-nums focus:outline-none focus:border-[#1F5B3F]"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-[#526157]">Hora cierre</span>
              <input
                type="time"
                value={workEnd}
                onChange={(e) => setWorkEnd(e.target.value)}
                className="mt-1.5 w-full min-h-[44px] rounded-xl border border-[#C9D1C5] bg-white px-3 font-mono text-sm tabular-nums focus:outline-none focus:border-[#1F5B3F]"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-[#526157]">Duración por cita</span>
              <select
                value={slotDurationMinutes}
                onChange={(e) => setSlotDurationMinutes(Number(e.target.value) as SlotDurationOption)}
                className="mt-1.5 w-full min-h-[44px] rounded-xl border border-[#C9D1C5] bg-white px-3 text-sm font-mono tabular-nums focus:outline-none focus:border-[#1F5B3F]"
              >
                {SLOT_DURATION_OPTIONS.map((min) => (
                  <option key={min} value={min}>
                    {min} minutos
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="pt-2 border-t border-[#DFE4DC] space-y-3">
            <label className="flex items-center justify-between gap-4 cursor-pointer">
              <div>
                <p className="text-sm font-medium text-[#17211B]">Pausa de mediodía</p>
                <p className="text-xs text-[#6D7B71]">Oculta estos horarios de la disponibilidad diaria.</p>
              </div>
              <input
                type="checkbox"
                checked={lunchBreakEnabled}
                onChange={(e) => setLunchBreakEnabled(e.target.checked)}
                className="w-5 h-5 accent-[#1F5B3F]"
              />
            </label>

            {lunchBreakEnabled && (
              <div className="grid grid-cols-2 gap-4 max-w-sm">
                <label className="block">
                  <span className="text-xs font-medium text-[#526157]">Desde</span>
                  <input
                    type="time"
                    value={lunchStart}
                    onChange={(e) => setLunchStart(e.target.value)}
                    className="mt-1 w-full min-h-[42px] rounded-xl border border-[#C9D1C5] bg-white px-3 font-mono text-sm tabular-nums"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-medium text-[#526157]">Hasta</span>
                  <input
                    type="time"
                    value={lunchEnd}
                    onChange={(e) => setLunchEnd(e.target.value)}
                    className="mt-1 w-full min-h-[42px] rounded-xl border border-[#C9D1C5] bg-white px-3 font-mono text-sm tabular-nums"
                  />
                </label>
              </div>
            )}
          </div>
        </section>

        {/* Motor de espera automática */}
        <section className="bg-white border border-[#DFE4DC] rounded-2xl p-5 sm:p-6 space-y-5">
          <h2 className="font-display text-base font-bold text-[#17211B]">
            Reglas de lista de espera automática
          </h2>

          <label className="flex items-start justify-between gap-4 cursor-pointer">
            <div>
              <p className="text-sm font-medium text-[#17211B]">Reasignación automática al cancelar</p>
              <p className="text-xs text-[#6D7B71] mt-0.5">
                Cuando liberas una cita, el siguiente agricultor compatible se confirma automáticamente en ese turno.
              </p>
            </div>
            <input
              type="checkbox"
              checked={autoPromoteEnabled}
              onChange={(e) => setAutoPromoteEnabled(e.target.checked)}
              className="w-5 h-5 mt-0.5 accent-[#1F5B3F] shrink-0"
            />
          </label>

          <label className="flex items-start justify-between gap-4 cursor-pointer pt-3 border-t border-[#DFE4DC]">
            <div>
              <p className="text-sm font-medium text-[#17211B]">Priorizar emergencias fitosanitarias</p>
              <p className="text-xs text-[#6D7B71] mt-0.5">
                Las solicitudes marcadas como Alta pasan por delante de las normales y flexibles.
              </p>
            </div>
            <input
              type="checkbox"
              checked={prioritizeEmergencies}
              onChange={(e) => setPrioritizeEmergencies(e.target.checked)}
              className="w-5 h-5 mt-0.5 accent-[#1F5B3F] shrink-0"
            />
          </label>

          <div className="pt-3 border-t border-[#DFE4DC]">
            <label className="block max-w-xs">
              <span className="text-xs font-medium text-[#526157]">
                Ventana máxima por defecto en espera (días)
              </span>
              <input
                type="number"
                min={LIMITS.maxWaitDaysMin}
                max={LIMITS.maxWaitDaysMax}
                value={maxWaitDays}
                onChange={(e) => setMaxWaitDays(Number(e.target.value) || 7)}
                className="mt-1.5 w-full min-h-[44px] rounded-xl border border-[#C9D1C5] bg-white px-3.5 font-mono text-sm tabular-nums"
              />
            </label>
          </div>

          <div className="pt-3 border-t border-[#DFE4DC]">
            <label className="block">
              <span className="text-xs font-medium text-[#526157]">
                Plantilla de aviso por WhatsApp
              </span>
              <textarea
                rows={3}
                maxLength={LIMITS.whatsappTemplateMax}
                value={whatsappTemplate}
                onChange={(e) => setWhatsappTemplate(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-[#C9D1C5] bg-white px-3.5 py-2.5 text-sm leading-relaxed focus:outline-none focus:border-[#1F5B3F] resize-none"
              />
              <span className="mt-1.5 block text-xs text-[#6D7B71]">
                Variables disponibles: {'{nombre}'}, {'{fecha}'}, {'{hora}'}, {'{finca}'}, {'{servicio}'}
              </span>
            </label>
          </div>
        </section>

        {error && (
          <p className="text-sm text-[#991B1B] bg-[#FEEEEE] rounded-xl px-4 py-3">{error}</p>
        )}
        {savedNotice && (
          <p className="text-sm text-[#1F5B3F] bg-[#E8F0EB] rounded-xl px-4 py-3">
            Ajustes guardados correctamente.
          </p>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="submit"
            disabled={saving}
            className="min-h-[46px] px-6 rounded-xl bg-[#1F5B3F] text-white text-sm font-semibold hover:bg-[#174630] transition-colors cursor-pointer disabled:opacity-60"
          >
            {saving ? 'Guardando...' : 'Guardar ajustes'}
          </button>

          {!hasAnyData && (
            <button
              type="button"
              onClick={handleSample}
              disabled={loadingSample}
              className="min-h-[44px] px-4 rounded-xl border border-[#C9D1C5] bg-white text-sm font-medium text-[#17211B] hover:bg-[#EFF2ED] transition-colors cursor-pointer disabled:opacity-60"
            >
              {loadingSample ? 'Cargando...' : 'Cargar datos de ejemplo'}
            </button>
          )}
        </div>
      </form>

      {/* Cerrar sesión */}
      <section className="pt-6 border-t border-[#DFE4DC] flex items-center justify-between gap-4">
        <p className="text-xs text-[#6D7B71]">
          Tus datos y contactos de fincas están protegidos y solo son accesibles desde tu cuenta.
        </p>
        <button
          type="button"
          onClick={onSignOut}
          className="inline-flex items-center gap-2 min-h-[42px] px-4 rounded-xl border border-[#DFE4DC] bg-white text-sm font-medium text-[#991B1B] hover:bg-[#FEEEEE] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
          <span>Cerrar sesión</span>
        </button>
      </section>
    </div>
  );
}
