// src/lib/store/cartStore.ts
"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import { Product } from "@/lib/data/mockProducts";

export interface CartItem {
  product: Product;
  addedAt: number;
  source?: "general" | "early-access";
}

interface CartState {
  items: CartItem[];
  isOpen: boolean;

  openCart: () => void;
  closeCart: () => void;
  toggleCart: () => void;

  addItem: (product: Product, source?: "general" | "early-access") => void;
  removeItem: (productId: string) => void;
  clearCart: () => void;
  isInCart: (productId: string) => boolean;
  syncAvailability: (liveProducts: Product[]) => void;

  total: () => number;
  count: () => number;
}

export const useCartStore = create<CartState>()(
  persist(
    (set, get) => ({
      items: [],
      isOpen: false,

      openCart: () => set({ isOpen: true }),
      closeCart: () => set({ isOpen: false }),
      toggleCart: () => set((s) => ({ isOpen: !s.isOpen })),

      addItem: (product, source = "general") => {
        // Prenda apartada o vendida no se puede agregar al carrito
        if (product.estado === "apartado" || product.estado === "vendido") return;

        // Evitar duplicar la misma pieza única (1 de 1)
        const exists = get().items.find(
          (i) => i.product.id.toLowerCase() === product.id.toLowerCase()
        );
        if (exists) return;

        set((s) => ({
          items: [...s.items, { product, addedAt: Date.now(), source }],
          isOpen: true,
        }));
      },

      removeItem: (productId) => {
        set((s) => ({
          items: s.items.filter((i) => i.product.id !== productId),
        }));
      },

      clearCart: () => set({ items: [] }),

      isInCart: (productId) => {
        return get().items.some(
          (i) => i.product.id.toLowerCase() === productId.toLowerCase()
        );
      },

      syncAvailability: (liveProducts) => {
        if (!Array.isArray(liveProducts) || liveProducts.length === 0) return;
        const liveMap = new Map(
          liveProducts.map((p) => [p.id.toLowerCase(), p])
        );

        set((s) => {
          const updated = s.items
            .map((entry) => {
              const live = liveMap.get(entry.product.id.toLowerCase());
              if (!live) return entry;
              // Remove if sold in Inventario Central
              if (live.estado === "vendido" || live.estado === "apartado") {
                return null;
              }
              return { ...entry, product: live };
            })
            .filter(Boolean) as CartItem[];

          return { items: updated };
        });
      },

      total: () =>
        get().items.reduce((sum, i) => sum + i.product.precio, 0),

      count: () => get().items.length,
    }),
    {
      name: "sunday-mobile-cart",
      partialize: (s) => ({ items: s.items }),
    }
  )
);
