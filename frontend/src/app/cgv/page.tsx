import { LegalLayout } from '@/components/LegalLayout';

export default function CgvPage() {
  return (
    <LegalLayout
      title="Conditions générales (CGV / CGU)"
      updatedAt="[Date à compléter]"
    >
      <section>
        <h2 className="text-base font-bold text-neutral-950">Objet</h2>
        <p className="mt-2">
          Les présentes conditions encadrent la consultation du site Triple R Délices et la passation de commandes de plats et boissons sur place, à emporter ou en livraison. Les prix affichés actuellement sont des valeurs de démonstration en francs CFA.
        </p>
      </section>

      <section>
        <h2 className="text-base font-bold text-neutral-950">Commande et validation des prix</h2>
        <p className="mt-2">
          Le montant définitif d’une commande est recalculé et confirmé côté serveur lors de son enregistrement. Aucun frais caché n’est ajouté après validation.
        </p>
      </section>

      <section>
        <h2 className="text-base font-bold text-neutral-950">Droit de rétractation et annulation</h2>
        <p className="mt-2">
          Conformément aux règles applicables aux denrées alimentaires périssables et préparées à la commande, le droit de rétractation ne s’applique pas une fois la préparation lancée. Vous pouvez demander l’annulation avant le début de la préparation en contactant le restaurant [numéro à compléter].
        </p>
      </section>

      <section>
        <h2 className="text-base font-bold text-neutral-950">Réclamations</h2>
        <p className="mt-2">
          Pour toute réclamation liée à une commande, contactez-nous directement par téléphone ou par e-mail à [adresse@domaine.com].
        </p>
      </section>
    </LegalLayout>
  );
}
