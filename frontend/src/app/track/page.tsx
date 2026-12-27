'use client';

import Link from 'next/link';
import { motion } from 'framer-motion';
import {
  ArrowLeft,
  Check,
  ChefHat,
  PackageCheck,
  Car,
  Home,
  Phone,
  AlertTriangle,
  Bell,
  Clock,
  ReceiptText,
} from 'lucide-react';
import { BottomNav } from '@/components/BottomNav';
import { useCartStore } from '@/store/cart';
import { formatXof } from '@/data/menu';

type OrderStage = 'confirmed' | 'preparing' | 'ready' | 'in_delivery' | 'delivered';

interface TrackingStep {
  id: OrderStage;
  label: string;
  detail: string;
  icon: typeof Check;
}

const TRACKING_STEPS: TrackingStep[] = [
  {
    id: 'confirmed',
    label: 'Confirmée et reçue',
    detail: 'Votre commande a bien été enregistrée par le restaurant.',
    icon: Check,
  },
  {
    id: 'preparing',
    label: 'En préparation',
    detail: 'Notre équipe cuisine votre commande à la demande.',
    icon: ChefHat,
  },
  {
    id: 'ready',
    label: 'Prête à être envoyée',
    detail: 'La commande est emballée et attend le départ du livreur.',
    icon: PackageCheck,
  },
  {
    id: 'in_delivery',
    label: 'Livraison en cours',
    detail: 'Le livreur est en route vers votre adresse (sans GPS temps réel).',
    icon: Car,
  },
  {
    id: 'delivered',
    label: 'Livrée',
    detail: 'Remise au client.',
    icon: Home,
  },
];

/**
 * NOTE : Aucun statut fictif ne progresse automatiquement.
 * Dès que le backend LOT 4/6 exposera l'API de suivi, ces valeurs
 * proviendront directement de PostgreSQL.
 */
const ORDER_PREVIEW = {
  code: '#TRD-EN-ATTENTE',
  stage: 'in_delivery' as OrderStage,
  isDelayed: false,
  delayMessage: 'Léger retard estimé [délai communiqué par le restaurant].',
  address: '[Adresse de livraison fournie à la commande]',
  courier: {
    name: '[Nom du livreur assigné]',
    phone: '+22900000000',
    phoneDisplay: '[+229 XX XX XX XX]',
    vehicle: '[Véhicule de livraison]',
  },
};

export default function TrackOrderPage() {
  const lastOrderLines = useCartStore((s) => s.lastOrderLines);
  const currentIndex = TRACKING_STEPS.findIndex((s) => s.id === ORDER_PREVIEW.stage);
  const currentStep = TRACKING_STEPS[currentIndex] ?? TRACKING_STEPS[0];

  const orderTotal = lastOrderLines.reduce(
    (acc, l) => acc + l.unitPriceXof * BigInt(l.quantity),
    0n,
  );

  return (
    <div
      className="min-h-screen pb-28 text-white"
      style={{
        background:
          'radial-gradient(circle at 50% 15%, #3A1A26 0%, #1C1014 55%, #120A0C 100%)',
      }}
    >
      {/* Glass Header */}
      <header className="sticky top-0 z-30 bg-black/25 backdrop-blur-xl">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-5 py-4">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="flex h-9 w-9 items-center justify-center rounded-full bg-white/10 text-white backdrop-blur-md transition hover:bg-white/20"
              aria-label="Retour à l'accueil"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <div>
              <h1 className="font-serif text-lg font-semibold leading-tight">
                Suivi de commande
              </h1>
              <p className="text-[11px] text-white/70">{ORDER_PREVIEW.code}</p>
            </div>
          </div>

          <Link
            href="/orders"
            className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3.5 py-2 text-xs font-semibold text-white backdrop-blur-md transition hover:bg-white/20"
          >
            <ReceiptText className="h-3.5 w-3.5" />
            <span>Historique</span>
          </Link>
        </div>
      </header>

      <main id="contenu-principal" className="mx-auto max-w-3xl space-y-6 px-5 pt-6">
        {/* Notification Banner — Confirmed / Ready */}
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
          className="flex items-start gap-3 rounded-3xl bg-white/[0.08] p-4 backdrop-blur-xl"
        >
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#FFE0B8]/20 text-[#FFE0B8]">
            <Bell className="h-4 w-4" />
          </span>
          <div className="text-xs leading-relaxed text-white/85">
            <p className="font-bold text-white">Statut réel (sans progression simulée)</p>
            <p className="mt-0.5">
              Lorsque votre commande sera confirmée, prête à partir ou en livraison, une notification vous sera envoyée et cet écran affichera l’état exact issu du serveur.
            </p>
          </div>
        </motion.div>

        {/* Delay alert banner (ready for backend delay flag) */}
        {ORDER_PREVIEW.isDelayed && (
          <div
            role="alert"
            className="flex items-start gap-3 rounded-3xl border border-amber-300/35 bg-amber-500/15 p-4 text-amber-100 backdrop-blur-xl"
          >
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-300" />
            <div className="text-xs leading-relaxed">
              <p className="font-bold">Livraison retardée</p>
              <p className="mt-0.5">{ORDER_PREVIEW.delayMessage}</p>
            </div>
          </div>
        )}

        {/* Animated Delivery Scene — NO fake GPS map */}
        <section className="relative overflow-hidden rounded-[2rem] bg-white/[0.06] p-6 backdrop-blur-xl sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-[11px] font-semibold tracking-[0.16em] text-[#FFE0B8] uppercase">
                État actuel
              </p>
              <h2 className="mt-1 font-serif text-3xl font-semibold text-white sm:text-4xl">
                {currentStep.label}
              </h2>
              <p className="mt-1.5 text-sm text-white/80">{currentStep.detail}</p>
            </div>

            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3.5 py-1.5 text-xs font-semibold text-[#FFE0B8]">
              <Clock className="h-3.5 w-3.5" />
              <span>Sans géolocalisation GPS</span>
            </span>
          </div>

          {/* Smooth animated driver-on-car road illustration */}
          <div
            aria-hidden="true"
            className="relative mt-7 flex h-32 items-end overflow-hidden rounded-3xl bg-gradient-to-b from-black/20 to-black/45 px-6"
          >
            {/* Moving soft clouds/glow */}
            <div className="pointer-events-none absolute -top-10 left-1/4 h-28 w-44 rounded-full bg-[#FFE0B8]/10 blur-2xl" />
            <div className="pointer-events-none absolute -top-6 right-1/4 h-24 w-36 rounded-full bg-[#E91E63]/15 blur-2xl" />

            {/* Moving dashed road */}
            <div className="absolute inset-x-0 bottom-5 h-1.5 overflow-hidden bg-white/15">
              <div
                className="road-dash-track flex h-full w-[200%] items-center gap-8"
                style={{
                  backgroundImage:
                    'repeating-linear-gradient(to right, rgba(255,224,184,0.85) 0 28px, transparent 28px 64px)',
                }}
              />
            </div>

            {/* Delivery Car */}
            <div className="relative z-10 mb-7 flex w-full items-center justify-center">
              <div className="delivery-car-bob flex items-center gap-2 rounded-2xl bg-[#FFE0B8] px-5 py-3 text-[#2E140B] shadow-2xl shadow-black/45">
                <Car className="h-8 w-8" />
                <span className="text-xs font-extrabold tracking-wide uppercase">
                  Livraison en cours
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* Courier Card (Name, Phone, Direct Call) */}
        <section className="flex flex-col justify-between gap-4 rounded-3xl bg-white/[0.06] p-5 backdrop-blur-xl sm:flex-row sm:items-center sm:p-6">
          <div className="flex items-center gap-4">
            <div className="flex h-13 w-13 shrink-0 items-center justify-center rounded-2xl bg-[#FFE0B8] text-sm font-extrabold text-[#2E140B]">
              LV
            </div>
            <div>
              <p className="text-[11px] font-semibold tracking-[0.12em] text-white/65 uppercase">
                Livreur assigné
              </p>
              <p className="mt-0.5 text-base font-bold text-white">
                {ORDER_PREVIEW.courier.name}
              </p>
              <p className="text-xs text-white/75">
                {ORDER_PREVIEW.courier.phoneDisplay} · {ORDER_PREVIEW.courier.vehicle}
              </p>
            </div>
          </div>

          <a
            href={`tel:${ORDER_PREVIEW.courier.phone}`}
            className="inline-flex items-center justify-center gap-2 rounded-full bg-[#FFE0B8] px-5 py-3 text-xs font-extrabold tracking-wide text-[#2E140B] uppercase shadow-lg transition hover:bg-white active:scale-95"
          >
            <Phone className="h-4 w-4" />
            <span>Appeler le livreur</span>
          </a>
        </section>

        {/* Clean Step-by-Step Timeline (completed=checked, current=highlighted, future=muted) */}
        <section className="rounded-3xl bg-white/[0.06] p-6 backdrop-blur-xl sm:p-8">
          <h2 className="font-serif text-2xl font-semibold text-white">
            Avancement de la commande
          </h2>

          <ol className="mt-6 space-y-5">
            {TRACKING_STEPS.map((step, idx) => {
              const isCompleted = idx < currentIndex;
              const isCurrent = idx === currentIndex;
              const isFuture = idx > currentIndex;
              const Icon = isCompleted ? Check : step.icon;

              return (
                <motion.li
                  key={step.id}
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: isFuture ? 0.42 : 1, x: 0 }}
                  transition={{ delay: idx * 0.06, duration: 0.35 }}
                  className={`relative flex items-start gap-4 rounded-2xl p-3.5 transition ${
                    isCurrent
                      ? 'bg-white/[0.12] shadow-lg shadow-black/20'
                      : 'bg-transparent'
                  }`}
                >
                  <span
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition ${
                      isCompleted
                        ? 'bg-emerald-500/25 text-emerald-300'
                        : isCurrent
                          ? 'bg-[#FFE0B8] text-[#2E140B] shadow-md'
                          : 'bg-white/10 text-white/60'
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                  </span>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p
                        className={`text-sm font-bold ${
                          isCurrent ? 'text-white' : isCompleted ? 'text-white/90' : 'text-white/75'
                        }`}
                      >
                        {step.label}
                      </p>
                      {isCurrent && (
                        <span className="rounded-full bg-[#FFE0B8]/20 px-2.5 py-0.5 text-[10px] font-bold text-[#FFE0B8] uppercase">
                          En cours
                        </span>
                      )}
                      {isCompleted && (
                        <span className="text-[10px] font-semibold text-emerald-300">
                          Terminé
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-white/75">
                      {step.detail}
                    </p>
                  </div>
                </motion.li>
              );
            })}
          </ol>
        </section>

        {/* Order Summary snapshot if available */}
        {lastOrderLines.length > 0 && (
          <section className="rounded-3xl bg-white/[0.06] p-6 backdrop-blur-xl">
            <h2 className="text-xs font-bold tracking-[0.16em] text-[#FFE0B8] uppercase">
              Résumé de votre dernière commande
            </h2>
            <ul className="mt-4 space-y-2 text-sm text-white/85">
              {lastOrderLines.map((line) => (
                <li key={line.key} className="flex justify-between gap-3">
                  <span>
                    {line.quantity} × {line.name}
                  </span>
                  <span className="font-semibold text-white">
                    {formatXof(line.unitPriceXof * BigInt(line.quantity))}
                  </span>
                </li>
              ))}
            </ul>
            <div className="mt-4 flex justify-between border-t border-white/15 pt-3 text-base font-bold text-white">
              <span>Total estimé</span>
              <span>{formatXof(orderTotal)}</span>
            </div>
          </section>
        )}
      </main>

      <BottomNav />
    </div>
  );
}
