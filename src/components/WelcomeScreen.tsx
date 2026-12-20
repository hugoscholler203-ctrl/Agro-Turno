import { useState } from 'react';
import { CalendarCheck2, ArrowRight, RefreshCw, Users } from 'lucide-react';
import { PWAInstallButton } from './PWAInstallButton';

interface WelcomeScreenProps {
  onSignIn: () => Promise<void>;
  authError: string | null;
}

const HERO_IMAGE = '/src/assets/images/hero_agronomist_field_1797739244224.jpg';

export function WelcomeScreen({ onSignIn, authError }: WelcomeScreenProps) {
  const [signingIn, setSigningIn] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);

  const handleLogin = async () => {
    setSigningIn(true);
    try {
      await onSignIn();
    } finally {
      setSigningIn(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F7F8F6] text-[#17211B] flex flex-col">
      <header className="w-full max-w-6xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-8 border-b border-[#DFE4DC]">
        <span className="font-display text-lg font-bold tracking-tight text-[#17211B] whitespace-nowrap shrink-0">
          AgroTurno
        </span>
        <div className="flex items-center gap-3 shrink-0">
          <PWAInstallButton />
        </div>
      </header>

      <main className="flex-1 w-full max-w-6xl mx-auto px-5 sm:px-8 py-10 lg:py-16 flex flex-col justify-center">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center">
            <h1
              className="font-display font-bold text-[#17211B] tracking-tight leading-[1.08]"
              style={{
                fontSize: 'clamp(2.25rem, 4.2vw, 3.5rem)',
                textWrap: 'balance',
              }}
            >
              Citas en campo sin huecos perdidos
            </h1>
            <p className="mt-5 text-base sm:text-lg text-[#526157] leading-relaxed max-w-[54ch]">
              Organiza tus visitas técnicas con agricultores, recibe solicitudes en lista de espera cuando el día está lleno y reasigna turnos liberados de forma automática.
            </p>

            <div className="mt-8 flex flex-col sm:flex-row sm:items-center gap-4">
              <button
                type="button"
                onClick={handleLogin}
                disabled={signingIn}
                className="inline-flex items-center justify-center gap-2.5 min-h-[48px] px-6 py-3 rounded-xl bg-[#1F5B3F] text-white text-sm font-semibold hover:bg-[#174630] active:scale-[0.99] transition-all disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>{signingIn ? 'Abriendo acceso...' : 'Iniciar sesión con Google'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <span className="text-xs text-[#6D7B71]">
                Instalable en móvil y escritorio · Datos privados en la nube
              </span>
            </div>

            {authError && (
              <p className="mt-4 text-sm text-[#991B1B] bg-[#FEEEEE] border border-[#F5CACA] rounded-xl px-4 py-3">
                {authError}
              </p>
            )}
          </div>

          <div className="lg:col-span-6">
            <div className="relative h-72 sm:h-96 lg:h-full lg:min-h-[440px] rounded-2xl overflow-hidden bg-[#1F5B3F] border border-[#DFE4DC]">
              {!imgFailed ? (
                <img
                  src={HERO_IMAGE}
                  alt="Ingeniera agrónoma revisando hileras de viñedo y cítricos con tableta de campo"
                  referrerPolicy="no-referrer"
                  onError={() => setImgFailed(true)}
                  className="w-full h-full object-cover object-center"
                />
              ) : (
                <div className="w-full h-full bg-gradient-to-br from-[#1F5B3F] via-[#266B4A] to-[#133827] flex items-center justify-center p-8 text-white">
                  <div className="text-center max-w-xs">
                    <CalendarCheck2 className="w-10 h-10 mx-auto mb-3 opacity-80" />
                    <p className="font-display text-lg font-semibold">Agenda agronómica conectada</p>
                  </div>
                </div>
              )}
              <div className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-black/70 via-black/30 to-transparent" />
              <div className="absolute inset-x-0 bottom-0 p-5 sm:p-6 text-white">
                <p className="text-sm font-medium leading-snug">
                  Diseñada para consultorías de sanidad vegetal, riego y nutrición de cultivos.
                </p>
              </div>
            </div>
          </div>
        </div>

        <section className="mt-12 pt-8 border-t border-[#DFE4DC] grid grid-cols-1 md:grid-cols-3 gap-8">
          <div>
            <CalendarCheck2 className="w-5 h-5 text-[#1F5B3F]" />
            <h2 className="mt-3 font-display text-base font-bold text-[#17211B]">
              Agenda por franjas reales
            </h2>
            <p className="mt-1.5 text-sm text-[#526157] leading-relaxed">
              Configura tu jornada, pausas y duración por visita. Los agricultores solo ven y reservan turnos disponibles.
            </p>
          </div>
          <div>
            <RefreshCw className="w-5 h-5 text-[#1F5B3F]" />
            <h2 className="mt-3 font-display text-base font-bold text-[#17211B]">
              Reasignación automática
            </h2>
            <p className="mt-1.5 text-sm text-[#526157] leading-relaxed">
              Al cancelar una cita, el siguiente agricultor compatible en lista de espera pasa automáticamente a confirmado.
            </p>
          </div>
          <div>
            <Users className="w-5 h-5 text-[#1F5B3F]" />
            <h2 className="mt-3 font-display text-base font-bold text-[#17211B]">
              Aviso directo por WhatsApp
            </h2>
            <p className="mt-1.5 text-sm text-[#526157] leading-relaxed">
              Conserva el historial de cada finca, cultivo y hectáreas con mensajes prellenados listos para enviar al cliente.
            </p>
          </div>
        </section>
      </main>
    </div>
  );
}
