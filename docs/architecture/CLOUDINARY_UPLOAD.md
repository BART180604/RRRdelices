# Images du catalogue avec Cloudinary

## Configuration du compte

- Utiliser le compte Cloudinary configuré pour le centre de données UE et conserver l'accord de traitement des données applicable au compte. Le centre UE est une fonctionnalité Enterprise à faire activer dans le compte ; une URL d'API européenne dans le code ne change pas la région d'un compte provisionné aux États-Unis.
- Copier `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY` et `CLOUDINARY_API_SECRET` depuis la console dans le `.env` local ou dans le gestionnaire de secrets du déploiement. Les trois valeurs doivent être présentes ensemble.
- Le secret est consommé uniquement par le backend. Ne pas créer de variable `NEXT_PUBLIC_CLOUDINARY_API_SECRET`, ne pas inclure `CLOUDINARY_URL` dans le bundle frontend et ne pas envoyer de secrets dans les journaux ou les tickets.
- Le backend utilise `https://api-eu.cloudinary.com`. Sans les trois identifiants, le processus démarre mais l'endpoint d'upload renvoie `503`; l'exemple `.env` ne contient pas de fausses clés utilisables.

## Politique d'upload

- `POST /admin/media/images` est réservé au personnel possédant `catalog:write`, vérifie l'origine autorisée et limite le débit.
- Le navigateur refuse les fichiers vides, les types autres que JPEG/PNG/WebP et les fichiers de plus de 5 MiB. Le backend applique à nouveau ces contrôles ; `@fastify/multipart` bloque le flux au-delà de 5 MiB avant tout appel à Cloudinary, puis `file-type` vérifie la signature réelle du fichier contre son type MIME déclaré.
- Le serveur transmet les octets via le SDK Cloudinary. Le navigateur ne contacte pas Cloudinary directement et ne reçoit ni clé API ni secret. Les noms d'origine ne sont pas conservés ; l'ID public est généré aléatoirement.
- Seules les photos publiques de produits sont acceptées. L'appel doit confirmer les droits d'utilisation et l'absence de données personnelles. Cette attestation ne remplace pas la vérification humaine des droits et du contenu.
- La transformation d'entrée limite les dimensions à 2400 × 2400, convertit en WebP et retire les profils/métadonnées incorporés avant stockage. L'original n'est pas conservé par cette transformation.
- Cloudinary rend les images téléversées publiques par défaut. Ne pas utiliser cette route pour les reçus, les documents de clients, les portraits, les justificatifs ou tout contenu privé/sensible.

Un preset Cloudinary ne fixe pas de limite de taille par fichier selon la [documentation des presets](https://cloudinary.com/documentation/upload_presets). C'est pourquoi la limite ferme est imposée dans le flux backend avant l'envoi au fournisseur, plutôt que de s'en remettre au contrôle navigateur.

## Portée et prérequis de mise en production

Cette étape fournit la configuration et le point d'upload, mais n'ajoute pas encore d'interface d'administration, d'association de l'asset à un produit ni de suppression depuis le catalogue. Les assets créés doivent être gérés dans la console Cloudinary jusqu'à l'ajout de ce cycle de vie.

La page de confidentialité décrit le transfert vers Cloudinary et le caractère public des images. Avant la mise en production, le responsable du traitement doit encore valider les mentions légales complètes (identité/contact du responsable, durée de conservation et procédure d'exercice des droits) avec les conseils appropriés. Cette implémentation réduit les risques techniques ; elle ne constitue pas un avis juridique ni une garantie générale de conformité.
