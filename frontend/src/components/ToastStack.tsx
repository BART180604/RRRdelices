'use client';

import { AnimatePresence, motion } from 'framer-motion';
import { X, CheckCircle2, Info, AlertTriangle } from 'lucide-react';
import { useToastStore } from '@/store/toast';

export function ToastStack() {
  const toasts = useToastStore((s) => s.toasts);
  const dismiss = useToastStore((s) => s.dismiss);

  return (
    <div
      aria-live="polite"
      aria-atomic="false"
      className="pointer-events-none fixed right-4 top-20 z-[80] flex w-full max-w-xs flex-col gap-2.5 sm:right-6"
    >
      <AnimatePresence initial={false}>
        {toasts.map((toast, idx) => {
          const Icon =
            toast.tone === 'success'
              ? CheckCircle2
              : toast.tone === 'warning'
                ? AlertTriangle
                : Info;
          const iconColor =
            toast.tone === 'success'
              ? 'text-emerald-600'
              : toast.tone === 'warning'
                ? 'text-amber-600'
                : 'text-[#C2185B]';

          return (
            <motion.div
              key={toast.id}
              layout
              initial={{ opacity: 0, y: -16, scale: 0.94 }}
              animate={{
                opacity: 1,
                y: 0,
                scale: 1 - idx * 0.025,
              }}
              exit={{ opacity: 0, x: 40, scale: 0.92 }}
              transition={{ type: 'spring', stiffness: 380, damping: 28 }}
              role="status"
              className="pointer-events-auto flex items-start gap-3 rounded-2xl border border-neutral-200 bg-white p-3.5 text-neutral-900 shadow-xl shadow-black/15"
            >
              <Icon className={`mt-0.5 h-5 w-5 shrink-0 ${iconColor}`} />
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold text-neutral-900">{toast.title}</p>
                {toast.description && (
                  <p className="mt-0.5 text-[11px] leading-snug text-neutral-600">
                    {toast.description}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => dismiss(toast.id)}
                aria-label="Fermer la notification"
                className="rounded-full p-1 text-neutral-500 transition hover:bg-neutral-100 hover:text-neutral-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C2185B]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
