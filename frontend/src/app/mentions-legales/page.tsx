import { LegalLayout } from '@/components/LegalLayout';

export default function MentionsLegalesPage() {
  return (
    <LegalLayout title="Mentions légales" updatedAt="[Date à compléter]">
      <section>
        <h2 className="text-base font-bold text-neutral-950">Éditeur du site</h2>
        <p className="mt-2">
          <strong>Triple R Délices</strong> — [Forme juridique et raison sociale à compléter].
          <br />
          Adresse : [Adresse complète, Ville, Bénin].
          <br />
          Téléphone : [+229 XX XX XX XX].
          <br />
          Contact : [adresse@domaine.com].
          <br />
          Numéro d’immatriculation (RCCM / IFU) : [À compléter].
        </p>
      </section>

      <section>
        <h2 className="text-base font-bold text-neutral-950">Direction de la publication</h2>
        <p className="mt-2">[Nom du responsable légal à compléter].</p>
      </section>

      <section>
        <h2 className="text-base font-bold text-neutral-950">Hébergement</h2>
        <p className="mt-2">
          [Nom, adresse et contact de l’hébergeur web à compléter avant mise en production].
        </p>
      </section>

      <section>
        <h2 className="text-base font-bold text-neutral-950">Propriété intellectuelle</h2>
        <p className="mt-2">
          Les textes, logos, visuels et éléments graphiques présents sur le site sont la propriété exclusive de Triple R Délices ou utilisés avec l’autorisation de leurs titulaires.
        </p>
      </section>
    </LegalLayout>
  );
}
