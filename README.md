# Principe 7

Application web mobile (PWA) pour réviser la certification ISTQB Testeur Certifié Niveau Fondation v4.0 / v4.0.1.

Version en ligne : https://principe-7.vercel.app

Le fonctionnement est offline-first : après une première ouverture en ligne, l'application, les polices, les schémas SVG et la banque de questions sont mis en cache localement. Tout reste utilisable en mode avion, même après redémarrage du téléphone.

Pas d'XP, pas de grades, pas de niveaux de joueur, pas de sons et pas d'appui long. Les retours tactiles utilisent uniquement `web-haptics` (désactivables dans les paramètres).

## Aperçu

| Accueil | Question QCM | Correction | Flashcard | Maîtrise |
| :---: | :---: | :---: | :---: | :---: |
| ![Accueil](docs/screenshots/accueil.png) | ![Question QCM](docs/screenshots/question-qcm.png) | ![Correction](docs/screenshots/correction.png) | ![Flashcard](docs/screenshots/flashcard.png) | ![Maîtrise](docs/screenshots/maitrise.png) |

## Modes de révision

- **Session du jour** : sélection adaptative (40 % erreurs dues aujourd'hui, 40 % points faibles, 20 % consolidation des acquis anciens), correction immédiate, sans cœurs.
- **Entraînement** : filtrage par chapitre (1 à 6), objectif d'apprentissage ou niveau cognitif (K1, K2, K3), questions en anglais (versions officielles).
- **Vider la pile** : répétition espacée sur les erreurs dues aujourd'hui (paliers J+1, J+3, J+7, J+14, retour à J+1 sur erreur, bouton « J'ai deviné » après une bonne réponse).
- **Défi** : questions mélangées avec 3 cœurs et relance immédiate.
- **Examen blanc** : 75 minutes (temps allongé non-anglophones), questions en anglais, série officielle (A, B, C ou D) ou tirage aléatoire officiel (40 questions, réussite à 26/40, quotas chapitres 8/6/4/11/9/2 et niveaux 8 K1 / 24 K2 / 8 K3), élimination d'options en un clic, marquage, chronomètre sur horloge réelle et reprise après fermeture.
- **Express avion** : 5 questions ciblées (~2 minutes).
- **Flashcards** : 97 mots-clés des chapitres 1 à 6 (incluant les ajouts de la v4.0.1 et la mise à jour ISO/IEC 25010), termes et définitions courtes en français et en anglais.

## Suivi de progression

- Objectif quotidien réglable (10, 20 ou 30 réponses ; une baisse prend effet le lendemain).
- Série quotidienne en heure locale avec gel automatique (1 gel gagné tous les 7 jours validés d'affilée, 2 en réserve au maximum).
- Mosaïque interactive des 64 objectifs du syllabus v4.0.1 (toucher une case lance une mini-session sur cet objectif).
- Badges de chapitre Bronze (40 %), Argent (70 %) et Or (90 % + épreuve de chapitre réussie à 85 %), avec état terni si la maîtrise redescend sous le seuil.
- Synchronisation optionnelle entre appareils via lien magique par email (Resend + Neon Postgres), import/export JSON versionné et suppression complète du compte (RGPD).

## Sources officielles

Usage personnel et non commercial. Toutes les questions, justifications et définitions proviennent des publications officielles ISTQB / CFTL Niveau Fondation v4.0 / v4.0.1 :

- Syllabus ISTQB Certified Tester Foundation Level v4.0.1 (EN, faisant foi en cas d'écart mineur) et v4.0 (CFTL FR).
- Examens blancs officiels ISTQB CTFL v4.0 (Séries A v1.7, B v1.7, C v1.6, D v1.5), soit 160 questions couvrant les 64 objectifs.
- Glossaire officiel en ligne de l'ISTQB (`glossary.istqb.org`).

Les questions sont en anglais : aucun PDF officiel français des examens blancs n'est disponible. Les flashcards restent bilingues FR/EN. Les manques constatés sur les PDF officiels sont suivis dans [docs/a-verifier.md](docs/a-verifier.md).

## Pile technique

- Frontend : React, TypeScript, Vite, Tailwind CSS, `vite-plugin-pwa`, `idb` (IndexedDB), `web-haptics`.
- Backend : fonctions serverless Vercel, Neon Postgres (`@neondatabase/serverless`), Resend (liens magiques), Web Push (VAPID).
- Tests et validation : Vitest (horloge simulée), Zod, script `scripts/validate.ts` qui vérifie le schéma, les doublons, la couverture des 64 objectifs et la présence de chaque extrait dans les PDF officiels.

## Structure du dépôt

```text
api/            Fonctions serverless Vercel (auth, synchro, signalements, push, RGPD)
db/             Schéma SQL Neon Postgres
docs/           Sources PDF, captures d'écran, maquettes Stitch, guide SETUP et suivi
public/icons/   Icônes PWA (192, 512, maskable, apple-touch-icon)
scripts/        Import des PDF officiels et script de validation
src/domain/     Logique métier pure (sans dépendance React/DOM)
src/storage/    Persistance locale IndexedDB
src/ui/         Interface mobile-first zéro scroll et tokens de thème
tests/          Tests unitaires métier et API
```

## Commandes utiles

```bash
npm install
npm run validate
npm test
npm run build
npm run dev
```

Le détail des variables d'environnement, de la base Neon Postgres, du déploiement Vercel et du test en mode avion se trouve dans [docs/SETUP.md](docs/SETUP.md).
