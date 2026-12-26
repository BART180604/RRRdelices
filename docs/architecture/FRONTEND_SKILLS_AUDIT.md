# AUDIT DES SKILLS FRONTEND — Triple R Délices (LOT 0, révisé)

> Date : 2026-12-26 (révision documentaire du LOT 0)  
> Statut : **LOT 0 validé par le propriétaire ; aucun skill n’est activé automatiquement.**  
> Objectif : évaluer les skills « premium frontend » réellement disponibles, sans les installer ni les activer implicitement.  
> Classement : **VALIDÉ** (faits observés) / **RECOMMANDATION** (sélection proposée) / **À CONFIRMER** (choix du propriétaire).

## 1. Périmètre audité (faits observés)

### 1.1 Dans le dépôt (présent, revérifié lors de la révision)
- `agents/skills/audit-site-7-regles/` — **seul skill présent dans le repo**.
  - Fichiers relus : `SKILL.md` + 8 références (`1-haut-de-page.md` ... `7-vitesse-telephone.md`, `ecriture-claire.md`).
  - Nature : skill d'audit (méthode/rendu), pas un composant runtime.
- `references/` à la racine du projet **n'est pas vide** : 5 fichiers JPEG (`detail1.jpeg`, `detail2.jpeg`, `me.jpeg`, `WhatsApp Image 2026-12-26 at 10.37.57.jpeg`, `WhatsApp Image 2026-12-26 at 10.37.58.jpeg`). Leur provenance, droits d'usage et rôle (identité visuelle, photos, logo) sont **À CONFIRMER** ; aucun n'est utilisé ni traité comme donnée commerciale validée.

### 1.2 Référence externe fournie (audit initial ; non revérifié sur disque lors de la révision)
- Source : `https://github.com/Alexdesigner007/skills`. Lors de la mission initiale, un clone local existait à `/tmp/alexdesigner007-skills-audit` (commit `5c125f0` « Retire le skill billetterie-3d (demande d'Alexander) »). **Ce dossier n'est plus présent au moment de la révision** : les éléments ci-dessous sont conservés comme compte rendu de l'audit initial et ne constituent pas une installation ni une vérification actuelle.
- Licence observée alors : **MIT** (Copyright 2026 Tint Studio) — fichier `LICENSE` à la racine. Le README précisait : « Les skills effets-site-premium, boutons-site-premium, transitions-page-premium et preloaders-site-premium ne contiennent aucun code des dépôts qu'ils citent : chacun garde sa licence (MIT, ou licence gratuite de GSAP). »
- Skills alors présents (8) : `analyse-logo`, `audit-seo-7-points`, `audit-site-7-regles`, `boutons-site-premium`, `effets-site-premium`, `preloaders-site-premium`, `regle-60-30-10`, `transitions-page-premium`.
- **Le skill « billetterie 3D » n'est pas présent** (retiré, confirmé par le commit et l'absence de dossier).

### 1.3 Compatibilité OpenCode (fait observé)
- OpenCode charge des skills via fichiers `SKILL.md` (frontmatter `name`/`description`) et peut les invoquer via l'outil `skill`. Les skills listés par le système dans cette session incluent déjà des skills de design/GSAP/Three.js (ex. `gsap-*`, `threejs-*`, `ui-ux-pro-max`) — donc le mécanisme de skill est fonctionnel.
- Les skills Tint Studio suivent le même format (`SKILL.md` + `references/`). **Compatibilité de forme : oui.**
- **Activation** : un skill n'est « actif » que s'il est placé dans un emplacement chargé par OpenCode (ex. `.opencode/skills/` projet ou répertoire skills utilisateur) ou invoqué explicitement. La simple présence dans `agents/skills/` (ou anciennement `/tmp`) ne garantit pas son chargement automatique : lors de la session de révision, `audit-site-7-regles` **ne figure pas** dans la liste des skills disponibles de l'outil `skill` => à installer/relier volontairement, avec validation du propriétaire.

## 2. Évaluation par skill

| Skill (source) | Objectif | Intérêt pour Triple R Délices | Pertinence | Prérequis / dépendances | Risques | Utilisation recommandée |
|---|---|---|---|---|---|---|
| `audit-site-7-regles` (dans repo + repo externe) | Auditer un site local sur 7 règles conversion (clarté, action, preuves, mobile/vitesse...) ; produit score + 3 corrections | Très aligné : site resto = conversion (voir menu, commander/appeler/WhatsApp) | **Élevé** | Aucun runtime ; contenu/site à auditer (URL ou captures). Mode "code"/"texte"/"capture" | Aucun risque code. Peut pousser des changements contenu si mal cadré (ne pas inventer infos commerciales) | L'utiliser en **revue** des pages publiques (accueil, menu, commande) avant mise en prod. Ne pas l'appliquer avant d'avoir du contenu réel. |
| `regle-60-30-10` | Répartir couleurs (fond/contenu/accent), vérifier contrastes | Utile pour identité visuelle resto (sobre, appétissant, lisible mobile) | **Élevé** | Accès à une palette/capture/code. Script `contraste.py` inclus (Python) | Faible. Risque de dérive si palette inventée sans validation marque | L'utiliser au LOT 3/8 pour définir tokens couleur/CTA à partir du logo/couleurs réelles (quand fournis). |
| `analyse-logo` | Vérifier proportions/centrage/lisibilité mobile d'un logo horizontal | Pertinent dès que le logo réel est fourni (en-tête mobile) | **Moyen** | Fichier logo (SVG/PNG) ou mesures/capture | Faible ; ne pas "redessiner" la marque sans accord | Utiliser ponctuellement quand le logo est livré. Pas bloquant avant. |
| `audit-seo-7-points` | Audit SEO technique de base (title, meta, Hn, alt, structured data, sitemap, SSR) | Utile pour visibilité locale restaurant | **Moyen** | URL ou code + script `verifier.py` (Python). Nécessite site rendu | Script lit des pages (réseau) ; conclusions à vérifier. Ne promet pas de ranking | Lancer au LOT 8 / pré-prod sur pages publiques. |
| `effets-site-premium` | Ajouter 7 effets (parallaxe, reveal scroll, micro-anim, transitions sections...) via libs reconnues | Peut donner un rendu premium maîtrisé si **sobre** (hero, photos plats) | **Moyen** (à doser) | Next.js/React ou HTML. Peut impliquer GSAP/Motion/Lenis selon effet choisi. Mode dossier pour poser le code | **Perf mobile, accessibilité, surcharge visuelle**. Dépendances supplémentaires (GSAP/Motion/Lenis) à justifier. Conflits avec App Router/hydratation possibles | N'utiliser que 1-2 effets max (ex. reveal léger au scroll + micro-anim bouton CTA). Toujours respecter `prefers-reduced-motion`. Éviter parallaxe lourde sur mobile. |
| `boutons-site-premium` | 11 micro-interactions boutons (copié, loading->coche, hold-to-confirm...) | Quelques patterns utiles (état envoi commande, copier adresse/téléphone, confirmation) | **Moyen** | Next.js/React ou HTML. Selon bouton : Radix/Motion/MagicUI/canvas-confetti | Sur-animation, dépendances inutiles, incohérence UI. "Hold/glisser" inadapté hors cas critique | Choisir **au cas par cas** : `envoi->coche` (checkout), `copier` (adresse/tel) seulement. Éviter confetti/cœur/verre liquide pour un resto sobre. |
| `preloaders-site-premium` | Écrans de chargement/intro (rideau, zoom, etc.) | Faible pour un site de commande (le contenu doit arriver vite) | **Faible** | Next.js/HTML. SVG logo idéalement. JS/CSS | **Nuit au temps d'accès** (anti-conversion), perçu comme gadget, problème perf/LCP | **Éviter par défaut.** Si demandé, uniquement version courte (1,2s) sur accueil et jamais sur parcours commande. Préférer skeletons. |
| `transitions-page-premium` | Transitions entre pages (rideau, fondu, zoom...) | Faible à moyen ; risque sur perf/perception vitesse | **Faible** | Next.js App Router (View Transitions/React) ou swup/barba pour site classique ; complexité routing | Complexité App Router, bugs navigation, accessibilité, ralentit le parcours | **Éviter en v1.** Le site de commande doit être instantané. Réévaluer seulement après perf solide. |
| `billetterie-3d` (demandé à évaluer) | (non présent) | Aucun — retiré du repo source | **N/A (absent)** | N/A | N/A | Ne rien faire. Confirmer si le propriétaire voulait un autre skill 3D ; sinon hors sujet pour un restaurant. |

## 3. Mapping par catégorie demandée

- **Effets visuels premium** : `effets-site-premium` (Moyen, sobre) ; `preloaders-site-premium` (Faible) ; `transitions-page-premium` (Faible).
- **Boutons et interactions** : `boutons-site-premium` (Moyen, sélection stricte de 2-3 patterns).
- **Transitions entre pages** : `transitions-page-premium` (Faible en v1).
- **Écrans de chargement** : `preloaders-site-premium` (Faible ; préférer skeletons).
- **Gestion des couleurs et contrastes** : `regle-60-30-10` (Élevé) + compléments design tokens.
- **Analyse du logo** : `analyse-logo` (Moyen, quand logo fourni).
- **Audit de qualité du site** : `audit-site-7-regles` (Élevé) et `audit-seo-7-points` (Moyen).
- **Billetterie 3D** : absent du repo fourni (commit de retrait). Non pertinent pour Triple R Délices.

## 4. Recommandation d'usage (cohérence + perf)

1. **Adopter comme guides de revue (sans dépendance runtime)** : `audit-site-7-regles`, `regle-60-30-10`, `analyse-logo`, `audit-seo-7-points`.
2. **Utiliser avec parcimonie (code extrait/adapté, pas de copie aveugle)** : `effets-site-premium` (1-2 effets), `boutons-site-premium` (2 patterns max utiles).
3. **Ne pas intégrer en v1** : `preloaders-site-premium`, `transitions-page-premium`, billetterie 3D (absente).
4. **Règles obligatoires si effets** : `prefers-reduced-motion`, pas d'animation bloquante sur parcours commande, mesurer LCP/INP sur mobile, pas d'ajout de lib lourde sans justification (AGENTS §9).
5. **Licences/attribution** : conserver la mention MIT Tint Studio pour les skills copiés dans le repo ; respecter licences des dépôts cités (MIT/GSAP licence gratuite) si du code inspiré est intégré — documenter dans `docs/decisions/` et/ou NOTICE lors de l'intégration.

## 5. Comment les rendre utilisables dans OpenCode (proposition, sans action faite)

- Option A (recommandée) : copier uniquement les skills retenus dans `.opencode/skills/<nom>/` (projet) **après validation**, en gardant `LICENSE`/attribution.
- Option B : les laisser en référence externe et les consulter manuellement.
- **Aucune copie/modif globale faite.** Aucune installation de dépendance.

## 6. Décisions à valider

- **VALIDÉ (faits)** : seul `agents/skills/audit-site-7-regles` est présent dans le dépôt ; il n'est pas actif automatiquement dans la session de révision ; `references/` contient 5 JPEG à qualifier ; `billetterie-3d` est absente du pack externe.
- **RECOMMANDATION** : 4 skills de revue (`audit-site-7-regles`, `regle-60-30-10`, `analyse-logo`, `audit-seo-7-points`) + au plus 2 effets sobres ; interdiction des preloaders et transitions de page en v1 ; installation différée au LOT 3 avec attribution MIT.
- **À CONFIRMER** : liste définitive des skills à retenir, interdiction preloader/transition de page en v1, moment d'installation, emplacement cible (`.opencode/skills/` ou référence externe), et utilisation des 5 JPEG de `references/`.
