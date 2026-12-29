# Cahier des charges — Application de l'AEERS, amicale de Sokone (PWA)

> Document destiné à l'assistant de code (Codex). La **base de données Supabase est déjà créée et sécurisée** (tables, règles d'accès par rôle, stockage). Le travail consiste à construire l'**interface** et à la brancher dessus. Ne pas recréer ni modifier le schéma. Si un besoin semble nécessiter un changement de base, le signaler au lieu de le contourner.

## 1. Objectif

Application installable (PWA, Android et iPhone) pour l'amicale des étudiants de Sokone : inscription des membres, validation par le bureau, carte membre, suivi des cotisations mensuelles, suivi des dépenses, tableau de bord. Interface **entièrement en français**, pensée **mobile d'abord**, légère (connexions faibles au Sénégal).

## 1 bis. Identité visuelle et logo

- Nom officiel : **Association des Élèves et Étudiants Ressortissants de Sokone (AEERS)**, appelée « l'amicale » dans l'équipe. Nom affiché dans l'application : **AEERS**.
- Le **logo** (disque avec toque, parchemin et lauriers, texte « AEERS ») est fourni dans le dossier `logo-aeers/` : `logo-aeers.png` (1024 px, fond transparent), `logo-aeers-512.png`, `icon-192.png`, `icon-512.png`, `icon-maskable-512.png`, `apple-touch-icon.png`, `favicon.ico`, `favicon-32.png`, `favicon-48.png`. Copier ce qu'il faut dans `public/` et ne pas redessiner ni déformer le logo.
- Le logo apparaît **partout** : écran de connexion (grand, centré), écrans d'inscription, d'attente et de refus (en-tête), barre du haut de toute l'application, **carte membre** (voir 8.2), écran de chargement, icônes de l'application (PWA), favicon, onglet du navigateur.
- Le fichier d'origine est petit (environ 270 px). Ne jamais l'afficher au-delà de sa taille utile à l'écran sans le signaler ; un fichier de meilleure qualité pourra le remplacer plus tard sans changer le code (même nom de fichier).

## 1 ter. Direction visuelle (design de l'application)

Références à placer dans le dépôt, dossier `docs/` : `maquette-app.jpeg` (inspiration de l'interface) et `maquette-carte.jpeg` (modèle de la carte membre). Elles servent de **modèle de mise en page**, pas de contenu à copier : ne pas reprendre les textes, photos ni la marque de l'exemple.

- **Couleurs : bleu et blanc** (comme la carte), pas de vert. Bleu marine `#0B2A6F` pour les titres et les barres, bleu vif `#1E88E5` pour les accents et boutons, fond blanc ou gris très clair, texte sombre. Une seule couleur d'accent par écran.
- **Style** inspiré de la maquette : en-tête avec le logo AEERS et une cloche ; grande **carte d'accueil bleue** en dégradé (solde de l'AEERS, nombre de membres) ; **grille de raccourcis** avec icônes dans des carrés arrondis (Ma carte, Dépenses, Tableau de bord…) ; **cartes blanches** aux coins très arrondis avec ombre douce pour les listes (dernières dépenses, membres) ; **barre d'onglets en bas** avec icônes et libellés.
- **Onglets du bas des membres (4)** : Accueil, Dépenses, Ma carte, Profil. Les espaces **Trésorerie** (trésorier) et **Bureau** (président, adjoint) s'ouvrent depuis une grande carte d'accès sur l'Accueil et depuis le menu du Profil ; la liste des membres n'est accessible que dans ces espaces selon le rôle.
- **Écran Profil** à la manière de la maquette : photo ronde, nom, badge du rôle, puis une liste (Mes informations, Ma carte, Aide, Se déconnecter).
- Police sans empattement lisible (par exemple Inter ou Poppins, hébergée avec l'application, pas depuis un CDN externe), grands boutons, bonnes marges, icônes cohérentes (Lucide).
- Pas de photos d'illustration : le logo AEERS, des silhouettes SVG (baobab, village de Sokone) et des dégradés suffisent. Éviter tout design qui ressemble à un modèle générique par défaut.
- Écrans de connexion, d'inscription, d'attente et de refus : logo AEERS en grand, fond blanc avec une vague bleue, un seul bouton principal.

## 2. Technologies

- React + Vite + TypeScript, Tailwind CSS, React Router
- `@supabase/supabase-js` pour la connexion, les données et les fichiers
- `vite-plugin-pwa` pour l'installation sur l'écran d'accueil
- Hébergement : Vercel (gratuit)
- Génération de la carte membre en image/PDF côté navigateur (par exemple `html-to-image` et `jspdf`)
- Graphiques du tableau de bord : `recharts`

## 3. Configuration Supabase

Variables d'environnement (fichier `.env`, à ne **jamais** commiter ; ajouter aussi `.env.example`) :

```
VITE_SUPABASE_URL=https://auknclripjxctymhvhge.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_YdG4nh-XHs82CokVHnr6-w_oxVXYv1A
```

Règles impératives :
- Utiliser **uniquement** la clé publique ci-dessus. **Ne jamais utiliser ni demander la clé `service_role`/secrète** dans l'application.
- La sécurité est assurée par la base (RLS). L'interface masque les écrans selon le rôle pour le confort, mais ne doit jamais être la seule protection.
- Générer les types TypeScript : `npx supabase gen types typescript --project-id auknclripjxctymhvhge > src/types/database.ts`.

## 4. Connexion (Auth)

- Connexion **uniquement avec Google** : bouton « Continuer avec Google » (`supabase.auth.signInWithOAuth({ provider: 'google' })`, avec `redirectTo` vers l'adresse du site). Aucun mot de passe, aucun email à envoyer, aucun SMTP.
- L'adresse email vient du compte Google (vérifiée par Google) : l'utiliser telle quelle dans `membres.email` (la base impose qu'elle soit égale à l'email de la session).
- Ne proposer ni inscription par email/mot de passe, ni lien magique, ni code par email.
- **Point d'attention iPhone** : sur une application installée sur l'écran d'accueil (PWA), la connexion Google peut se comporter différemment de Safari (ouverture dans une fenêtre intégrée, retour à l'app, session). Tester **très tôt** sur un vrai iPhone, application installée, et signaler tout problème au lieu de le contourner. Prévoir un écran d'aide clair si la connexion échoue (« Ouvre le lien dans Safari »).
- Après connexion, lire la ligne `membres` de l'utilisateur (`id = auth.uid()`) pour décider de l'écran :
  - aucune ligne → formulaire d'inscription
  - `statut = 'en_attente'` → écran « Ton inscription est en attente de validation »
  - `statut = 'refuse'` → écran « Inscription refusée, contacte le bureau » (déconnexion possible)
  - `statut = 'valide'` → application, selon le rôle

## 5. Rôles

Valeurs de `membres.role` : `membre`, `president`, `adjoint`, `tresorier`, `secretaire`. Le secrétaire a pour l'instant les mêmes droits qu'un membre.

| Action | Membre / Secrétaire | Trésorier | Adjoint | Président |
|---|---|---|---|---|
| Voir sa fiche, sa carte, modifier son profil | oui | oui | oui | oui |
| Voir le nombre de membres | oui | oui | oui | oui |
| Voir la liste des membres (prénoms, noms) | non | oui | oui | oui |
| Voir les fiches complètes des membres | non | non | oui | oui |
| Voir les dépenses, le tableau de bord, le solde | oui | oui | oui | oui |
| Voir qui a payé / qui doit de l'argent | **non** | oui | oui (lecture) | oui (lecture) |
| Ajouter/modifier cotisations, dépenses, montant mensuel | non | **oui** | non | non |
| Voir l'historique des modifications | non | oui | oui | oui |
| Voir téléphones des membres et infos des tuteurs | non | **non** | oui | oui |
| Valider / refuser une inscription | non | non | oui | oui |
| Changer les rôles (adjoint, trésorier, secrétaire, membre) | non | non | non | **oui** |
| Supprimer un membre | non | non | seulement les simples membres | tous sauf un président |

Cas particuliers :
- **Le rôle `president` ne se donne ni ne se retire depuis l'application** (seul l'administrateur technique le fait dans Supabase). Ne jamais proposer « président » dans le sélecteur de rôle, et masquer toute action sur un président.
- Personne ne peut se supprimer soi-même.
- Si la base refuse une action (erreur RLS ou message d'exception), afficher un message clair en français, sans afficher l'erreur technique brute.

## 6. Modèle de données (déjà en place, schéma `public`)

Montants en **FCFA, nombres entiers**. Les mois sont stockés comme une **date au 1er du mois** (ex. `2027-03-01`).

**`membres`** : `id` (= `auth.users.id`), `email`, `nom`, `prenom`, `telephone`, `photo_path`, `situation` (`eleve`|`etudiant`), `etablissement`, `filiere`, `localite` (informations de la carte membre, `null` tant qu'elles ne sont pas saisies), `statut` (`en_attente`|`valide`|`refuse`), `role`, `numero_membre` (généré à la validation ; l'afficher **tel que stocké**, sans le reformater), `date_inscription`, `date_validation`, `valide_par`. Lisible par soi-même et par président/adjoint uniquement.

**`tuteurs`** : `membre_id`, `nom_tuteur`, `telephone_tuteur`. Lisible par le membre lui-même et par président/adjoint.

**`annuaire`** : `membre_id`, `prenom`, `nom`, `premier_mois_du`. Lecture seule, membres validés uniquement. Sert à afficher et rechercher les prénoms et noms dans l'espace Trésorerie, et au choix du membre côté trésorier. Ne pas proposer cette liste aux membres ordinaires ; le bureau consulte les fiches complètes dans son espace.

**`parametres_cotisation`** : `id`, `montant`, `a_partir_du` (1er du mois, unique), `cree_par`. Historique des montants mensuels. Le montant en vigueur pour un mois M est celui dont `a_partir_du` est le plus récent et ≤ M.

**`cotisations`** : `id`, `membre_id` (peut devenir `null` si le membre est supprimé), `membre_nom`, `mois`, `montant`, `date_paiement`, `enregistre_par`, `note`. Plusieurs paiements possibles pour un même mois (paiement partiel).

**`depenses`** : `id`, `intitule`, `montant`, `date_depense`, `categorie`, `recu_path` (optionnel), `enregistre_par`.

**`finances_resume`** (1 ligne) : `total_cotisations`, `total_depenses`, `solde`, `nombre_membres`. Visible par tous les membres validés ; `nombre_membres` alimente le compteur affiché sur l'Accueil.

**`historique`** : `table_name`, `operation`, `row_id`, `ancien`, `nouveau`, `auteur`, `date_action`. Lecture seule.

**Vues** (réservées trésorier/président/adjoint) :
- `etat_mensuel` : `membre_id`, `prenom`, `nom`, `mois`, `montant_du`, `montant_paye`, `reste`
- `etat_dettes` : `membre_id`, `prenom`, `nom`, `total_du`, `total_paye`, `reste_a_payer`, `mois_en_retard`

Règle de dette (déjà calculée par la base) : un membre commence à devoir **à partir du mois qui suit sa validation**. Aucun rattrapage des mois passés. Ne pas recalculer ça côté client.

## 7. Stockage de fichiers (buckets privés)

- **`photos`** : une photo par membre au chemin `<user_id>/photo.jpg` (écraser avec `upsert: true`). Stocker ce chemin dans `membres.photo_path`. Limite 2 Mo (jpeg/png/webp) : **redimensionner et compresser côté client** (carré, environ 600 px) avant envoi. Accès : le propriétaire, président et adjoint.
- **`recus`** : reçu optionnel d'une dépense, chemin `<id_depense>/<nom_fichier>`. Générer l'identifiant de la dépense côté client (`crypto.randomUUID()`), l'utiliser pour l'insertion et pour le chemin. Limite 5 Mo (image ou PDF). Lecture : membres validés ; écriture : trésorier.
- Les buckets sont privés : afficher les fichiers avec des **URL signées à courte durée** (`createSignedUrl`, par exemple 1 heure), jamais d'URL publique.
- À la suppression d'un membre, supprimer aussi sa photo du bucket `photos`.

## 8. Écrans et fonctionnalités

### 8.1 Inscription (première connexion)
Formulaire : nom, prénom, téléphone, **filière**, **localité** (par défaut « Sokone », modifiable), nom du tuteur, téléphone du tuteur, photo (appareil photo ou galerie, avec aperçu et recadrage). Tous les membres étant étudiants à l'UADB, le formulaire ne demande ni situation ni établissement : la base remplit ces deux colonnes automatiquement. Les champs du formulaire sont obligatoires côté interface. Validation des champs en français. À l'envoi :
1. Insérer dans `membres` avec `id` = identifiant de l'utilisateur connecté, `email` = email de la session, et les champs du formulaire, dont `filiere` et `localite`. Ne pas envoyer `situation`, `etablissement`, `statut`, `role` ni `numero_membre` (la base remplit les deux premières colonnes et impose `en_attente` / `membre`).
2. Insérer dans `tuteurs`.
3. Envoyer la photo dans `photos` et mettre à jour `membres.photo_path`.
Gérer proprement un échec partiel (reprise possible sans doublon).

### 8.2 Écrans de tous les membres validés
- **Accueil** : solde de l'amicale (`finances_resume`), nombre de membres lu dans `finances_resume.nombre_membres`, dernières dépenses.
- **Ma carte membre** : voir la section 8.5 (modèle visuel imposé). **Aucune information du tuteur, ni téléphone.** Bouton pour télécharger en image (PNG) et en PDF.
- **Dépenses** : liste (filtre par mois et par catégorie), détail avec reçu s'il existe.
- **Tableau de bord des dépenses** : total dépensé ce mois et depuis le début, répartition par catégorie, courbe par mois, solde de l'amicale.
- **Mon profil** : modifier ses informations, sa photo et celles de son tuteur. Impossible de modifier statut, rôle ou numéro de membre.
- **Aucun écran, aucun indicateur, aucune couleur** ne doit laisser voir à un membre qui a payé ou non, ni les montants dus.

### 8.3 Espace trésorier (`tresorier`)
- **Montant mensuel** : définir le montant avec une date de début (1er d'un mois) ; afficher l'historique des montants. Si aucun montant n'existe encore, afficher un message qui invite à le définir en premier.
- **Enregistrer un paiement** : choisir le membre (via `annuaire`, avec recherche), le mois, le montant, la date, une note optionnelle. **Le montant est prérempli avec le montant en vigueur pour le mois choisi, et le trésorier peut le modifier** (paiement partiel ou montant différent).
- **Suivi des cotisations** (vue `etat_mensuel`) avec sélecteur de mois et filtres :
  - « **Pas payé** » : `montant_du > 0` et `montant_paye = 0` pour le mois choisi
  - « **Doit de l'argent** » : `reste > 0` ; afficher aussi le total dû par membre (vue `etat_dettes`) et le nombre de mois en retard
  - recherche par nom
- **Modifier / supprimer** un paiement enregistré (avec confirmation).
- **Dépenses** : ajouter, modifier, supprimer une dépense (intitulé, montant, date, catégorie, reçu **optionnel**). Catégories proposées avec saisie libre possible.
- **Tableau de bord complet** : solde, cotisations encaissées, dépenses, évolution par mois.
- **Historique** des modifications (table `historique`) lisible : qui, quand, avant, après.
- Le trésorier **ne voit pas** les fiches des membres (téléphone, tuteur).

### 8.4 Espace bureau (`president` et `adjoint`)
- **Inscriptions en attente** : liste avec photo, nom, prénom, téléphone, tuteur ; boutons **Valider** et **Refuser** (mise à jour de `membres.statut`). Le numéro de membre se génère tout seul à la validation.
- **Liste complète des membres** avec fiche détaillée (téléphone, tuteur, photo).
- **Lecture seule** des cotisations, des dettes, des paramètres et de l'historique.
- **Président uniquement** :
  - changer le rôle d'un membre validé (adjoint, trésorier, secrétaire, membre) ; ne jamais proposer ni afficher d'action sur le rôle président
  - supprimer n'importe quel membre sauf un président (confirmation obligatoire)
- **Adjoint** : ne voit pas le bouton de changement de rôle ; peut supprimer seulement les membres dont le rôle est `membre`.

### 8.5 Carte membre (modèle imposé)

Reproduire le modèle `docs/maquette-carte.jpeg` : carte **horizontale** au format carte bancaire (rapport 1,586), coins arrondis, **fond blanc avec des vagues bleues** (angle haut droit et bas), construite en **HTML/CSS/SVG** (jamais une image statique générée une fois pour toutes). Contenu :
- en haut à gauche : **logo AEERS** (`logo-aeers.png`), séparé du reste par un trait vertical bleu ;
- au centre en haut : le nom de l'**établissement** du membre en gros caractères bleu marine (pour « UADB » : « UADB » et dessous « Université Alioune Diop de Bambey » ; pour un autre établissement, afficher le nom saisi) ;
- un bandeau bleu arrondi : « CARTE DE MEMBRE / ÉTUDIANT » (ou « ÉLÈVE » selon `situation`) ;
- la devise en écriture manuscrite bleue : « Sokone Debout ! » ;
- en haut à droite : la **photo** du membre dans un cadre aux coins arrondis, bordure blanche (URL signée, recadrage carré, `object-fit: cover`) ;
- sous la devise, cinq lignes sur fond bleu très clair avec icône : **Nom & Prénom**, **Statut** (Étudiant ou Élève), **Établissement**, **Filière**, **Localité** ;
- en bas à gauche, une silhouette bleue de baobab et du village de Sokone (SVG), et au centre en bas une toque avec un diplôme (SVG) ;
- en bas à droite, sur une vague bleu marine : « N° de membre » et le **numéro** dans un cadre arrondi à bordure blanche.

Règles :
- **Aucune information du tuteur et aucun téléphone** sur la carte.
- Les données viennent de `membres` (fiche du membre connecté) ; si un champ est vide, afficher « — » et proposer de compléter le profil, sans casser la mise en page.
- La carte est **composée à l'ouverture** à partir des données et de la photo ; ne stocker aucune image de la carte. Elle n'existe que pour un membre dont `statut = 'valide'` (avec un `numero_membre`).
- Prévoir le texte long (noms composés) sans débordement : réduction automatique de la taille de police.
- Téléchargement en **PNG** (environ 1600 × 1009 px) et en **PDF** (format carte), rendu identique à l'écran.

## 9. PWA

- `manifest` : nom « AEERS Sokone », nom court « AEERS », `lang: fr`, `display: standalone`, couleurs de thème, icônes 192 et 512 px (dont une « maskable ») et `apple-touch-icon` 180 px. Utiliser les icônes du dossier `logo-aeers/` (`icon-192.png`, `icon-512.png`, `icon-maskable-512.png` pour l'icône « maskable », `apple-touch-icon.png`).
- **Android (Chrome)** : intercepter l'événement `beforeinstallprompt` et afficher un bouton « Installer l'application ».
- **iPhone (Safari)** : pas d'installation automatique. Détecter iOS et afficher un petit guide visuel : « Appuie sur Partager, puis Sur l'écran d'accueil ».
- Détecter les navigateurs intégrés (WhatsApp, Facebook, Instagram…) et afficher « Ouvre ce lien dans Safari (iPhone) ou Chrome (Android) pour installer l'application ».
- Service worker : mettre en cache les fichiers de l'application (`precache`). **Ne pas mettre en cache les réponses de l'API Supabase ni les fichiers du stockage** : ce sont des données personnelles. Mise à jour automatique de l'application avec un message « Nouvelle version disponible ».
- Hors connexion : afficher « Pas de connexion internet » plutôt qu'une page cassée.

## 10. Qualité et sécurité

- Français partout, y compris les messages d'erreur. Format des montants : `1 500 FCFA` (`Intl.NumberFormat('fr-FR')`). Dates en français.
- Design mobile d'abord, grands boutons, lisible en plein soleil, thème sobre. États de chargement et états vides soignés.
- Ne jamais écrire de données personnelles (téléphones, tuteurs, jetons) dans la console ni dans des outils de suivi.
- Valider tous les champs côté client (téléphone, tailles et types de fichiers), en sachant que la base reste la protection finale.
- Confirmer par une boîte de dialogue toute suppression ou toute action sur un rôle.

## 11. Déploiement

1. Dépôt Git, projet Vercel, variables `VITE_SUPABASE_URL` et `VITE_SUPABASE_PUBLISHABLE_KEY`.
2. Dans Supabase → Authentication → URL Configuration : renseigner l'adresse du site Vercel.
3. Ajouter l'adresse du site Vercel dans les origines autorisées de Google Cloud, et dans Supabase (Site URL et Redirect URLs).

## 12. Ordre de réalisation conseillé

1. Mise en place du projet, Supabase, types, routage, connexion avec Google.
2. Inscription, écrans d'attente/refus, profil.
3. Espace bureau : validation des inscriptions, liste des membres, rôles, suppression.
4. Carte membre (image et PDF).
5. Dépenses, tableau de bord et solde ; liste des membres dans les espaces Trésorerie et Bureau selon le rôle.
6. Espace trésorier : montant mensuel, paiements, filtres, dettes, historique.
7. PWA : manifest, installation Android, guide iPhone, service worker.
8. Tests manuels par rôle (voir ci-dessous), puis déploiement.

## 13. Tests d'acceptation

- La connexion avec Google fonctionne sur Android et sur iPhone (application installée comprise).
- Un nouvel inscrit voit l'écran d'attente et n'accède à rien d'autre.
- Après validation par le bureau, il reçoit un numéro `AS-xxxx` et accède à l'application.
- Un membre ne voit **jamais** les paiements, les dettes, ni les téléphones et tuteurs des autres.
- La carte membre ne contient aucune info du tuteur, et sa mise en page respecte le modèle `docs/maquette-carte.jpeg`.
- Le trésorier voit les filtres « Pas payé » et « Doit de l'argent », mais pas les téléphones ni les tuteurs.
- Le montant du paiement est prérempli avec le montant en vigueur et modifiable.
- Un membre validé en janvier ne doit rien pour janvier : sa première cotisation due est février.
- Le président peut changer un rôle ; l'adjoint ne le peut pas ; personne ne peut toucher au rôle de président.
- La suppression d'un membre qui a déjà payé garde ses paiements (nom conservé) et le solde ne change pas.
- L'application s'installe depuis un lien sur Android et sur iPhone (Safari).

## 14. Plus tard (hors périmètre de cette première version)

Fonctionnalité de vote verrouillé et annonces : à spécifier dans une seconde étape.
