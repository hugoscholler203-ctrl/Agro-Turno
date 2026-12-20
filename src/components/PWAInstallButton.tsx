import { Download, Smartphone, X } from 'lucide-react';
import { useState } from 'react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'default' | 'card';
}

export function PWAInstallButton({ variant = 'default' }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    if (variant === 'card') {
      return (
        <p className="text-sm text-[#526157]">
          La aplicación ya está instalada en modo independiente en este dispositivo.
        </p>
      );
    }
    return null;
  }

  const handleAction = async () => {
    if (isInstallable) {
      await install();
      return;
    }
    setShowIOSGuide(true);
  };

  if (variant === 'default' && !isInstallable && !isIOS) {
    return null;
  }

  return (
    <>
      <button
        type="button"
        onClick={handleAction}
        className={
          variant === 'card'
            ? 'inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl bg-[#1F5B3F] text-white text-sm font-medium hover:bg-[#174630] transition-colors whitespace-nowrap shrink-0 cursor-pointer'
            : 'inline-flex items-center gap-2 min-h-[40px] px-4 py-2 rounded-xl border border-[#C9D1C5] bg-white text-[#17211B] text-sm font-medium hover:bg-[#EFF2ED] transition-colors whitespace-nowrap shrink-0 cursor-pointer'
        }
      >
        {isInstallable ? <Download className="w-4 h-4" /> : <Smartphone className="w-4 h-4" />}
        <span>{isInstallable ? 'Instalar app' : 'Cómo instalar en el móvil'}</span>
      </button>

      {showIOSGuide && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/45 backdrop-blur-xs p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Instrucciones para instalar AgroTurno"
        >
          <div className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-2xl p-6 border border-[#DFE4DC]">
            <div className="w-10 h-1 bg-[#C9D1C5] rounded-full mx-auto mb-4 sm:hidden" />
            <div className="flex items-start justify-between gap-4">
              <h3 className="font-display text-lg font-bold text-[#17211B]">
                Instalar AgroTurno en tu dispositivo
              </h3>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="min-h-[40px] min-w-[40px] -mr-2 -mt-2 flex items-center justify-center rounded-lg text-[#526157] hover:bg-[#EFF2ED] cursor-pointer"
                aria-label="Cerrar"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="mt-4 space-y-3 text-sm text-[#526157] leading-relaxed">
              {isIOS ? (
                <>
                  <p>
                    1. Pulsa el botón <strong className="text-[#17211B]">Compartir</strong> en la barra de Safari.
                  </p>
                  <p>
                    2. Selecciona <strong className="text-[#17211B]">Añadir a pantalla de inicio</strong> y confirma.
                  </p>
                </>
              ) : (
                <>
                  <p>
                    <strong className="text-[#17211B]">Android (Chrome):</strong> abre el menú del navegador (tres puntos) y toca <strong className="text-[#17211B]">Instalar aplicación</strong> o <strong className="text-[#17211B]">Añadir a pantalla de inicio</strong>.
                  </p>
                  <p>
                    <strong className="text-[#17211B]">Escritorio (Chrome / Edge):</strong> usa el icono de instalación situado a la derecha de la barra de direcciones.
                  </p>
                </>
              )}
            </div>
            <button
              type="button"
              onClick={() => setShowIOSGuide(false)}
              className="mt-6 w-full min-h-[44px] rounded-xl bg-[#1F5B3F] text-white text-sm font-medium hover:bg-[#174630] transition-colors cursor-pointer"
            >
              Entendido
            </button>
          </div>
        </div>
      )}
    </>
  );
}
