# Configuration et déploiement

## Installation locale

Prérequis : Node.js 20+ et npm 10+.

```bash
npm install
npm run validate
npm test
npm run build
npm run dev
```

En mode invité, l'application fonctionne entièrement en local dans IndexedDB sans aucune variable d'environnement.

## Variables d'environnement Vercel

Pour activer la synchronisation multi-appareils, les liens magiques par email, les signalements en base et les rappels push, configure ces variables dans Vercel (`Project Settings -> Environment Variables`) ou dans `.env.local` :

| Variable | Obligatoire | Rôle |
| --- | --- | --- |
| `DATABASE_URL` | Oui (prod) | Connexion Neon Postgres |
| `SESSION_SECRET` | Oui (prod) | Secret (>= 32 caractères) pour signer les cookies HttpOnly. Sans lui, la connexion échoue en production |
| `RESEND_API_KEY` | Oui (prod) | Clé API Resend (`sending_access`) pour les liens magiques |
| `EMAIL_FROM` | Optionnel | Expéditeur Resend (ex. `Principe 7 <onboarding@resend.dev>`) |
| `APP_URL` | Oui (prod) | URL publique (ex. `https://principe-7.vercel.app`). Sert à construire le lien magique, jamais déduite de la requête |
| `VAPID_PUBLIC_KEY` | Pour Push | Clé publique VAPID (`npx web-push generate-vapid-keys`) |
| `VAPID_PRIVATE_KEY` | Pour Push | Clé privée VAPID |
| `VITE_VAPID_PUBLIC_KEY` | Pour Push | Clé publique VAPID exposée au client |
| `VAPID_SUBJECT` | Pour Push | Contact VAPID (`mailto:...`) |
| `CRON_SECRET` | Oui (Push) | Secret protégeant `/api/push/cron` : sans lui, le cron répond 500 |

## Initialisation de Neon Postgres

Exécute [db/schema.sql](../db/schema.sql) sur ta base Neon Postgres (aussi sur une base existante : il ajoute la colonne `users.session_epoch`, à créer AVANT de déployer) pour créer les 6 tables (`users`, `magic_link_tokens`, `user_sync_state`, `question_reports`, `push_subscriptions`, `rate_limits`).

## Déploiement sur Vercel

```bash
vercel link --yes --project principe-7
vercel --prod
```

Le fichier `vercel.json` applique les en-têtes CSP stricts (aucune ressource externe CDN), `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, HSTS et le cron quotidien `/api/push/cron` à 17 h UTC (compatible plan Hobby ; modifiable en horaire `0 * * * *` sur plan Pro). Chaque jour, le cron envoie un rappel aux abonnés dont l'heure habituelle est passée, hors 22 h-8 h et hors première semaine. Il purge aussi les données expirées. Les rappels exigent un compte connecté.

## Installation sur téléphone

- **Android (Chrome / Xiaomi)** : ouvrir `https://principe-7.vercel.app`, attendre la mention « Prêt hors ligne », ouvrir le menu du navigateur puis toucher « Installer l'application ».
- **iPhone (Safari)** : ouvrir `https://principe-7.vercel.app`, toucher Partager puis « Sur l'écran d'accueil ».

## Vérification en mode avion

1. Ouvrir l'application installée en ligne et vérifier « Prêt hors ligne ».
2. Activer le mode avion puis redémarrer complètement le téléphone.
3. Rouvrir Principe 7 depuis l'écran d'accueil : lancer une Session du jour, un Examen blanc (75 min, élimination en 1 clic, reprise après fermeture) et des Flashcards.
4. Couper le mode avion : si un compte lien magique est connecté, la progression locale se synchronise automatiquement.
