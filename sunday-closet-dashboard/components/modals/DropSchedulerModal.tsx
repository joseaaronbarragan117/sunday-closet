'use client';

import React, { useState, useEffect } from 'react';
import {
  X,
  Calendar,
  Clock,
  CheckSquare,
  Square,
  Sparkles,
  Copy,
  Check,
  Power,
  Lock,
  ExternalLink,
} from 'lucide-react';
import { InventoryItem, ScheduleDropPayload } from '@/types/inventory';
import { getApiBase } from '@/lib/apiConfig';

const EARLY_ACCESS_PUBLIC_URL = 'https://sunday-closet-webm.vercel.app/anticipado';

interface DropSchedulerModalProps {
  isOpen: boolean;
  onClose: () => void;
  items: InventoryItem[];
  onScheduleDrop: (payload: ScheduleDropPayload) => Promise<void>;
  isSubmitting?: boolean;
}

export const DropSchedulerModal: React.FC<DropSchedulerModalProps> = ({
  isOpen,
  onClose,
  items,
  onScheduleDrop,
  isSubmitting = false,
}) => {
  // Items eligible for early access / drop (not visible in general web or already scheduled/selected)
  const candidateItems = items.filter(
    (item) =>
      item.status !== 'Vendido' &&
      (!item.visibleInWeb || item.status === 'Programado')
  );

  const [selectedSkus, setSelectedSkus] = useState<string[]>([]);
  const [dropName, setDropName] = useState('Drop Domingo Vintage');
  const [scheduledAt, setScheduledAt] = useState('');
  const [earlyAccessActive, setEarlyAccessActive] = useState(false);
  const [isWindowOpenNow, setIsWindowOpenNow] = useState(false);
  const [windowClosesAt, setWindowClosesAt] = useState('');
  const [isTogglingWindow, setIsTogglingWindow] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  useEffect(() => {
    if (!isOpen) return;

    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    tomorrow.setHours(20, 0, 0, 0);
    const pad = (n: number) => String(n).padStart(2, '0');
    const formatLocalInput = (d: Date) =>
      `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
        d.getHours()
      )}:${pad(d.getMinutes())}`;

    setScheduledAt(formatLocalInput(tomorrow));
    setSelectedSkus([]);
    setDropName('Drop Domingo Vintage');

    const loadCurrentConfig = async () => {
      try {
        const res = await fetch(`${getApiBase()}/api/early-access`, { cache: 'no-store' });
        if (res.ok) {
          const data = await res.json();
          if (data.success && data.config) {
            if (data.config.dropName) setDropName(data.config.dropName);
            if (data.config.scheduledAt) {
              const parsed = new Date(data.config.scheduledAt);
              if (!Number.isNaN(parsed.getTime())) {
                setScheduledAt(formatLocalInput(parsed));
              }
            }
            if (Array.isArray(data.config.skus) && data.config.skus.length > 0) {
              setSelectedSkus(data.config.skus);
            }
            setEarlyAccessActive(Boolean(data.config.earlyAccessActive));
            setIsWindowOpenNow(Boolean(data.isWindowActive));
            setWindowClosesAt(data.config.earlyAccessClosesAt || '');
          }
        }
      } catch {
        // fallback to defaults
      }
    };

    loadCurrentConfig();
  }, [isOpen]);

  if (!isOpen) return null;

  const toggleSelectAll = () => {
    if (selectedSkus.length === candidateItems.length) {
      setSelectedSkus([]);
    } else {
      setSelectedSkus(candidateItems.map((item) => item.sku));
    }
  };

  const toggleSelectSku = (sku: string) => {
    setSelectedSkus((prev) =>
      prev.includes(sku) ? prev.filter((s) => s !== sku) : [...prev, sku]
    );
  };

  const handleCopyEarlyAccessLink = async () => {
    try {
      await navigator.clipboard.writeText(EARLY_ACCESS_PUBLIC_URL);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2500);
    } catch {
      // ignore
    }
  };

  const getScheduledAtIso = () => {
    if (!scheduledAt) return '';
    const d = new Date(scheduledAt);
    return Number.isNaN(d.getTime()) ? scheduledAt : d.toISOString();
  };

  const handleToggleEarlyAccessWindow = async (action: 'activate_now' | 'close_now') => {
    try {
      setIsTogglingWindow(true);
      const res = await fetch(`${getApiBase()}/api/early-access`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action,
          dropName,
          scheduledAt: getScheduledAtIso(),
          skus: selectedSkus,
        }),
      });
      const data = await res.json();
      if (res.ok && data.success && data.config) {
        setEarlyAccessActive(Boolean(data.config.earlyAccessActive));
        setIsWindowOpenNow(Boolean(data.isWindowActive));
        setWindowClosesAt(data.config.earlyAccessClosesAt || '');
      } else {
        alert(data.error || 'No se pudo actualizar la ventana de acceso anticipado.');
      }
    } catch {
      alert('Error de conexión al actualizar la ventana de acceso anticipado.');
    } finally {
      setIsTogglingWindow(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedSkus.length === 0) {
      alert('Por favor selecciona al menos una prenda para programar.');
      return;
    }
    if (!dropName || !scheduledAt) {
      alert('Por favor indica un Nombre y la Fecha y Hora del Drop.');
      return;
    }

    const scheduledIso = getScheduledAtIso();

    // Save early access config first (preserving active 2h window if already open)
    try {
      await fetch(`${getApiBase()}/api/early-access`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          dropName,
          scheduledAt: scheduledIso,
          skus: selectedSkus,
          earlyAccessActive,
          ...(isWindowOpenNow && windowClosesAt
            ? {
                earlyAccessOpensAt: new Date(Date.now() - 1000).toISOString(),
                earlyAccessClosesAt: windowClosesAt,
              }
            : {}),
        }),
      });
    } catch {
      // continue to schedule drop
    }

    await onScheduleDrop({
      dropName,
      scheduledAt: scheduledIso,
      skus: selectedSkus,
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-in fade-in duration-200">
      <div className="bg-slate-900 border border-slate-800 rounded-3xl w-full max-w-2xl overflow-hidden shadow-2xl relative flex flex-col max-h-[92vh]">
        {/* Modal Header */}
        <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between bg-slate-950/40 shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-amber-500/10 text-amber-400 border border-amber-500/20">
              <Calendar className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-100">Acceso Anticipado y Drops</h2>
              <p className="text-xs text-slate-400">
                Configura el próximo drop, activa la ventana de 2 horas y comparte el enlace
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Content Form */}
        <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-5 overflow-y-auto flex-1">
          {/* Early Access Window Control + WhatsApp Link Box */}
          <div className="p-4 rounded-2xl bg-slate-950/80 border border-slate-800 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-0.5">
                <div className="flex items-center gap-2">
                  <span
                    className={`w-2.5 h-2.5 rounded-full ${
                      isWindowOpenNow ? 'bg-emerald-400 animate-pulse' : 'bg-slate-500'
                    }`}
                  />
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-200">
                    Ventana de Acceso Anticipado (2 horas)
                  </span>
                </div>
                <p className="text-[11px] text-slate-400">
                  {isWindowOpenNow && windowClosesAt
                    ? `Activa ahora — cierra a las ${new Date(windowClosesAt).toLocaleTimeString('es-MX', {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}`
                    : 'Cerrada — fuera de la ventana activa se muestra la cuenta regresiva.'}
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {isWindowOpenNow ? (
                  <button
                    type="button"
                    disabled={isTogglingWindow}
                    onClick={() => handleToggleEarlyAccessWindow('close_now')}
                    className="px-3.5 py-2 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 border border-rose-500/40 text-rose-300 text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer disabled:opacity-50"
                  >
                    <Lock className="w-3.5 h-3.5" />
                    <span>Cerrar ventana</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={isTogglingWindow}
                    onClick={() => handleToggleEarlyAccessWindow('activate_now')}
                    className="px-3.5 py-2 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/40 text-emerald-300 text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer disabled:opacity-50"
                  >
                    <Power className="w-3.5 h-3.5" />
                    <span>Activar 2 horas ahora</span>
                  </button>
                )}
              </div>
            </div>

            {/* Copy /anticipado Link for WhatsApp */}
            <div className="pt-2 border-t border-slate-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-[11px] text-slate-400 shrink-0">Enlace WhatsApp:</span>
                <a
                  href={EARLY_ACCESS_PUBLIC_URL}
                  target="_blank"
                  rel="noreferrer"
                  className="text-xs font-mono text-amber-300 hover:underline truncate flex items-center gap-1"
                >
                  <span className="truncate">/anticipado</span>
                  <ExternalLink className="w-3 h-3 shrink-0" />
                </a>
              </div>

              <button
                type="button"
                onClick={handleCopyEarlyAccessLink}
                className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-700 text-xs font-semibold flex items-center justify-center gap-1.5 shrink-0 transition-all cursor-pointer"
              >
                {copiedLink ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                    <span className="text-emerald-300">¡Enlace copiado!</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5 text-amber-400" />
                    <span>Copiar enlace /anticipado</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Drop Details Inputs */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                Nombre del Drop *
              </label>
              <input
                type="text"
                required
                placeholder="Ej. Drop Vintage Vol. 12"
                value={dropName}
                onChange={(e) => setDropName(e.target.value)}
                className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-sm text-slate-100 focus:border-amber-500/50 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1 flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 text-amber-400" /> Fecha y Hora del Drop General *
              </label>
              <input
                type="datetime-local"
                required
                value={scheduledAt}
                onChange={(e) => setScheduledAt(e.target.value)}
                className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-sm text-amber-300 focus:border-amber-500/50 focus:outline-none"
              />
            </div>
          </div>

          {/* Item Selection List */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-300">
                Prendas para el Drop / Acceso Anticipado ({candidateItems.length})
              </span>
              {candidateItems.length > 0 && (
                <button
                  type="button"
                  onClick={toggleSelectAll}
                  className="text-xs text-amber-400 hover:underline flex items-center gap-1"
                >
                  {selectedSkus.length === candidateItems.length ? (
                    <>
                      <CheckSquare className="w-3.5 h-3.5" /> Deseleccionar todo
                    </>
                  ) : (
                    <>
                      <Square className="w-3.5 h-3.5" /> Seleccionar todo
                    </>
                  )}
                </button>
              )}
            </div>

            <div className="border border-slate-800 rounded-2xl bg-slate-950/60 divide-y divide-slate-800/80 max-h-52 overflow-y-auto">
              {candidateItems.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-500">
                  Todas las prendas están visibles en la tienda general. Oculta o agrega nuevas prendas para programarlas.
                </div>
              ) : (
                candidateItems.map((item) => {
                  const isSelected = selectedSkus.includes(item.sku);
                  return (
                    <div
                      key={`${item.sku}-${item.type}`}
                      onClick={() => toggleSelectSku(item.sku)}
                      className={`p-3 flex items-center justify-between cursor-pointer transition-colors ${
                        isSelected ? 'bg-amber-500/10' : 'hover:bg-slate-800/40'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => {}}
                          className="w-4 h-4 rounded border-slate-700 text-amber-500 focus:ring-amber-500 bg-slate-900"
                        />
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-xs font-bold text-rose-400">
                              {item.sku}
                            </span>
                            <span className="text-xs font-semibold text-slate-200">
                              {item.type}
                            </span>
                          </div>
                          <span className="text-[11px] text-slate-400">
                            {item.brand} · Talla {item.size} · {item.color}
                          </span>
                        </div>
                      </div>
                      <span className="font-mono text-xs font-bold text-emerald-400">
                        ${item.pricePublished || item.priceWeb || 0}
                      </span>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Submit Footer */}
          <div className="pt-2 flex items-center justify-end gap-3 border-t border-slate-800">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold transition-colors"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isSubmitting || candidateItems.length === 0}
              className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-rose-500 hover:from-amber-600 hover:to-rose-600 disabled:opacity-40 text-white text-xs font-bold flex items-center gap-2 shadow-lg shadow-amber-500/20 transition-all"
            >
              <Sparkles className="w-4 h-4" />
              <span>
                {isSubmitting ? 'Guardando...' : `Guardar Drop (${selectedSkus.length} piezas)`}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
