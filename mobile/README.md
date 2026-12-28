# Triple R · Opérations

Application Flutter Android réservée au personnel autorisé. Elle utilise les
routes staff du backend et conserve les jetons d'accès et de renouvellement
dans `flutter_secure_storage`; le mot de passe n'est jamais enregistré.

## Développement

Depuis `mobile/`, récupérer les dépendances puis lancer l'application :

```sh
flutter pub get
flutter run --dart-define=API_BASE_URL=http://10.0.2.2:3000
```

`10.0.2.2` désigne la machine hôte depuis l'émulateur Android. Pour un téléphone
physique, fournir l'adresse du backend joignable depuis l'appareil :

```sh
flutter run --dart-define=API_BASE_URL=http://192.168.1.10:3000
```

Le manifeste Android n'autorise le trafic HTTP non chiffré que pour la
configuration de débogage. Utiliser uniquement un réseau de développement de
confiance et ne jamais envoyer d'identifiants sur un réseau public en HTTP.

## Production

Configurer une URL `https://` avec `--dart-define=API_BASE_URL=...` et signer
l'application avec une clé de publication gérée hors du dépôt. Le manifeste
de production refuse HTTP en clair et désactive la sauvegarde Android afin de
ne pas inclure les données de session. Ne pas publier une version de production
signée avec la clé de débogage.

## Vérification

```sh
dart format lib test
flutter analyze
flutter test
flutter build apk --release --dart-define=API_BASE_URL=https://api.example.com
```

Le lancement sur téléphone Android physique doit également être vérifié avant
la diffusion. Aucun secret ni mot de passe ne doit être ajouté aux options
`--dart-define` ou aux journaux.

## Opérations

La fiche commande expose le ledger append-only (tentative, résultat manuel,
remboursements partiels) selon les permissions `payments:*`. Une confirmation
demande une preuve textuelle vérifiée; aucune API FedaPay/KkiPay n'est appelée.
Le tableau Livraisons et les mises à jour de statut utilisent les routes
`deliveries:*`; le personnel peut explicitement s'affecter une livraison.

La saisie des invendus/pertes (`WasteRecord`) utilise un nombre entier
d'articles/portions et les motifs `SPOILAGE`, `UNSOLD`, `PREPARATION_ERROR`,
`DAMAGED`, `QUALITY_ISSUE` ou `OTHER`; une précision est facultative.
L'enregistrement est idempotent et audité. Cette saisie ne modifie pas les
stocks.
