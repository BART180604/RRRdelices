'use client';

import { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Star, MessageSquare, X, Send, ChevronDown, ChevronUp, BadgeCheck, Loader2 } from 'lucide-react';
import { useToastStore } from '@/store/toast';
import { loadCustomerProfile } from '@/lib/customer-session';
import {
  createProductReview,
  fetchProductReviews,
  type ProductReviewItem,
} from '@/lib/reviews-api';
import type { MenuTheme } from '@/data/menu';

interface DishReviewsDrawerProps {
  itemId: string;
  itemName: string;
  theme: MenuTheme;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'CL';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

export function DishReviewsDrawer({ itemId, itemName, theme }: DishReviewsDrawerProps) {
  const pushToast = useToastStore((s) => s.push);

  const [open, setOpen] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const [reviews, setReviews] = useState<ProductReviewItem[]>([]);
  const [avgRating, setAvgRating] = useState<number | null>(null);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [rating, setRating] = useState(0);
  const [hoverRating, setHoverRating] = useState(0);
  const [author, setAuthor] = useState('');
  const [defaultAuthor, setDefaultAuthor] = useState('');
  const [comment, setComment] = useState('');

  // Pre-fill author name once when customer is authenticated (user can still edit or clear it)
  useEffect(() => {
    let cancelled = false;
    void loadCustomerProfile()
      .then((profile) => {
        if (cancelled || !profile?.fullName) return;
        setDefaultAuthor(profile.fullName);
        setAuthor((prev) => (prev === '' ? profile.fullName : prev));
      })
      .catch(() => {
        // Ignore if guest / not authenticated
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const loadReviews = useCallback(async () => {
    if (!itemId) return;
    try {
      setLoading(true);
      const data = await fetchProductReviews(itemId);
      setReviews(data.reviews);
      setAvgRating(data.averageRating);
      setTotalCount(data.totalCount);
    } catch {
      // Keep UI quiet on background badge fetch errors
    } finally {
      setLoading(false);
    }
  }, [itemId]);

  useEffect(() => {
    void loadReviews();
  }, [loadReviews]);

  const visibleReviews = showAll ? reviews : reviews.slice(0, 2);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (rating === 0) {
      pushToast({
        tone: 'warning',
        title: 'Choisissez une note',
        description: 'Sélectionnez entre 1 et 5 étoiles avant d’envoyer.',
      });
      return;
    }
    const cleanComment = comment.trim();
    if (cleanComment.length < 2) {
      pushToast({
        tone: 'warning',
        title: 'Ajoutez un commentaire',
        description: 'Partagez brièvement votre avis sur ce plat.',
      });
      return;
    }

    try {
      setSubmitting(true);
      const created = await createProductReview(itemId, {
        rating,
        comment: cleanComment,
        ...(author.trim() ? { authorName: author.trim() } : {}),
      });

      const nextReviews = [created, ...reviews];
      setReviews(nextReviews);
      const nextCount = totalCount + 1;
      setTotalCount(nextCount);
      const sum = nextReviews.reduce((acc, r) => acc + r.rating, 0);
      setAvgRating(Number((sum / nextReviews.length).toFixed(1)));

      setRating(0);
      setHoverRating(0);
      setAuthor(defaultAuthor);
      setComment('');
      pushToast({
        tone: 'success',
        title: 'Avis publié',
        description: `Merci pour votre note sur ${itemName}.`,
      });
    } catch (err: unknown) {
      pushToast({
        tone: 'warning',
        title: 'Publication impossible',
        description:
          err instanceof Error
            ? err.message
            : 'Une erreur est survenue lors de l’envoi de votre avis.',
      });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      {/* Discreet glassmorphic trigger pill — never clutters the menu */}
      <button
        type="button"
        onClick={() => {
          setOpen(true);
          void loadReviews();
        }}
        className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/10 px-3.5 py-1.5 text-xs font-semibold text-white backdrop-blur-md transition hover:bg-white/20"
        aria-label={`Ouvrir les avis pour ${itemName}`}
      >
        <MessageSquare className="h-3.5 w-3.5" style={{ color: theme.accent }} />
        {avgRating !== null ? (
          <>
            <span className="inline-flex items-center gap-1">
              <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
              {avgRating.toFixed(1)}
            </span>
            <span className="text-white/70">({totalCount})</span>
          </>
        ) : (
          <span>Avis · Noter</span>
        )}
      </button>

      {/* Stacked / collapsible glassmorphic popup */}
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[75] flex items-end justify-end bg-black/35 p-4 backdrop-blur-[2px] sm:items-end sm:p-6"
            onClick={() => setOpen(false)}
          >
            <motion.aside
              initial={{ opacity: 0, y: 28, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 24, scale: 0.96 }}
              transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
              onClick={(e) => e.stopPropagation()}
              role="dialog"
              aria-modal="true"
              aria-label={`Avis clients — ${itemName}`}
              className="w-full max-w-sm overflow-hidden rounded-3xl border p-5 text-white shadow-2xl backdrop-blur-2xl"
              style={{
                backgroundColor: theme.glassBg,
                borderColor: theme.glassBorder,
              }}
            >
              {/* Header */}
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[10px] font-bold tracking-[0.18em] text-white/70 uppercase">
                    Avis clients{totalCount > 0 ? ` · ${totalCount}` : ''}
                  </p>
                  <h3 className="mt-0.5 font-serif text-xl font-bold leading-snug text-white">
                    {itemName}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Fermer les avis"
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/10 text-white transition hover:bg-white/20"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* Stacked collapsible reviews */}
              <div className="mt-4 max-h-56 space-y-2.5 overflow-y-auto pr-1">
                {loading && reviews.length === 0 ? (
                  <div className="flex items-center justify-center gap-2 py-6 text-xs text-white/70">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Chargement des avis…</span>
                  </div>
                ) : reviews.length === 0 ? (
                  <p className="rounded-2xl border border-white/15 bg-white/5 px-4 py-4 text-center text-xs text-white/75">
                    Aucun avis pour l’instant. Soyez le premier à noter ce plat.
                  </p>
                ) : (
                  <AnimatePresence initial={false}>
                    {visibleReviews.map((rev, idx) => (
                      <motion.div
                        key={rev.id}
                        layout
                        initial={{ opacity: 0, y: 10 }}
                        animate={{
                          opacity: 1,
                          y: 0,
                          scale: !showAll && idx > 0 ? 0.985 : 1,
                        }}
                        exit={{ opacity: 0, height: 0 }}
                        transition={{ duration: 0.22 }}
                        className="flex items-start gap-3 rounded-2xl border border-white/15 bg-white/10 p-3 backdrop-blur-md"
                      >
                        <span
                          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-extrabold"
                          style={{
                            backgroundColor: theme.accent,
                            color: theme.accentText,
                          }}
                        >
                          {getInitials(rev.authorName)}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <p className="inline-flex min-w-0 items-center gap-1 truncate text-xs font-bold text-white">
                              <span className="truncate">{rev.authorName}</span>
                              {rev.isVerifiedCustomer && (
                                <BadgeCheck
                                  className="h-3.5 w-3.5 shrink-0 text-emerald-300"
                                  aria-label="Client connecté"
                                />
                              )}
                            </p>
                            <span className="inline-flex shrink-0 items-center gap-0.5 text-[11px] font-bold text-amber-300">
                              <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                              {rev.rating}
                            </span>
                          </div>
                          <p className="mt-1 text-xs leading-relaxed text-white/85">
                            {rev.comment}
                          </p>
                        </div>
                      </motion.div>
                    ))}
                  </AnimatePresence>
                )}
              </div>

              {reviews.length > 2 && (
                <button
                  type="button"
                  onClick={() => setShowAll((v) => !v)}
                  className="mt-2.5 inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-white/10 py-1.5 text-[11px] font-semibold text-white/90 transition hover:bg-white/20"
                >
                  {showAll ? (
                    <>
                      <ChevronUp className="h-3.5 w-3.5" />
                      <span>Réduire les avis</span>
                    </>
                  ) : (
                    <>
                      <ChevronDown className="h-3.5 w-3.5" />
                      <span>Voir les {reviews.length} avis</span>
                    </>
                  )}
                </button>
              )}

              {/* Leave a rating + comment form */}
              <form
                onSubmit={(e) => void handleSubmit(e)}
                className="mt-4 space-y-3 border-t border-white/15 pt-4"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-white/85">Votre note</span>
                  <div className="flex items-center gap-1" role="radiogroup" aria-label="Note en étoiles">
                    {[1, 2, 3, 4, 5].map((star) => {
                      const active = star <= (hoverRating || rating);
                      return (
                        <button
                          key={star}
                          type="button"
                          onMouseEnter={() => setHoverRating(star)}
                          onMouseLeave={() => setHoverRating(0)}
                          onClick={() => setRating(star)}
                          aria-label={`${star} étoile${star > 1 ? 's' : ''}`}
                          className="p-0.5 transition-transform hover:scale-115"
                        >
                          <Star
                            className={`h-5 w-5 transition-colors ${
                              active
                                ? 'fill-amber-400 text-amber-400'
                                : 'text-white/40'
                            }`}
                          />
                        </button>
                      );
                    })}
                  </div>
                </div>

                <input
                  type="text"
                  value={author}
                  onChange={(e) => setAuthor(e.target.value)}
                  placeholder="Votre prénom (optionnel)"
                  className="w-full rounded-xl border border-white/20 bg-white/10 px-3 py-2 text-xs text-white placeholder:text-white/60 focus:border-white/50 focus:outline-none"
                />

                <textarea
                  rows={2}
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="Votre avis sur ce plat..."
                  className="w-full resize-none rounded-xl border border-white/20 bg-white/10 px-3 py-2 text-xs text-white placeholder:text-white/60 focus:border-white/50 focus:outline-none"
                />

                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-full py-2.5 text-xs font-extrabold tracking-wide uppercase transition hover:opacity-95 active:scale-[0.98] disabled:opacity-60"
                  style={{
                    backgroundColor: theme.accent,
                    color: theme.accentText,
                  }}
                >
                  {submitting ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Send className="h-3.5 w-3.5" />
                  )}
                  <span>{submitting ? 'Publication…' : 'Publier mon avis'}</span>
                </button>
              </form>
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
