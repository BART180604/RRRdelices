'use client';

import Link from 'next/link';
import {
  ArrowLeft,
  CheckCircle2,
  ChefHat,
  Bike,
  PackageCheck,
  Phone,
  MapPin,
} from 'lucide-react';
import { BottomNav } from '@/components/BottomNav';

const STEPS = [
  { id: 'accepted', label: 'Acceptée', icon: CheckCircle2, done: true },
  { id: 'cooking', label: 'Préparation', icon: ChefHat, done: true },
  { id: 'pickup', label: 'En route', icon: Bike, done: true },
  { id: 'delivered', label: 'Livrée', icon: PackageCheck, done: false },
];

export default function TrackOrderPage() {
  return (
    <div className="min-h-screen bg-[#FAFAFA] pb-28 text-neutral-900">
      <header className="sticky top-0 z-20 border-b border-neutral-100 bg-white/95 px-4 py-4 backdrop-blur-md">
        <div className="mx-auto flex max-w-2xl items-center gap-3">
          <Link
            href="/"
            className="flex h-9 w-9 items-center justify-center rounded-full border border-neutral-200 hover:bg-neutral-50"
            aria-label="Retour à l'accueil"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <h1 className="text-base font-bold">Suivi de commande</h1>
        </div>
      </header>

      <main className="mx-auto max-w-2xl space-y-5 px-4 pt-5">
        {/* Stylized Map View matching WhatsApp Image 10.37.58.jpeg */}
        <section className="relative h-64 overflow-hidden rounded-3xl border border-neutral-200 bg-[#F4F3F1] shadow-inner">
          {/* Subtle grid streets */}
          <div
            aria-hidden="true"
            className="absolute inset-0 opacity-40"
            style={{
              backgroundImage:
                'linear-gradient(to right, #d6d3d1 1px, transparent 1px), linear-gradient(to bottom, #d6d3d1 1px, transparent 1px)',
              backgroundSize: '42px 42px',
            }}
          />
          {/* Route SVG */}
          <svg
            className="absolute inset-0 h-full w-full"
            viewBox="0 0 400 240"
            fill="none"
            aria-hidden="true"
          >
            <path
              d="M95 165 L95 120 L250 120 L250 65"
              stroke="#D4145A"
              strokeWidth="4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>

          {/* Driver pin */}
          <div className="absolute left-[18%] top-[58%] flex h-11 w-11 items-center justify-center rounded-full border-2 border-[#D4145A] bg-white text-[#D4145A] shadow-lg">
            <Bike className="h-5 w-5" />
          </div>

          {/* Destination pin */}
          <div className="absolute left-[58%] top-[16%] flex h-12 w-12 items-center justify-center rounded-full bg-[#D4145A]/20">
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#D4145A] text-white shadow-md">
              <MapPin className="h-4 w-4" />
            </div>
          </div>

          <span className="absolute bottom-3 left-3 rounded-full bg-white/90 px-3 py-1 text-[10px] font-semibold text-neutral-500 shadow-sm">
            Carte illustrative (démo)
          </span>
        </section>

        {/* Status Card */}
        <section className="space-y-5 rounded-3xl border border-neutral-100 bg-white p-5 shadow-sm">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="text-lg font-extrabold text-neutral-900">
                En cours d’acheminement
              </h2>
              <p className="text-xs text-neutral-500">
                Estimation : <span className="font-semibold text-neutral-800">[À confirmer]</span>
              </p>
            </div>
            <span className="rounded-full bg-rose-50 px-3 py-1 text-[11px] font-bold text-[#D4145A]">
              #TRD-DEMO
            </span>
          </div>

          {/* 4-Step Progress Bar */}
          <div className="relative grid grid-cols-4 gap-2 pt-1">
            <div
              aria-hidden="true"
              className="absolute inset-x-8 top-5 h-0.5 bg-neutral-200"
            />
            <div
              aria-hidden="true"
              className="absolute left-8 top-5 h-0.5 w-[55%] bg-[#D4145A]"
            />
            {STEPS.map(({ id, label, icon: Icon, done }) => (
              <div key={id} className="relative z-10 flex flex-col items-center gap-1.5 text-center">
                <div
                  className={`flex h-9 w-9 items-center justify-center rounded-full transition ${
                    done
                      ? 'bg-[#D4145A] text-white shadow-md shadow-[#D4145A]/25'
                      : 'bg-neutral-100 text-neutral-400'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                </div>
                <span
                  className={`text-[11px] font-semibold ${
                    done ? 'text-neutral-900' : 'text-neutral-400'
                  }`}
                >
                  {label}
                </span>
              </div>
            ))}
          </div>

          {/* Courier Card */}
          <div className="flex items-center justify-between rounded-2xl bg-neutral-50 p-3.5">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-full bg-neutral-200 text-sm font-bold text-neutral-600">
                LV
              </div>
              <div>
                <p className="text-sm font-bold text-neutral-900">
                  [Nom du livreur]
                </p>
                <p className="text-[11px] text-neutral-400">Livreur Triple R Délices</p>
              </div>
            </div>
            <button
              type="button"
              aria-label="Contacter le livreur"
              className="flex h-10 w-10 items-center justify-center rounded-full bg-rose-50 text-[#D4145A] hover:bg-rose-100"
            >
              <Phone className="h-4 w-4" />
            </button>
          </div>

          <button
            type="button"
            className="w-full rounded-full bg-[#D4145A] py-3.5 text-xs font-bold text-white shadow-lg shadow-[#D4145A]/25 transition hover:bg-[#d81b60]"
          >
            Commande reçue
          </button>
        </section>
      </main>

      <BottomNav />
    </div>
  );
}
