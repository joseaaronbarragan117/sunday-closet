'use client';

import React from 'react';
import {
  Package,
  PlusCircle,
  Calendar,
  Sparkles,
  Tag,
  ShieldCheck,
  Image as ImageIcon,
  Store,
  Printer,
  X,
  Grid,
  Layers,
  Bell,
  FileJson,
} from 'lucide-react';
import { InstagramIcon } from '@/components/common/InstagramIcon';

export type DashboardTab =
  | 'inventory'
  | 'gallery'
  | 'print'
  | 'add'
  | 'lot'
  | 'gem-batch'
  | 'schedule'
  | 'banner'
  | 'pos'
  | 'ig-lists'
  | 'notifications';

interface SidebarProps {
  activeTab: DashboardTab;
  setActiveTab: (tab: DashboardTab) => void;
  onOpenAddModal: () => void;
  onOpenLotModal: () => void;
  onOpenGemBatchModal?: () => void;
  onOpenScheduleModal: () => void;
  onOpenBannerModal: () => void;
  onOpenPosModal: () => void;
  hiddenCount: number;
  otrosCount?: number;
  isOpenMobile?: boolean;
  onCloseMobile?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  setActiveTab,
  onOpenAddModal,
  onOpenLotModal,
  onOpenGemBatchModal,
  onOpenScheduleModal,
  onOpenBannerModal,
  onOpenPosModal,
  hiddenCount,
  otrosCount = 0,
  isOpenMobile = false,
  onCloseMobile,
}) => {
  return (
    <>
      {/* Mobile Backdrop */}
      {isOpenMobile && (
        <div
          onClick={onCloseMobile}
          className="fixed inset-0 bg-black/70 backdrop-blur-xs z-40 md:hidden animate-in fade-in duration-200"
        />
      )}

      <aside
        style={{
          paddingTop: 'max(env(safe-area-inset-top, 0px), 16px)',
          paddingBottom: 'max(env(safe-area-inset-bottom, 0px), 16px)',
        }}
        className={`w-72 md:w-64 bg-slate-900 border-r border-slate-800 flex flex-col justify-between p-4 h-screen fixed md:sticky top-0 z-50 md:z-30 select-none transition-transform duration-300 ease-in-out overflow-y-auto ${
          isOpenMobile ? 'translate-x-0 pointer-events-auto' : '-translate-x-full pointer-events-none md:translate-x-0 md:pointer-events-auto'
        }`}
      >
        <div className="space-y-6">
          {/* Brand Header */}
          <div className="flex items-center justify-between px-2 py-3 border-b border-slate-800">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-rose-500 via-pink-500 to-amber-400 p-0.5 shadow-lg shadow-rose-500/20">
                <div className="w-full h-full bg-slate-950 rounded-[10px] flex items-center justify-center">
                  <Sparkles className="w-5 h-5 text-rose-400" />
                </div>
              </div>
              <div>
                <h1 className="font-serif text-lg font-bold tracking-wide text-slate-100">
                  Sunday Clóset
                </h1>
                <p className="text-[11px] text-slate-400 font-medium tracking-wider uppercase flex items-center gap-1">
                  <ShieldCheck className="w-3 h-3 text-emerald-400" /> Admin Private
                </p>
              </div>
            </div>

            {/* Mobile close button */}
            <button
              onClick={onCloseMobile}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 md:hidden transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Navigation Menu */}
          <nav className="space-y-1.5">
            <button
              id="btn-nav-inventory"
              onClick={() => setActiveTab('inventory')}
              className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all ${
                activeTab === 'inventory'
                  ? 'bg-rose-500/10 text-rose-400 border border-rose-500/20 shadow-xs'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
              }`}
            >
              <div className="flex items-center gap-3">
                <Package className="w-4 h-4" />
                <span>Inventario Activo</span>
              </div>
              <Tag className="w-3.5 h-3.5 opacity-60" />
            </button>

            {/* Galería Feed (Instagram Style) Navigation Button */}
            <button
              id="btn-nav-gallery"
              onClick={() => setActiveTab('gallery')}
              className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all ${
                activeTab === 'gallery'
                  ? 'bg-rose-500/15 text-rose-300 border border-rose-500/30 shadow-xs font-semibold'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
              }`}
            >
              <div className="flex items-center gap-3">
                <Grid className="w-4 h-4 text-rose-400" />
                <span>Galería Feed</span>
              </div>
              <span className="text-[10px] px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-300 font-mono">
                Fotos
              </span>
            </button>

            {/* Notificaciones (Detector de Categoría "Otros") */}
            <button
              id="btn-nav-notifications"
              onClick={() => setActiveTab('notifications')}
              className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all ${
                activeTab === 'notifications'
                  ? 'bg-red-500/15 text-red-300 border border-red-500/35 shadow-xs font-semibold'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
              }`}
            >
              <div className="flex items-center gap-3">
                <Bell className={`w-4 h-4 ${otrosCount > 0 ? 'text-red-400 animate-pulse' : 'text-slate-400'}`} />
                <span>Notificaciones</span>
              </div>
              <span
                className={`px-2 py-0.5 rounded-full text-[11px] font-bold transition-all ${
                  otrosCount > 0
                    ? 'bg-red-500 text-white shadow-sm shadow-red-500/40'
                    : 'bg-slate-800 text-slate-400 border border-slate-700'
                }`}
              >
                {otrosCount}
              </span>
            </button>

            {/* Impresión de Etiquetas Navigation Button */}
            <button
              id="btn-nav-print"
              onClick={() => setActiveTab('print')}
              className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all ${
                activeTab === 'print'
                  ? 'bg-purple-500/15 text-purple-300 border border-purple-500/30 shadow-xs font-semibold'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
              }`}
            >
              <div className="flex items-center gap-3">
                <Printer className="w-4 h-4 text-purple-400" />
                <span>Impresión Etiquetas</span>
              </div>
              <span className="text-[10px] px-1.5 py-0.5 rounded bg-purple-500/20 text-purple-300 font-mono">
                CODE 128
              </span>
            </button>

            {/* Venta Manual / POS Navigation Button */}
            <button
              id="btn-nav-pos"
              onClick={onOpenPosModal}
              className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium text-slate-300 hover:text-white bg-slate-800/40 hover:bg-emerald-600/20 hover:border-emerald-500/30 border border-transparent transition-all group"
            >
              <div className="flex items-center gap-3">
                <Store className="w-4 h-4 text-emerald-400 group-hover:scale-110 transition-transform" />
                <span>Venta Manual / POS</span>
              </div>
              <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-mono">
                Físico / IG
              </span>
            </button>

            <button
              id="btn-nav-add-item"
              onClick={onOpenAddModal}
              className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium text-slate-300 hover:text-white bg-slate-800/40 hover:bg-rose-600/20 hover:border-rose-500/30 border border-transparent transition-all group"
            >
              <PlusCircle className="w-4 h-4 text-rose-400 group-hover:scale-110 transition-transform" />
              <span>+ Agregar Prenda</span>
            </button>

            {/* + Agregar Lote directly below + Agregar Prenda */}
            <button
              id="btn-nav-add-lot"
              onClick={onOpenLotModal}
              className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium text-slate-300 hover:text-white bg-slate-800/40 hover:bg-amber-600/20 hover:border-amber-500/30 border border-transparent transition-all group"
            >
              <div className="flex items-center gap-3">
                <Layers className="w-4 h-4 text-amber-400 group-hover:scale-110 transition-transform" />
                <span>+ Agregar Lote</span>
              </div>
              <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 font-mono">
                Paca
              </span>
            </button>

            {/* Pegar lote desde Gem (JSON) */}
            <button
              id="btn-nav-gem-batch"
              onClick={onOpenGemBatchModal}
              className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium text-slate-200 hover:text-white bg-violet-600/15 hover:bg-violet-600/25 border border-violet-500/30 transition-all group"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <FileJson className="w-4 h-4 text-violet-400 shrink-0 group-hover:scale-110 transition-transform" />
                <span className="truncate text-xs sm:text-sm">Pegar lote desde Gem (JSON)</span>
              </div>
              <span className="text-[9px] px-1.5 py-0.5 rounded bg-violet-500/25 text-violet-300 font-mono shrink-0">
                Voz
              </span>
            </button>

            <button
              id="btn-nav-schedule-drop"
              onClick={onOpenScheduleModal}
              className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium text-slate-300 hover:text-white bg-slate-800/40 hover:bg-amber-600/20 hover:border-amber-500/30 border border-transparent transition-all group"
            >
              <div className="flex items-center gap-3">
                <Calendar className="w-4 h-4 text-amber-400 group-hover:scale-110 transition-transform" />
                <span>Acceso Anticipado</span>
              </div>
              {hiddenCount > 0 && (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30">
                  {hiddenCount}
                </span>
              )}
            </button>

            {/* New Banner Update Navigation Button */}
            <button
              id="btn-nav-banner"
              onClick={onOpenBannerModal}
              className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium text-slate-300 hover:text-white bg-slate-800/40 hover:bg-indigo-600/20 hover:border-indigo-500/30 border border-transparent transition-all group"
            >
              <ImageIcon className="w-4 h-4 text-indigo-400 group-hover:scale-110 transition-transform" />
              <span>Actualizar Banner Web</span>
            </button>

            {/* Listas IG Navigation Button */}
            <button
              id="btn-nav-ig-lists"
              onClick={() => setActiveTab('ig-lists')}
              className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all ${
                activeTab === 'ig-lists'
                  ? 'bg-gradient-to-r from-pink-500/20 via-rose-500/20 to-amber-500/20 text-rose-300 border border-rose-500/40 shadow-xs font-semibold'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
              }`}
            >
              <div className="flex items-center gap-3">
                <InstagramIcon className="w-4 h-4 text-pink-400" />
                <span>Listas ig</span>
              </div>
              <span className="text-[10px] px-1.5 py-0.5 rounded bg-pink-500/20 text-pink-300 font-mono">
                Carrusel
              </span>
            </button>
          </nav>
        </div>

        {/* Footer Info */}
        <div className="p-3 mt-4 bg-slate-950/60 rounded-xl border border-slate-800/80 text-xs text-slate-400 space-y-1">
          <div className="flex items-center justify-between text-slate-300 font-medium">
            <span>Fuente de Datos:</span>
            <span className="text-emerald-400 flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span> Google Sheets
            </span>
          </div>
          <p className="text-[11px] text-slate-500">Single Source of Truth active</p>
        </div>
      </aside>
    </>
  );
};
