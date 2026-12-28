'use client';

import { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import Image from 'next/image';
import { motion, AnimatePresence, MotionConfig } from 'framer-motion';
import {
  ArrowLeft,
  ArrowRight,
  Mail,
  Lock,
  User,
  Phone,
  Eye,
  EyeOff,
  CheckCircle2,
  Heart,
  Gift,
  Clock,
  Zap,
  Sparkles,
  Sun,
  Moon,
} from 'lucide-react';
import { OtpSlotInput } from '@/components/OtpSlotInput';
import {
  ApiError,
  registerCustomer,
  requestCustomerLogin,
  verifyCustomerOtp,
} from '@/lib/auth-api';
import { SendingLoader } from '@/components/SendingLoader';

type AuthStep =
  | 'welcome'
  | 'benefits'
  | 'form'
  | 'sending'
  | 'otp'
  | 'checking'
  | 'success';

type AuthMode = 'login' | 'register';

interface AuthExperienceProps {
  initialMode?: AuthMode;
}

const RESEND_SECONDS = 30;

const STEP_LABELS = [
  { id: 'welcome', label: 'Accueil' },
  { id: 'benefits', label: 'Avantages' },
  { id: 'form', label: 'Compte' },
  { id: 'otp', label: 'Vérification' },
] as const;

const BENEFITS = [
  {
    icon: Heart,
    title: 'Favoris & personnalisations',
    description:
      'Retrouvez vos plats préférés, vos accompagnements et vos sauces en un instant.',
    tint: 'bg-rose-50 text-[#E91E63]',
  },
  {
    icon: Clock,
    title: 'Suivi & historique',
    description:
      'Suivez vos commandes étape par étape et recommandez vos classiques sans effort.',
    tint: 'bg-amber-50 text-amber-700',
  },
  {
    icon: Gift,
    title: 'Avantages fidélité',
    description:
      'Accédez aux offres et récompenses réservées aux clients authentifiés et éligibles.',
    tint: 'bg-purple-50 text-[#6A3365]',
  },
  {
    icon: Zap,
    title: 'Commande express',
    description:
      'Enregistrez vos coordonnées pour valider vos prochaines envies encore plus vite.',
    tint: 'bg-emerald-50 text-emerald-700',
  },
];

const slideVariants = {
  enter: (direction: number) => ({
    opacity: 0,
    x: direction > 0 ? 44 : -44,
    scale: 0.985,
  }),
  center: {
    opacity: 1,
    x: 0,
    scale: 1,
    transition: {
      duration: 0.48,
      ease: [0.22, 1, 0.36, 1] as const,
    },
  },
  exit: (direction: number) => ({
    opacity: 0,
    x: direction > 0 ? -44 : 44,
    scale: 0.985,
    transition: {
      duration: 0.3,
      ease: [0.4, 0, 1, 1] as const,
    },
  }),
};

function getStepperIndex(step: AuthStep): number {
  if (step === 'welcome') return 0;
  if (step === 'benefits') return 1;
  if (step === 'form') return 2;
  return 3;
}

export function AuthExperience({ initialMode = 'login' }: AuthExperienceProps) {
  const queryClient = useQueryClient();
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [step, setStep] = useState<AuthStep>('welcome');
  const [direction, setDirection] = useState(1);

  const [greeting, setGreeting] = useState<'Bonjour' | 'Bonsoir'>('Bonjour');
  const [isEvening, setIsEvening] = useState(false);

  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [otp, setOtp] = useState('');
  const [resendLeft, setResendLeft] = useState(RESEND_SECONDS);
  const [consentAccepted, setConsentAccepted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const hour = new Date().getHours();
    const evening = hour >= 18 || hour < 5;
    setIsEvening(evening);
    setGreeting(evening ? 'Bonsoir' : 'Bonjour');
  }, []);

  useEffect(() => {
    if (step !== 'otp' || resendLeft <= 0) return;
    const timer = window.setInterval(() => {
      setResendLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [step, resendLeft]);

  function goToStep(next: AuthStep, dir = 1) {
    setError(null);
    setDirection(dir);
    setStep(next);
  }

  function handleModeSwitch(next: AuthMode) {
    setMode(next);
    setError(null);
  }

  async function handleSubmitForm(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (mode === 'register' && !fullName.trim()) {
      setError('Veuillez indiquer votre nom complet.');
      return;
    }
    if (!email.trim() || !email.includes('@')) {
      setError('Veuillez saisir une adresse e-mail valide.');
      return;
    }
    if (password.length < 8) {
      setError('Votre mot de passe doit contenir au moins 8 caractères.');
      return;
    }
    if (mode === 'register' && !consentAccepted) {
      setError('Veuillez accepter la politique de confidentialité pour créer un compte.');
      return;
    }

    goToStep('sending', 1);
    try {
      if (mode === 'register') {
        await registerCustomer({
          email,
          fullName,
          password,
          ...(phone ? { phone } : {}),
        });
      } else {
        await requestCustomerLogin({ email, password });
      }
      setOtp('');
      setResendLeft(RESEND_SECONDS);
      goToStep('otp', 1);
    } catch (error) {
      setError(apiErrorMessage(error));
      goToStep('form', -1);
    }
  }

  async function handleVerifyOtp(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (otp.replace(/\D/g, '').length !== 6) {
      setError('Entrez les 6 chiffres du code de vérification.');
      return;
    }
    goToStep('checking', 1);
    try {
      const profile = await verifyCustomerOtp({
        email,
        code: otp.replace(/\D/g, ''),
        purpose: mode,
      });
      queryClient.setQueryData(['customer', 'profile'], profile);
      goToStep('success', 1);
    } catch (error) {
      setError(apiErrorMessage(error));
      goToStep('otp', -1);
    }
  }

  async function handleResend() {
    if (resendLeft > 0) return;
    setError(null);
    goToStep('sending', 1);
    try {
      if (mode === 'register') {
        await registerCustomer({
          email,
          fullName,
          password,
          ...(phone ? { phone } : {}),
        });
      } else {
        await requestCustomerLogin({ email, password });
      }
      setOtp('');
      setResendLeft(RESEND_SECONDS);
      goToStep('otp', 1);
    } catch (error) {
      setError(apiErrorMessage(error));
      goToStep('form', -1);
    }
  }

  const activeStepperIdx = getStepperIndex(step);

  return (
    <MotionConfig reducedMotion="user">
      <div className="relative flex min-h-screen flex-col overflow-x-hidden bg-[#FAF7F2] text-neutral-900">
        {/* Soft warm ambient background orbs */}
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 overflow-hidden"
        >
          <motion.div
            animate={{ scale: [1, 1.08, 1], opacity: [0.55, 0.75, 0.55] }}
            transition={{ duration: 10, repeat: Infinity, ease: 'easeInOut' }}
            className="absolute -left-28 -top-28 h-[420px] w-[420px] rounded-full bg-[#E91E63]/10 blur-3xl"
          />
          <motion.div
            animate={{ scale: [1.05, 0.96, 1.05], opacity: [0.5, 0.75, 0.5] }}
            transition={{ duration: 12, repeat: Infinity, ease: 'easeInOut' }}
            className="absolute -bottom-32 -right-28 h-[460px] w-[460px] rounded-full bg-[#FFE0B8]/55 blur-3xl"
          />
        </div>

        {/* Minimal Top Header */}
        <header className="relative z-20 mx-auto flex w-full max-w-3xl items-center justify-between px-5 py-6">
          <Link href="/" className="inline-flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#E91E63] text-xs font-black text-white shadow-md shadow-[#E91E63]/25">
              3R
            </span>
            <span className="text-xs font-bold tracking-widest text-[#1C1412] uppercase sm:text-sm">
              Triple R Délices
            </span>
          </Link>

          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-full border border-neutral-200 bg-white/90 px-4 py-2 text-xs font-semibold text-neutral-800 shadow-sm backdrop-blur-sm transition hover:border-[#E91E63]/40 hover:text-[#E91E63]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Retour à l’accueil</span>
          </Link>
        </header>

        {/* Main Centered Step-by-Step Stage */}
        <main className="relative z-10 mx-auto flex w-full max-w-xl flex-1 flex-col items-center justify-center px-5 pb-16 pt-2">
          {/* Animated Progress Stepper */}
          <nav
            aria-label="Progression"
            className="mb-7 flex w-full max-w-sm items-center justify-between px-2"
          >
            {STEP_LABELS.map((s, idx) => {
              const reached = idx <= activeStepperIdx;
              const current = idx === activeStepperIdx;
              return (
                <div key={s.id} className="flex flex-1 items-center last:flex-none">
                  <button
                    type="button"
                    disabled={step === 'sending' || step === 'checking'}
                    onClick={() => {
                      if (idx === 0) goToStep('welcome', -1);
                      else if (idx === 1) goToStep('benefits', idx > activeStepperIdx ? 1 : -1);
                      else if (idx === 2) goToStep('form', idx > activeStepperIdx ? 1 : -1);
                    }}
                    className="group flex flex-col items-center gap-1.5 disabled:pointer-events-none"
                  >
                    <motion.span
                      animate={{
                        scale: current ? 1.15 : 1,
                        backgroundColor: reached ? '#E91E63' : '#e5e7eb',
                      }}
                      transition={{ type: 'spring', stiffness: 360, damping: 24 }}
                      className="flex h-3 w-3 rounded-full shadow-sm"
                    />
                    <span
                      className={`text-[10px] font-bold tracking-wide uppercase transition-colors ${
                        current
                          ? 'text-[#E91E63]'
                          : reached
                            ? 'text-neutral-700'
                            : 'text-neutral-400'
                      }`}
                    >
                      {s.label}
                    </span>
                  </button>
                  {idx < STEP_LABELS.length - 1 && (
                    <div className="mx-2 mb-4 h-0.5 flex-1 overflow-hidden rounded-full bg-neutral-200">
                      <motion.div
                        initial={false}
                        animate={{ scaleX: idx < activeStepperIdx ? 1 : 0 }}
                        transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
                        style={{ transformOrigin: 'left' }}
                        className="h-full w-full bg-[#E91E63]"
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </nav>

          {/* Animated Step Container */}
          <div className="w-full">
            <AnimatePresence mode="wait" custom={direction}>
              {/* STEP 1 — BONJOUR / BONSOIR */}
              {step === 'welcome' && (
                <motion.section
                  key="welcome"
                  custom={direction}
                  variants={slideVariants}
                  initial="enter"
                  animate="center"
                  exit="exit"
                  className="overflow-hidden rounded-[2.25rem] border border-neutral-200/70 bg-white px-8 py-12 text-center shadow-2xl shadow-[#1C1412]/8 sm:px-12 sm:py-14"
                >
                  <motion.div
                    initial={{ scale: 0.7, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{ type: 'spring', stiffness: 260, damping: 20, delay: 0.08 }}
                    className="mx-auto flex h-16 w-16 items-center justify-center rounded-3xl bg-gradient-to-br from-[#6E1832] to-[#E91E63] text-[#FFE0B8] shadow-xl shadow-[#E91E63]/25"
                  >
                    {isEvening ? (
                      <Moon className="h-8 w-8" />
                    ) : (
                      <Sun className="h-8 w-8" />
                    )}
                  </motion.div>

                  <motion.p
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.14 }}
                    className="mt-6 inline-flex items-center rounded-full bg-rose-50 px-4 py-1 text-[11px] font-bold tracking-[0.2em] text-[#E91E63] uppercase"
                  >
                    Réunir · Régaler · Ravir
                  </motion.p>

                  <motion.h1
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.2 }}
                    className="mt-5 font-serif text-4xl font-bold leading-tight text-[#1C1412] sm:text-5xl"
                  >
                    {greeting} !
                  </motion.h1>

                  <motion.p
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.26 }}
                    className="mx-auto mt-4 max-w-sm text-base leading-relaxed text-neutral-600"
                  >
                    Bienvenue chez <strong className="text-[#1C1412]">Triple R Délices</strong>. En quelques secondes, découvrez tout ce que votre espace client vous apporte.
                  </motion.p>

                  <motion.div
                    initial={{ opacity: 0, y: 14 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.34 }}
                    className="mt-9 flex flex-col gap-3"
                  >
                    <button
                      type="button"
                      onClick={() => goToStep('benefits', 1)}
                      className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#E91E63] py-4 text-xs font-extrabold tracking-wide text-white uppercase shadow-xl shadow-[#E91E63]/25 transition hover:bg-[#d81b60] active:scale-[0.98]"
                    >
                      <span>Découvrir les avantages</span>
                      <ArrowRight className="h-4 w-4" />
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setMode('login');
                        goToStep('form', 1);
                      }}
                      className="w-full rounded-full border border-neutral-200 bg-white py-3.5 text-xs font-bold text-neutral-700 transition hover:border-neutral-300 hover:bg-neutral-50"
                    >
                      J’ai déjà un compte · Me connecter
                    </button>
                  </motion.div>

                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: 0.42 }}
                    className="mt-7 border-t border-neutral-100 pt-5"
                  >
                    <Link
                      href="/menu"
                      className="text-xs font-semibold text-neutral-500 transition hover:text-[#E91E63]"
                    >
                      Continuer sans compte (commande invitée) →
                    </Link>
                  </motion.div>
                </motion.section>
              )}

              {/* STEP 2 — LES AVANTAGES */}
              {step === 'benefits' && (
                <motion.section
                  key="benefits"
                  custom={direction}
                  variants={slideVariants}
                  initial="enter"
                  animate="center"
                  exit="exit"
                  className="overflow-hidden rounded-[2.25rem] border border-neutral-200/70 bg-white px-7 py-10 shadow-2xl shadow-[#1C1412]/8 sm:px-10 sm:py-12"
                >
                  <div className="text-center">
                    <p className="text-[11px] font-bold tracking-[0.22em] text-[#E91E63] uppercase">
                      Votre espace client
                    </p>
                    <h2 className="mt-2 font-serif text-3xl font-bold leading-tight text-[#1C1412] sm:text-4xl">
                      Pensé pour vous régaler plus vite
                    </h2>
                    <p className="mx-auto mt-3 max-w-sm text-sm leading-relaxed text-neutral-500">
                      Créer un compte reste optionnel — voici ce que vous débloquez dès votre inscription.
                    </p>
                  </div>

                  <div className="mt-8 space-y-3.5">
                    {BENEFITS.map(({ icon: Icon, title, description, tint }, idx) => (
                      <motion.div
                        key={title}
                        initial={{ opacity: 0, x: 18 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{
                          delay: 0.08 + idx * 0.07,
                          duration: 0.42,
                          ease: [0.22, 1, 0.36, 1],
                        }}
                        className="flex items-start gap-4 rounded-2xl border border-neutral-100 bg-[#FAF7F2]/85 p-4 transition hover:border-[#E91E63]/25 hover:bg-white hover:shadow-md"
                      >
                        <span
                          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${tint}`}
                        >
                          <Icon className="h-5 w-5" />
                        </span>
                        <div>
                          <h3 className="text-sm font-bold text-[#1C1412]">
                            {title}
                          </h3>
                          <p className="mt-1 text-xs leading-relaxed text-neutral-600">
                            {description}
                          </p>
                        </div>
                      </motion.div>
                    ))}
                  </div>

                  <div className="mt-9 flex flex-col gap-3 sm:flex-row">
                    <button
                      type="button"
                      onClick={() => goToStep('welcome', -1)}
                      className="inline-flex items-center justify-center gap-1.5 rounded-full border border-neutral-200 px-5 py-3.5 text-xs font-bold text-neutral-700 transition hover:bg-neutral-50"
                    >
                      <ArrowLeft className="h-3.5 w-3.5" />
                      <span>Retour</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setMode(initialMode);
                        goToStep('form', 1);
                      }}
                      className="inline-flex flex-1 items-center justify-center gap-2 rounded-full bg-[#E91E63] px-6 py-4 text-xs font-extrabold tracking-wide text-white uppercase shadow-xl shadow-[#E91E63]/25 transition hover:bg-[#d81b60] active:scale-[0.98]"
                    >
                      <span>
                        {initialMode === 'register'
                          ? 'Créer mon compte'
                          : 'Continuer vers mon compte'}
                      </span>
                      <ArrowRight className="h-4 w-4" />
                    </button>
                  </div>
                </motion.section>
              )}

              {/* STEP 3 — FORMULAIRE AÉRÉ */}
              {step === 'form' && (
                <motion.section
                  key="form"
                  custom={direction}
                  variants={slideVariants}
                  initial="enter"
                  animate="center"
                  exit="exit"
                  className="overflow-hidden rounded-[2.25rem] border border-neutral-200/70 bg-white shadow-2xl shadow-[#1C1412]/10"
                >
                  {/* Signature Curved Wave Header */}
                  <div className="relative overflow-hidden bg-[#1C1412] px-8 pb-12 pt-8 text-white sm:px-10">
                    <Image
                      src="/images/hero-feast.jpg"
                      alt=""
                      aria-hidden="true"
                      fill
                      sizes="520px"
                      className="object-cover opacity-30"
                    />
                    <div
                      aria-hidden="true"
                      className="absolute inset-0 bg-gradient-to-br from-[#6E1832]/88 via-[#4B2347]/78 to-[#1C1412]/92"
                    />

                    <div className="relative z-10 flex items-center justify-between">
                      <button
                        type="button"
                        onClick={() => goToStep('benefits', -1)}
                        className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3.5 py-1.5 text-xs font-semibold backdrop-blur-md transition hover:bg-white/25"
                      >
                        <ArrowLeft className="h-3.5 w-3.5" />
                        <span>Avantages</span>
                      </button>
                    </div>

                    <div className="relative z-10 mt-5">
                      <h2 className="font-serif text-3xl font-bold leading-tight">
                        {mode === 'login'
                          ? 'Bon retour parmi nous'
                          : 'Créer votre compte'}
                      </h2>
                      <p className="mt-1.5 text-xs text-white/80">
                        {mode === 'login'
                          ? 'Connectez-vous pour retrouver vos plats favoris.'
                          : 'Quelques secondes suffisent pour rejoindre Triple R Délices.'}
                      </p>
                    </div>

                    {/* Layered organic wave */}
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 1440 120"
                      preserveAspectRatio="none"
                      className="pointer-events-none absolute inset-x-0 -bottom-px h-11 w-full"
                    >
                      <path
                        fill="rgba(255, 224, 184, 0.28)"
                        d="M0,64 C240,120 480,0 720,48 C960,96 1200,16 1440,56 L1440,120 L0,120 Z"
                      />
                      <path
                        fill="rgba(233, 30, 99, 0.22)"
                        d="M0,80 C300,20 600,115 900,62 C1140,20 1320,70 1440,48 L1440,120 L0,120 Z"
                      />
                      <path
                        fill="#ffffff"
                        d="M0,88 C320,40 620,120 960,72 C1200,38 1340,78 1440,68 L1440,120 L0,120 Z"
                      />
                    </svg>
                  </div>

                  {/* Spacious Form Body */}
                  <div className="px-8 pb-10 pt-5 sm:px-10">
                    {/* Shared-element Mode Toggle */}
                    <div className="relative mb-7 grid grid-cols-2 rounded-full bg-[#FAF7F2] p-1.5">
                      {(['login', 'register'] as const).map((tab) => {
                        const active = mode === tab;
                        return (
                          <button
                            key={tab}
                            type="button"
                            onClick={() => handleModeSwitch(tab)}
                            className={`relative z-10 rounded-full py-2.5 text-xs font-bold transition-colors ${
                              active ? 'text-white' : 'text-neutral-600 hover:text-neutral-900'
                            }`}
                          >
                            {active && (
                              <motion.span
                                layoutId="authModePill"
                                transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                                className="absolute inset-0 -z-10 rounded-full bg-[#1C1412] shadow-md"
                              />
                            )}
                            {tab === 'login' ? 'Connexion' : 'Inscription'}
                          </button>
                        );
                      })}
                    </div>

                    <form onSubmit={handleSubmitForm} className="space-y-5">
                      <AnimatePresence initial={false}>
                        {mode === 'register' && (
                          <motion.div
                            key="register-name"
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: 'auto' }}
                            exit={{ opacity: 0, height: 0 }}
                            transition={{ duration: 0.28 }}
                            className="overflow-hidden"
                          >
                            <label
                              htmlFor="auth-name"
                              className="mb-2 block text-xs font-bold text-neutral-700"
                            >
                              Nom complet
                            </label>
                            <div className="flex items-center gap-3 rounded-2xl border border-neutral-200 bg-[#FAF7F2] px-4 py-3.5 transition focus-within:border-[#E91E63] focus-within:bg-white focus-within:ring-4 focus-within:ring-[#E91E63]/10">
                              <User className="h-4 w-4 shrink-0 text-[#E91E63]" />
                              <input
                                id="auth-name"
                                type="text"
                                value={fullName}
                                onChange={(e) => setFullName(e.target.value)}
                                placeholder="Ex. Jean Dupont"
                                className="w-full bg-transparent text-sm text-neutral-900 placeholder:text-neutral-400 focus:outline-none"
                              />
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>

                      <div>
                        <label
                          htmlFor="auth-email"
                          className="mb-2 block text-xs font-bold text-neutral-700"
                        >
                          Adresse e-mail
                        </label>
                        <div className="flex items-center gap-3 rounded-2xl border border-neutral-200 bg-[#FAF7F2] px-4 py-3.5 transition focus-within:border-[#E91E63] focus-within:bg-white focus-within:ring-4 focus-within:ring-[#E91E63]/10">
                          <Mail className="h-4 w-4 shrink-0 text-[#E91E63]" />
                          <input
                            id="auth-email"
                            type="email"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            placeholder="vous@exemple.com"
                            className="w-full bg-transparent text-sm text-neutral-900 placeholder:text-neutral-400 focus:outline-none"
                          />
                        </div>
                      </div>

                      <AnimatePresence initial={false}>
                        {mode === 'register' && (
                          <motion.div
                            key="register-phone"
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: 'auto' }}
                            exit={{ opacity: 0, height: 0 }}
                            transition={{ duration: 0.28 }}
                            className="overflow-hidden"
                          >
                            <label
                              htmlFor="auth-phone"
                              className="mb-2 block text-xs font-bold text-neutral-700"
                            >
                              Téléphone (optionnel)
                            </label>
                            <div className="flex items-center gap-3 rounded-2xl border border-neutral-200 bg-[#FAF7F2] px-4 py-3.5 transition focus-within:border-[#E91E63] focus-within:bg-white focus-within:ring-4 focus-within:ring-[#E91E63]/10">
                              <Phone className="h-4 w-4 shrink-0 text-[#E91E63]" />
                              <input
                                id="auth-phone"
                                type="tel"
                                value={phone}
                                onChange={(e) => setPhone(e.target.value)}
                                placeholder="+229 XX XX XX XX"
                                className="w-full bg-transparent text-sm text-neutral-900 placeholder:text-neutral-400 focus:outline-none"
                              />
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>

                      <div>
                        <div className="mb-2 flex items-center justify-between">
                          <label
                            htmlFor="auth-password"
                            className="text-xs font-bold text-neutral-700"
                          >
                            Mot de passe
                          </label>
                        </div>
                        <div className="flex items-center gap-3 rounded-2xl border border-neutral-200 bg-[#FAF7F2] px-4 py-3.5 transition focus-within:border-[#E91E63] focus-within:bg-white focus-within:ring-4 focus-within:ring-[#E91E63]/10">
                          <Lock className="h-4 w-4 shrink-0 text-neutral-400" />
                          <input
                            id="auth-password"
                            type={showPassword ? 'text' : 'password'}
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            placeholder="••••••••"
                            className="w-full bg-transparent text-sm text-neutral-900 placeholder:text-neutral-400 focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => setShowPassword((prev) => !prev)}
                            aria-label={showPassword ? 'Masquer' : 'Afficher'}
                            className="text-neutral-400 transition hover:text-neutral-700"
                          >
                            {showPassword ? (
                              <EyeOff className="h-4 w-4" />
                            ) : (
                              <Eye className="h-4 w-4" />
                            )}
                          </button>
                        </div>
                      </div>

                      {mode === 'register' && (
                        <label className="flex cursor-pointer items-start gap-2.5 rounded-2xl border border-neutral-200 bg-[#FAF7F2] px-3.5 py-3 text-xs leading-relaxed text-neutral-700">
                          <input
                            type="checkbox"
                            checked={consentAccepted}
                            onChange={(e) => setConsentAccepted(e.target.checked)}
                            className="mt-0.5 h-4 w-4 shrink-0 accent-[#C2185B]"
                          />
                          <span>
                            J’accepte le traitement de mes données pour la gestion de mon compte conformément à la{' '}
                            <Link
                              href="/confidentialite"
                              className="font-semibold text-[#C2185B] underline underline-offset-2"
                            >
                              politique de confidentialité
                            </Link>{' '}
                            et aux{' '}
                            <Link
                              href="/cgv"
                              className="font-semibold text-[#C2185B] underline underline-offset-2"
                            >
                              CGV/CGU
                            </Link>
                            .
                          </span>
                        </label>
                      )}

                      {error && (
                        <motion.p
                          initial={{ opacity: 0, y: -6 }}
                          animate={{ opacity: 1, y: 0 }}
                          className="rounded-xl bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-600"
                        >
                          {error}
                        </motion.p>
                      )}

                      <button
                        type="submit"
                        className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#E91E63] py-4 text-xs font-extrabold tracking-wide text-white uppercase shadow-xl shadow-[#E91E63]/25 transition hover:bg-[#d81b60] active:scale-[0.98]"
                      >
                        <span>
                          {mode === 'login' ? 'Se connecter' : 'Recevoir mon code'}
                        </span>
                        <ArrowRight className="h-4 w-4" />
                      </button>

                      <div className="flex items-center justify-center gap-1.5 rounded-xl bg-[#FAF7F2] px-3 py-2.5 text-[11px] text-neutral-500">
                        <Sparkles className="h-3.5 w-3.5 shrink-0 text-[#E91E63]" />
                        <span>Connexion sécurisée · code de vérification par e-mail</span>
                      </div>

                      <div className="border-t border-neutral-100 pt-4 text-center">
                        <Link
                          href="/menu"
                          className="text-xs font-semibold text-neutral-500 transition hover:text-[#E91E63]"
                        >
                          Continuer sans compte (commande invitée) →
                        </Link>
                      </div>
                    </form>
                  </div>
                </motion.section>
              )}

              {/* STEP 4 — ENVOI DU CODE */}
              {step === 'sending' && (
                <motion.section
                  key="sending"
                  custom={direction}
                  variants={slideVariants}
                  initial="enter"
                  animate="center"
                  exit="exit"
                  className="rounded-[2.25rem] border border-neutral-200/70 bg-white px-8 py-14 shadow-2xl shadow-[#1C1412]/10"
                >
                  <SendingLoader
                    title="Envoi de votre code..."
                    subtitle={`Nous préparons un code à 6 chiffres pour ${email}.`}
                  />
                </motion.section>
              )}

              {/* STEP 5 — VÉRIFICATION OTP (SLOT MACHINE) */}
              {step === 'otp' && (
                <motion.section
                  key="otp"
                  custom={direction}
                  variants={slideVariants}
                  initial="enter"
                  animate="center"
                  exit="exit"
                  className="rounded-[2.25rem] border border-neutral-200/70 bg-white px-8 py-11 text-center shadow-2xl shadow-[#1C1412]/10 sm:px-10"
                >
                  <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-3xl bg-gradient-to-br from-[#6E1832] to-[#E91E63] text-white shadow-xl shadow-[#E91E63]/25">
                    <Mail className="h-7 w-7" />
                  </div>

                  <h2 className="mt-6 font-serif text-3xl font-bold text-[#1C1412]">
                    Vérifiez votre e-mail
                  </h2>
                  <p className="mt-2 text-sm text-neutral-500">
                    Entrez les 6 chiffres envoyés à{' '}
                    <span className="font-semibold text-[#1C1412]">{email}</span>
                  </p>

                  <form onSubmit={handleVerifyOtp} className="mt-8 space-y-6">
                    <OtpSlotInput value={otp} onChange={setOtp} />

                    {error && (
                      <p className="text-xs font-semibold text-red-600">{error}</p>
                    )}

                    <button
                      type="submit"
                      className="w-full rounded-full bg-[#E91E63] py-4 text-xs font-extrabold tracking-wide text-white uppercase shadow-xl shadow-[#E91E63]/25 transition hover:bg-[#d81b60] active:scale-[0.98]"
                    >
                      Valider le code
                    </button>

                    <div className="flex flex-col items-center gap-2 text-xs text-neutral-500">
                      {resendLeft > 0 ? (
                        <span>Renvoyer le code dans {resendLeft}s</span>
                      ) : (
                        <button
                          type="button"
                          onClick={handleResend}
                          className="font-bold text-[#E91E63] hover:underline"
                        >
                          Renvoyer un nouveau code
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => goToStep('form', -1)}
                        className="mt-1 text-xs font-semibold text-neutral-400 hover:text-neutral-700"
                      >
                        ← Modifier mon adresse e-mail
                      </button>
                    </div>
                  </form>
                </motion.section>
              )}

              {/* STEP 6 — VÉRIFICATION */}
              {step === 'checking' && (
                <motion.section
                  key="checking"
                  custom={direction}
                  variants={slideVariants}
                  initial="enter"
                  animate="center"
                  exit="exit"
                  className="rounded-[2.25rem] border border-neutral-200/70 bg-white px-8 py-14 shadow-2xl shadow-[#1C1412]/10"
                >
                  <SendingLoader
                    title="Vérification en cours"
                    subtitle="Un instant, nous validons votre code de sécurité."
                  />
                </motion.section>
              )}

              {/* STEP 7 — SUCCÈS */}
              {step === 'success' && (
                <motion.section
                  key="success"
                  custom={direction}
                  variants={slideVariants}
                  initial="enter"
                  animate="center"
                  exit="exit"
                  className="flex flex-col items-center rounded-[2.25rem] border border-neutral-200/70 bg-white px-8 py-12 text-center shadow-2xl shadow-[#1C1412]/10 sm:px-10"
                >
                  <motion.span
                    initial={{ scale: 0, rotate: -20 }}
                    animate={{ scale: 1, rotate: 0 }}
                    transition={{ type: 'spring', stiffness: 280, damping: 18 }}
                    className="flex h-20 w-20 items-center justify-center rounded-full bg-emerald-50 text-emerald-600 shadow-inner"
                  >
                    <CheckCircle2 className="h-11 w-11" />
                  </motion.span>
                  <h2 className="mt-6 font-serif text-3xl font-bold text-[#1C1412]">
                    {mode === 'login' ? 'Bienvenue !' : 'Compte créé !'}
                  </h2>
                  <p className="mt-3 max-w-sm text-sm leading-relaxed text-neutral-600">
                    Connexion sécurisée validée pour{' '}
                    <span className="font-semibold text-[#1C1412]">{email}</span>.
                  </p>
                  <div className="mt-8 flex w-full flex-col gap-3">
                    <Link
                      href="/menu"
                      className="w-full rounded-full bg-[#E91E63] py-4 text-center text-xs font-extrabold tracking-wide text-white uppercase shadow-xl shadow-[#E91E63]/25 transition hover:bg-[#d81b60]"
                    >
                      Découvrir la carte
                    </Link>
                    <Link
                      href="/profile"
                      className="w-full rounded-full border border-neutral-200 py-3.5 text-center text-xs font-bold text-neutral-700 transition hover:bg-neutral-50"
                    >
                      Aller à mon profil
                    </Link>
                  </div>
                </motion.section>
              )}
            </AnimatePresence>
          </div>
        </main>
      </div>
    </MotionConfig>
  );
}

function apiErrorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.code === 'AUTH_INVALID_CREDENTIALS') {
      return 'Adresse e-mail ou mot de passe incorrect.';
    }
    if (error.code === 'OTP_INVALID') {
      return 'Code invalide ou expiré. Demandez un nouveau code.';
    }
    if (error.code === 'CONFLICT') {
      return 'Un compte existe déjà avec cette adresse e-mail.';
    }
    return error.message;
  }
  return 'Le serveur est indisponible. Réessayez dans un instant.';
}
