"use client";

import { LegalLayout } from "@/components/LegalLayout";
import { HoldToConfirmButton } from "@/components/ProInteractions";
import { useCartStore } from "@/store/cart";
import { useFavoritesStore } from "@/store/favorites";
import { useToastStore } from "@/store/toast";

export default function ConfidentialitePage() {
  const clearCart = useCartStore((s) => s.clear);
  const toggleFavorite = useFavoritesStore((s) => s.toggleFavorite);
  const favIds = useFavoritesStore((s) => s.ids);
  const pushToast = useToastStore((s) => s.push);

  function handleEraseLocalData() {
    clearCart();
    favIds.forEach((id) => toggleFavorite(id));
    try {
      window.localStorage.removeItem("trd-cookie-consent");
      window.localStorage.removeItem("trd-theme");
      window.localStorage.removeItem("trd-stock-alerts");
    } catch {
      /* stockage indisponible */
    }
    pushToast({
      tone: "success",
      title: "Données locales supprimées",
      description:
        "Panier, favoris, alertes et préférences enregistrés sur cet appareil ont été effacés.",
    });
  }

  return (
    <LegalLayout title="Confidentialité & RGPD" updatedAt="[Date à compléter]">
      <section>
        <h2 className="text-base font-bold text-neutral-950">
          Principe de minimisation
        </h2>
        <p className="mt-2">
          Triple R Délices collecte uniquement les informations strictement
          nécessaires à la préparation, au suivi et à la livraison de votre
          commande. La commande invitée est possible sans création de compte.
        </p>
      </section>

      <section>
        <h2 className="text-base font-bold text-neutral-950">
          Données conservées dans le navigateur
        </h2>
        <p className="mt-2">
          Votre panier, vos favoris, votre choix de thème et vos préférences
          cookies peuvent être conservés localement sur cet appareil.
        </p>
      </section>

      <section>
        <h2 className="text-base font-bold text-neutral-950">
          Photos publiques du catalogue
        </h2>
        <p className="mt-2">
          Lorsqu’elle est activée, l’administration transmet les photos des
          produits à Cloudinary pour leur hébergement et leur diffusion. Le
          compte est configuré pour le centre de données européen et Cloudinary
          intervient selon l’accord de traitement applicable. Les photos du
          catalogue sont publiques et accessibles par leur URL ; les requêtes de
          consultation peuvent transmettre à Cloudinary des données techniques,
          comme l’adresse IP.
        </p>
        <p className="mt-2">
          Seules des photos de produits pour lesquelles Triple R Délices détient
          les droits nécessaires doivent être envoyées. N’envoyez aucune photo
          de client, de document, de visage identifiable ou contenant d’autres
          données personnelles. Les fichiers sont vérifiés, leurs métadonnées
          intégrées sont retirées et les images sont redimensionnées avant leur
          diffusion.
        </p>
      </section>

      <section>
        <h2 className="text-base font-bold text-neutral-950">Vos droits</h2>
        <p className="mt-2">
          Vous disposez d’un droit d’accès, de rectification, de portabilité et
          d’effacement de vos données personnelles. Pour exercer ces droits sur
          un compte serveur (dès l’activation du LOT 2) :
          [contact-confidentialite@domaine.com].
        </p>
      </section>

      <section className="rounded-2xl border border-red-200 bg-red-50/70 p-5">
        <h2 className="text-base font-bold text-neutral-950">
          Supprimer mes données de cet appareil
        </h2>
        <p className="mt-1.5 text-xs text-neutral-700">
          Maintenez le bouton ci-dessous pour effacer immédiatement votre
          panier, vos favoris, vos alertes de disponibilité et vos préférences
          locales.
        </p>
        <div className="mt-4">
          <HoldToConfirmButton
            label="Maintenir pour supprimer mes données"
            holdingLabel="Suppression en cours..."
            onConfirm={handleEraseLocalData}
            className="border-red-600 bg-white text-red-700 hover:bg-red-50"
          />
        </div>
      </section>
    </LegalLayout>
  );
}
