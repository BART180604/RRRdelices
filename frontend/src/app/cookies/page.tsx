import { LegalLayout } from '@/components/LegalLayout';

export default function CookiesPage() {
  return (
    <LegalLayout title="Politique cookies & outils tiers" updatedAt="[Date à compléter]">
      <section>
        <h2 className="text-base font-bold text-neutral-950">Audit des outils tiers</h2>
        <p className="mt-2">
          À la date actuelle, <strong>aucun traceur publicitaire, pixel social (Meta/TikTok) ni outil d’analyse tiers</strong> (Google Analytics, Hotjar, etc.) n’est installé sur le site. Seules les polices Google Fonts sont chargées via Next.js (`next/font/google`), ce qui limite les appels externes.
        </p>
      </section>

      <section>
        <h2 className="text-base font-bold text-neutral-950">Traceurs locaux utilisés</h2>
        <ul className="mt-2 list-disc space-y-1.5 pl-5">
          <li><strong>Panier & favoris</strong> (état local navigateur) : strictement nécessaire au fonctionnement de la commande.</li>
          <li><strong>`trd-cookie-consent`</strong> : mémorise votre choix dans le bandeau cookies.</li>
          <li><strong>`trd-theme`</strong> : mémorise votre préférence de thème clair ou sombre.</li>
          <li><strong>`trd-stock-alerts`</strong> : mémorise vos alertes de retour en disponibilité si vous les activez.</li>
        </ul>
      </section>

      <section>
        <h2 className="text-base font-bold text-neutral-950">Modifier ou supprimer vos choix</h2>
        <p className="mt-2">
          Vous pouvez effacer vos préférences et réafficher le bandeau cookies à tout moment depuis la page Confidentialité & RGPD (bouton de suppression des données locales).
        </p>
      </section>
    </LegalLayout>
  );
}
