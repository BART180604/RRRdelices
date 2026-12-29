'use client';

import { useEffect, useState } from 'react';
import { Award, ArrowDownLeft, ArrowUpRight, Loader2, Sparkles } from 'lucide-react';
import { fetchApi } from '@/lib/api';
import { formatXof } from '@/data/menu';

interface LoyaltyTransaction {
  id: string;
  orderId: string | null;
  type: string;
  pointsDelta: number;
  reason: string | null;
  createdAt: string;
}

interface LoyaltySummary {
  accountId: string;
  customerAccountId: string;
  balancePoints: number;
  redeemableValueXof: string;
  transactionCount: number;
  rulesConfigured: boolean;
  rules?: {
    xofPerPoint: number;
    rewardXofPerPoint: number;
    minRedeemPoints: number;
    minRedeemDiscountXof: number;
    creditTrigger: string;
  };
  transactions: LoyaltyTransaction[];
}

function txLabel(type: string): string {
  switch (type) {
    case 'EARN':
      return 'Points gagnés';
    case 'REDEEM':
      return 'Points utilisés';
    case 'REVERSE':
      return 'Points annulés';
    case 'ADJUST':
      return 'Ajustement';
    default:
      return type;
  }
}

export function ProfileLoyaltySection() {
  const [data, setData] = useState<LoyaltySummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void fetchApi<LoyaltySummary>('/me/loyalty', { method: 'GET' })
      .then((res) => {
        if (!cancelled) setData(res);
      })
      .catch(() => {
        if (!cancelled) setError('Impossible de charger votre solde fidélité.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (loading) {
    return (
      <section className="rounded-[2rem] border border-white/10 bg-white/[0.05] p-6 backdrop-blur-xl">
        <div className="flex items-center gap-2 text-xs text-white/60">
          <Loader2 className="h-4 w-4 animate-spin text-[#FFE0B8]" />
          <span>Chargement de votre espace fidélité…</span>
        </div>
      </section>
    );
  }

  if (error || !data) {
    return (
      <section className="rounded-[2rem] border border-white/10 bg-white/[0.05] p-6 text-xs text-white/65 backdrop-blur-xl">
        {error ?? 'Espace fidélité indisponible.'}
      </section>
    );
  }

  const totalEarned = data.transactions
    .filter((tx) => tx.pointsDelta > 0)
    .reduce((acc, tx) => acc + tx.pointsDelta, 0);

  return (
    <section className="rounded-[2rem] border border-[#FFE0B8]/20 bg-gradient-to-br from-[#FFE0B8]/[0.12] via-white/[0.05] to-transparent p-6 backdrop-blur-xl">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#FFE0B8]/20 text-[#FFE0B8]">
            <Award className="h-5 w-5" />
          </span>
          <div>
            <p className="text-[10px] font-bold tracking-[0.18em] text-[#FFE0B8] uppercase">
              Programme fidélité
            </p>
            <h2 className="font-serif text-xl font-semibold text-white">
              {data.balancePoints} point{data.balancePoints > 1 ? 's' : ''} disponible
              {data.balancePoints > 1 ? 's' : ''}
            </h2>
          </div>
        </div>

        <div className="text-right">
          <p className="text-[10px] font-semibold tracking-wide text-white/55 uppercase">
            Valeur estimée
          </p>
          <p className="text-lg font-extrabold text-[#FFE0B8]">
            {formatXof(BigInt(data.redeemableValueXof))}
          </p>
        </div>
      </div>

      {/* Stats row */}
      <div className="mt-4 flex flex-wrap items-center gap-4 text-xs text-white/70">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-white/[0.08] px-3 py-1">
          <Sparkles className="h-3 w-3 text-[#FFE0B8]" />
          Cumulés : <strong className="text-white">{totalEarned} pts</strong>
        </span>
        {data.rules && (
          <span className="text-white/60">
            {data.rules.xofPerPoint.toLocaleString('fr-FR')} francs CFA = 1 pt ·{' '}
            {data.rules.minRedeemPoints} pts ={' '}
            {data.rules.minRedeemDiscountXof.toLocaleString('fr-FR')} francs CFA
          </span>
        )}
      </div>

      {/* Recent movements */}
      <div className="mt-5 border-t border-white/10 pt-4">
        <p className="mb-2.5 text-[10px] font-bold tracking-[0.16em] text-white/50 uppercase">
          Historique des mouvements
        </p>

        {data.transactions.length === 0 ? (
          <p className="text-xs text-white/55">
            Aucun mouvement pour le moment. Vos points seront crédités automatiquement à
            chaque commande terminée et payée.
          </p>
        ) : (
          <ul className="divide-y divide-white/[0.07]">
            {data.transactions.slice(0, 6).map((tx) => {
              const isPositive = tx.pointsDelta >= 0;
              return (
                <li
                  key={tx.id}
                  className="flex items-center justify-between gap-3 py-2.5 text-xs"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${
                        isPositive
                          ? 'bg-emerald-500/20 text-emerald-300'
                          : 'bg-red-500/20 text-red-300'
                      }`}
                    >
                      {isPositive ? (
                        <ArrowDownLeft className="h-3.5 w-3.5" />
                      ) : (
                        <ArrowUpRight className="h-3.5 w-3.5" />
                      )}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-white">
                        {txLabel(tx.type)}
                      </p>
                      <p className="truncate text-[10px] text-white/50">
                        {tx.reason || 'Mouvement fidélité'} ·{' '}
                        {new Date(tx.createdAt).toLocaleDateString('fr-FR', {
                          timeZone: 'Africa/Porto-Novo',
                        })}
                      </p>
                    </div>
                  </div>
                  <span
                    className={`shrink-0 font-bold ${
                      isPositive ? 'text-emerald-300' : 'text-red-300'
                    }`}
                  >
                    {isPositive ? `+${tx.pointsDelta}` : tx.pointsDelta} pts
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}
