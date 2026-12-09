"use client";

import React, { useState, useRef, useEffect } from "react";
import { InventoryItem } from "@/types/inventory";
import { DriveImage } from "@/components/common/DriveImage";
import { getApiBase } from "@/lib/apiConfig";
import { CameraScannerModal } from "@/components/barcode/CameraScannerModal";
import {
  Store,
  X,
  Search,
  Barcode,
  ShoppingBag,
  Trash2,
  CheckCircle2,
  AlertCircle,
  ChevronDown,
  ChevronUp,
} from "lucide-react";

interface PosModalProps {
  isOpen: boolean;
  onClose: () => void;
  items: InventoryItem[];
  onSaleCompleted: (soldSkus: string[]) => void;
}

interface CartEntry {
  entryId: string;
  item: InventoryItem;
  priceType: "published" | "custom";
  price: number;
}

function getRealItemPrice(item: InventoryItem): number {
  return Number(item.pricePublished) || Number(item.priceWeb) || Number(item.priceSunday) || 0;
}

export const PosModal: React.FC<PosModalProps> = ({
  isOpen,
  onClose,
  items,
  onSaleCompleted,
}) => {
  const [searchTerm, setSearchTerm] = useState("");
  const [cart, setCart] = useState<CartEntry[]>([]);
  const [isCartExpanded, setIsCartExpanded] = useState(true);
  const [channel, setChannel] = useState<"Instagram" | "Físico / Showroom" | "WhatsApp" | "Bazar / Pop-up">("Instagram");
  const [paymentMethod, setPaymentMethod] = useState<"Efectivo" | "Transferencia SPEI" | "Tarjeta / Terminal" | "Mercado Pago">("Transferencia SPEI");
  const [customerNotes, setCustomerNotes] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [feedbackMsg, setFeedbackMsg] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [isCameraOpen, setIsCameraOpen] = useState(false);

  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      setTimeout(() => {
        searchInputRef.current?.focus();
      }, 100);
      setFeedbackMsg(null);
      setIsCartExpanded(true);
    } else {
      setCart([]);
      setSearchTerm("");
      setCustomerNotes("");
      setFeedbackMsg(null);
      setIsCameraOpen(false);
    }
  }, [isOpen]);

  // Filter only Disponible or Reservado/Apartado items
  const availableItems = items.filter(
    (item) => item.status === "Disponible" || item.status === "Reservado" || (item.status as string) === "Apartado"
  );

  // Search match
  const searchResults = searchTerm.trim() === ""
    ? []
    : availableItems.filter((i) => {
        const query = searchTerm.toLowerCase().trim();
        return (
          i.sku.toLowerCase().includes(query) ||
          i.type.toLowerCase().includes(query) ||
          i.brand.toLowerCase().includes(query) ||
          i.color.toLowerCase().includes(query)
        );
      }).slice(0, 8);

  const handleAddToCart = (item: InventoryItem) => {
    const initialPrice = getRealItemPrice(item);
    const entryId = `${item.sku}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setCart((prev) => [
      ...prev,
      {
        entryId,
        item,
        priceType: "published",
        price: initialPrice,
      },
    ]);
    setIsCartExpanded(true);
    setSearchTerm("");
    searchInputRef.current?.focus();
  };

  const playScanBeep = () => {
    try {
      const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(880, ctx.currentTime);
      gain.gain.setValueAtTime(0.15, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.12);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.12);
    } catch {
      // ignore
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault();
      const query = searchTerm.trim().toLowerCase();
      if (!query) return;

      const exactMatch = availableItems.find(
        (i) => i.sku.toLowerCase() === query
      );

      if (exactMatch) {
        handleAddToCart(exactMatch);
        playScanBeep();
        setFeedbackMsg({
          type: "success",
          text: `🏷️ ¡Prenda escaneada: ${exactMatch.sku} (${exactMatch.type}) añadida al carrito!`,
        });
      } else if (searchResults.length === 1) {
        handleAddToCart(searchResults[0]);
        playScanBeep();
        setFeedbackMsg({
          type: "success",
          text: `🏷️ ¡Prenda escaneada: ${searchResults[0].sku} (${searchResults[0].type}) añadida al carrito!`,
        });
      } else if (searchResults.length === 0) {
        setFeedbackMsg({
          type: "error",
          text: `No se encontró la prenda con código "${searchTerm}". Verifica que esté Disponible.`,
        });
      }
    }
  };

  const handleRemoveFromCart = (entryId: string) => {
    setCart((prev) => prev.filter((c) => c.entryId !== entryId));
  };

  const handlePriceChange = (entryId: string, newPrice: number) => {
    setCart((prev) =>
      prev.map((c) => (c.entryId === entryId ? { ...c, price: newPrice, priceType: "custom" } : c))
    );
  };

  const total = cart.reduce((acc, curr) => acc + (Number(curr.price) || 0), 0);

  const handleSubmitSale = async () => {
    if (cart.length === 0) return;

    setIsSubmitting(true);
    setFeedbackMsg(null);

    try {
      const payload = {
        channel,
        paymentMethod,
        customerNotes: customerNotes.trim() || undefined,
        items: cart.map((c) => ({
          sku: c.item.sku,
          finalPrice: Number(c.price),
        })),
      };

      const res = await fetch(`${getApiBase()}/api/sales`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();

      if (res.ok && data.success) {
        setFeedbackMsg({
          type: "success",
          text: `¡Venta registrada con éxito! ${cart.length} prenda(s) marcada(s) como Vendida(s) en Google Sheets.`,
        });
        const sold = cart.map((c) => c.item.sku);
        setCart([]);
        setCustomerNotes("");
        onSaleCompleted(sold);
      } else {
        setFeedbackMsg({
          type: "error",
          text: data.error || `Ocurrió un error al registrar la venta (HTTP ${res.status}).`,
        });
      }
    } catch {
      setFeedbackMsg({
        type: "error",
        text: "Error de conexión al intentar guardar la venta.",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-950/80 backdrop-blur-md animate-in fade-in duration-200">
      <div className="bg-slate-900 border border-slate-800 rounded-3xl w-full max-w-5xl max-h-[94vh] flex flex-col overflow-hidden shadow-2xl relative">
        {/* Header */}
        <div className="px-4 sm:px-6 py-4 border-b border-slate-800 flex items-center justify-between bg-slate-950/60 shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2 sm:p-2.5 rounded-2xl bg-gradient-to-tr from-rose-500/20 to-amber-500/20 border border-rose-500/30 text-rose-400">
              <Store className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg sm:text-xl font-serif font-bold text-slate-100">Punto de Venta Manual</h2>
              <p className="text-xs text-slate-400">Escanea con cámara, pistola o busca por SKU para vender</p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 rounded-xl bg-slate-800/80 hover:bg-slate-800 text-slate-400 hover:text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Feedback Alert */}
        {feedbackMsg && (
          <div
            className={`mx-4 sm:mx-6 mt-3 px-4 py-2.5 rounded-2xl border flex items-center gap-3 text-xs sm:text-sm font-medium shrink-0 animate-in slide-in-from-top-2 ${
              feedbackMsg.type === "success"
                ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-300"
                : "bg-rose-500/10 border-rose-500/30 text-rose-300"
            }`}
          >
            {feedbackMsg.type === "success" ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
            )}
            <span>{feedbackMsg.text}</span>
          </div>
        )}

        {/* Main Content: Scrollable stack on mobile, 2-col split on desktop */}
        <div className="flex-1 flex flex-col lg:grid lg:grid-cols-12 overflow-y-auto lg:overflow-hidden">
          {/* Left Column: Finder & Available Items (7 cols) */}
          <div className="lg:col-span-7 flex flex-col border-b lg:border-b-0 lg:border-r border-slate-800 p-4 sm:p-6 max-h-[38vh] lg:max-h-none lg:overflow-hidden shrink-0">
            {/* Search / Barcode Input with Camera & Gun Buttons */}
            <div className="flex items-center gap-2 mb-2 shrink-0">
              <div className="relative flex-1 min-w-0">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                  <Search className="w-4 h-4 text-rose-400" />
                </div>
                <input
                  ref={searchInputRef}
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder="Busca SKU, prenda, marca..."
                  className="w-full pl-9 pr-8 py-2.5 sm:py-3 rounded-2xl bg-slate-950 border border-slate-700/80 focus:border-rose-500 focus:ring-2 focus:ring-rose-500/30 text-xs sm:text-sm placeholder:text-slate-500 text-white transition-all shadow-inner"
                />
                {searchTerm && (
                  <button
                    onClick={() => {
                      setSearchTerm("");
                      searchInputRef.current?.focus();
                    }}
                    className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-white"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={() => setIsCameraOpen(true)}
                title="Escanear código de barras con la cámara del celular"
                className="px-3 py-2.5 sm:py-3 rounded-2xl bg-rose-500/20 hover:bg-rose-500/30 active:scale-95 border border-rose-500/40 text-rose-300 flex items-center gap-1.5 text-xs font-semibold shrink-0 transition-all cursor-pointer shadow-xs"
              >
                <span className="text-sm sm:text-base">📷</span>
                <span className="inline font-bold">Cámara</span>
              </button>

              <button
                type="button"
                onClick={() => searchInputRef.current?.focus()}
                title="Activar lectura con pistola de código de barras USB/Bluetooth"
                className="hidden sm:flex px-3 py-3 rounded-2xl bg-purple-500/15 hover:bg-purple-500/25 active:scale-95 border border-purple-500/30 text-purple-300 items-center gap-1.5 text-xs font-semibold shrink-0 transition-all cursor-pointer shadow-xs"
              >
                <Barcode className="w-4 h-4 text-purple-400" />
                <span>Pistola</span>
              </button>
            </div>

            <div className="flex items-center justify-between text-[11px] text-slate-400 mb-2 px-1 shrink-0">
              <span className="text-rose-300/90 flex items-center gap-1 font-medium truncate">
                Usa la cámara o escribe el SKU para añadir al carrito.
              </span>
              <span className="font-mono text-slate-500 shrink-0 ml-2">{availableItems.length} disp.</span>
            </div>

            {/* List of items */}
            <div className="flex-1 overflow-y-auto space-y-2 pr-1 custom-scrollbar">
              {(searchTerm.trim() ? searchResults : availableItems.slice(0, 15)).map((item) => {
                const realPrice = getRealItemPrice(item);
                return (
                  <div
                    key={item.sku}
                    className="flex items-center justify-between p-2.5 sm:p-3 rounded-2xl bg-slate-950/40 border border-slate-800/80 hover:border-slate-700 hover:bg-slate-800/40 transition-all group"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-11 h-13 rounded-xl bg-slate-800 border border-slate-700 overflow-hidden shrink-0 flex items-center justify-center">
                        <DriveImage
                          src={item.photoUrl}
                          alt={item.type}
                          loading="lazy"
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono text-xs font-bold text-rose-400">{item.sku}</span>
                          <span className="text-[10px] px-1.5 py-0.2 rounded bg-slate-800 text-slate-300 font-medium">
                            {item.size}
                          </span>
                        </div>
                        <h4 className="text-xs sm:text-sm font-semibold text-slate-100 truncate">{item.type}</h4>
                        <p className="text-[11px] text-slate-400 truncate">{item.brand || "Sin marca"} · {item.color}</p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 sm:gap-3 shrink-0 ml-2">
                      <div className="text-right">
                        <div className="text-xs sm:text-sm font-bold text-emerald-400">
                          ${realPrice.toLocaleString("es-MX")}
                        </div>
                        <div className="text-[9px] text-slate-500">Precio</div>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleAddToCart(item)}
                        className="px-2.5 py-2 rounded-xl bg-rose-500/15 text-rose-300 hover:bg-rose-500 hover:text-white border border-rose-500/30 transition-all font-semibold text-xs flex items-center gap-1 shadow-xs active:scale-95"
                      >
                        <span>+ Agregar</span>
                      </button>
                    </div>
                  </div>
                );
              })}

              {searchTerm.trim() && searchResults.length === 0 && (
                <div className="py-8 text-center text-slate-500">
                  <AlertCircle className="w-7 h-7 mx-auto mb-2 text-slate-600" />
                  <p className="text-xs sm:text-sm font-medium">No se encontró ninguna prenda con &ldquo;{searchTerm}&rdquo;</p>
                  <p className="text-[11px] text-slate-600 mt-1">Verifica el SKU o código escaneado.</p>
                </div>
              )}
            </div>
          </div>

          {/* Right Column: Active Cart & Checkout (5 cols) */}
          <div className="lg:col-span-5 flex flex-col bg-slate-950/30 p-4 sm:p-6 lg:overflow-hidden shrink-0">
            {/* Clickable Collapsible Cart Header */}
            <button
              type="button"
              onClick={() => setIsCartExpanded((prev) => !prev)}
              className="w-full flex items-center justify-between pb-3 border-b border-slate-800 mb-3 text-left group cursor-pointer shrink-0"
            >
              <div className="flex items-center gap-2">
                <ShoppingBag className="w-5 h-5 text-rose-400" />
                <h3 className="font-semibold text-sm text-slate-200 group-hover:text-white transition-colors">
                  Carrito de Venta
                </h3>
              </div>
              <div className="flex items-center gap-2">
                <span className="px-2.5 py-0.5 rounded-full text-xs font-mono font-semibold bg-rose-500/15 text-rose-300 border border-rose-500/30">
                  {cart.length} {cart.length === 1 ? "prenda" : "prendas"}
                </span>
                {isCartExpanded ? (
                  <ChevronUp className="w-4 h-4 text-slate-400" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-slate-400" />
                )}
              </div>
            </button>

            {/* Collapsible Cart Items List with Photo Thumbnails */}
            {isCartExpanded && (
              <div className="lg:flex-1 max-h-48 lg:max-h-none overflow-y-auto space-y-2 pr-1 mb-3 custom-scrollbar">
                {cart.length === 0 ? (
                  <div className="flex flex-col items-center justify-center text-center text-slate-500 py-5">
                    <div className="w-10 h-10 rounded-2xl bg-slate-800/40 border border-slate-800 flex items-center justify-center mb-2 text-slate-600">
                      <ShoppingBag className="w-5 h-5" />
                    </div>
                    <p className="text-xs font-medium text-slate-400">El carrito está vacío</p>
                    <p className="text-[11px] text-slate-600 max-w-xs mt-0.5">
                      Escanea una prenda o agrégala desde la búsqueda para iniciar la venta.
                    </p>
                  </div>
                ) : (
                  cart.map((entry) => (
                    <div
                      key={entry.entryId}
                      className="p-2.5 rounded-2xl bg-slate-900 border border-slate-800 flex items-center justify-between gap-2.5 shadow-xs"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-10 h-12 rounded-xl bg-slate-800 border border-slate-700 overflow-hidden shrink-0 flex items-center justify-center">
                          <DriveImage
                            src={entry.item.photoUrl}
                            alt={entry.item.type}
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="font-mono text-[11px] font-bold text-rose-400">{entry.item.sku}</span>
                            <span className="text-[10px] text-slate-400">Talla {entry.item.size}</span>
                          </div>
                          <p className="text-xs font-semibold text-slate-100 truncate">{entry.item.type}</p>
                          <p className="text-[10px] text-slate-400 truncate">{entry.item.brand || "Sin marca"}</p>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <div className="flex items-center rounded-xl bg-slate-950 border border-slate-700/80 px-2 py-1">
                          <span className="text-xs text-slate-400 mr-0.5">$</span>
                          <input
                            type="number"
                            value={entry.price}
                            onChange={(e) => handlePriceChange(entry.entryId, Number(e.target.value))}
                            className="w-14 bg-transparent text-xs sm:text-sm font-bold text-emerald-400 text-right focus:outline-none"
                          />
                        </div>
                        <button
                          type="button"
                          onClick={() => handleRemoveFromCart(entry.entryId)}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 transition-colors"
                          title="Eliminar de la orden"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}

            {/* Sale Settings & Finalize (Always Visible) */}
            <div className="pt-3 border-t border-slate-800 space-y-3 shrink-0">
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1 font-medium">Canal de Venta</label>
                  <select
                    value={channel}
                    onChange={(e: any) => setChannel(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-200 focus:outline-none focus:border-rose-500"
                  >
                    <option value="Instagram">Instagram (DM)</option>
                    <option value="Físico / Showroom">Físico / Showroom</option>
                    <option value="WhatsApp">WhatsApp</option>
                    <option value="Bazar / Pop-up">Bazar / Pop-up</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] text-slate-400 mb-1 font-medium">Método de Pago</label>
                  <select
                    value={paymentMethod}
                    onChange={(e: any) => setPaymentMethod(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-200 focus:outline-none focus:border-rose-500"
                  >
                    <option value="Transferencia SPEI">Transferencia SPEI</option>
                    <option value="Efectivo">Efectivo</option>
                    <option value="Tarjeta / Terminal">Tarjeta / Terminal</option>
                    <option value="Mercado Pago">Mercado Pago</option>
                  </select>
                </div>
              </div>

              <div>
                <input
                  type="text"
                  value={customerNotes}
                  onChange={(e) => setCustomerNotes(e.target.value)}
                  placeholder="Nota opcional (ej: @usuario_ig, cliente ana)"
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-200 focus:outline-none focus:border-rose-500 placeholder:text-slate-600"
                />
              </div>

              {/* Total Row + Confirm Sale Button */}
              <div className="flex items-center justify-between py-1 px-1">
                <span className="text-xs sm:text-sm text-slate-400 font-medium">Total a Cobrar:</span>
                <span className="text-xl sm:text-2xl font-serif font-bold text-emerald-400">
                  ${total.toLocaleString("es-MX")} <span className="text-xs text-slate-500 font-sans">MXN</span>
                </span>
              </div>

              <button
                type="button"
                onClick={handleSubmitSale}
                disabled={cart.length === 0 || isSubmitting}
                className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-rose-500 to-pink-500 hover:from-rose-600 hover:to-pink-600 disabled:opacity-40 disabled:cursor-not-allowed text-white font-bold text-sm transition-all shadow-lg shadow-rose-500/25 flex items-center justify-center gap-2 active:scale-[0.98]"
              >
                {isSubmitting ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                    <span>Registrando venta en Sheets...</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Confirmar Venta ({cart.length})</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Modal de Escaneo con Cámara Móvil */}
      <CameraScannerModal
        isOpen={isCameraOpen}
        onClose={() => setIsCameraOpen(false)}
        onScanSuccess={(scannedSku) => {
          setIsCameraOpen(false);
          const query = scannedSku.replace(/[\r\n\s]+/g, "").toLowerCase();
          const matched = availableItems.find(
            (i) => i.sku.replace(/[\r\n\s]+/g, "").toLowerCase() === query
          );

          if (matched) {
            handleAddToCart(matched);
            playScanBeep();
            setFeedbackMsg({
              type: "success",
              text: `📷 ¡Prenda escaneada: ${matched.sku} (${matched.type}) — $${getRealItemPrice(matched).toLocaleString("es-MX")} añadida al carrito!`,
            });
          } else {
            const anyMatch = items.find(
              (i) => i.sku.replace(/[\r\n\s]+/g, "").toLowerCase() === query
            );
            setFeedbackMsg({
              type: "error",
              text: anyMatch
                ? `Prenda "${anyMatch.sku}" encontrada, pero su estado actual es "${anyMatch.status}".`
                : `Prenda con código "${scannedSku}" no encontrada en el inventario.`,
            });
          }
        }}
      />
    </div>
  );
};
