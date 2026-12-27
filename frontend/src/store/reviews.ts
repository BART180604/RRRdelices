'use client';

import { create } from 'zustand';

export interface DishReview {
  id: string;
  itemId: string;
  author: string;
  rating: number;
  comment: string;
  createdAt: string;
}

interface ReviewsState {
  reviews: DishReview[];
  hydrated: boolean;
  hydrate: () => void;
  addReview: (review: Omit<DishReview, 'id' | 'createdAt'>) => void;
  removeReview: (id: string) => void;
  getForItem: (itemId: string) => DishReview[];
}

const STORAGE_KEY = 'trd-reviews';

export const useReviewsStore = create<ReviewsState>((set, get) => ({
  reviews: [],
  hydrated: false,
  hydrate: () => {
    if (get().hydrated || typeof window === 'undefined') return;
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      const parsed = raw ? (JSON.parse(raw) as DishReview[]) : [];
      set({ reviews: Array.isArray(parsed) ? parsed : [], hydrated: true });
    } catch {
      set({ hydrated: true });
    }
  },
  addReview: (incoming) => {
    const newReview: DishReview = {
      ...incoming,
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      createdAt: new Date().toISOString(),
    };
    set((state) => {
      const next = [newReview, ...state.reviews];
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        /* stockage indisponible */
      }
      return { reviews: next };
    });
  },
  removeReview: (id) => {
    set((state) => {
      const next = state.reviews.filter((r) => r.id !== id);
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        /* stockage indisponible */
      }
      return { reviews: next };
    });
  },
  getForItem: (itemId) => get().reviews.filter((r) => r.itemId === itemId),
}));
