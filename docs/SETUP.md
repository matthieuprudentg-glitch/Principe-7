# Documentation du projet — ISTQB Fondation v4.0 / v4.0.1 PWA

## 1. Installation locale

Prérequis : Node.js 20+ et npm 10+.

```bash
npm install
npm run validate
npm test
npm run build
npm run dev
```

L'application est utilisable immédiatement en mode invité (100 % local dans IndexedDB, sans aucune variable d'environnement requise).

---

## 2. Configuration des variables d'environnement (Backend Vercel)

Pour activer la synchronisation multi-appareils, l'authentification par lien magique et les notifications push adaptatives, configure ces variables dans Vercel (`Project Settings -> Environment Variables`) ou dans un fichier `.env.local` :

| Variable | Obligatoire | Description |
| --- | --- | --- |
| `DATABASE_URL` | Oui (prod) | Chaîne de connexion Neon Postgres |
| `SESSION_SECRET` | Oui (prod) | Secret aléatoire (>= 32 caractères) pour signer les cookies HttpOnly |
| `RESEND_API_KEY` | Oui (prod) | Clé API Resend pour l'envoi des liens magiques (en dev local, le lien s'affiche dans la console serveur) |
| `EMAIL_FROM` | Optionnel | Expéditeur Resend (ex. `ISTQB Fondation <noreply@ton-domaine.fr>`) |
| `APP_URL` | Oui (prod) | URL publique Vercel (ex. `https://ton-app.vercel.app`) |
| `VAPID_PUBLIC_KEY` | Pour Push | Clé publique VAPID (`npx web-push generate-vapid-keys`) |
| `VAPID_PRIVATE_KEY` | Pour Push | Clé privée VAPID |
| `VITE_VAPID_PUBLIC_KEY` | Pour Push | Même clé publique VAPID exposée au client Vite |
| `VAPID_SUBJECT` | Pour Push | Contact VAPID (ex. `mailto:ton@email.fr`) |
| `CRON_SECRET` | Recommandé | Secret protégeant `/api/push/cron` (injecté automatiquement par Vercel Cron) |

### Initialisation de la base Neon Postgres
Exécute le script SQL [db/schema.sql](../db/schema.sql) sur ta base Neon (via la console SQL Neon ou `psql "$DATABASE_URL" -f db/schema.sql`).

---

## 3. Déploiement sur Vercel

1. Relie le dossier au projet Vercel :
   ```bash
   vercel link
   ```
2. Ajoute l'intégration **Neon Postgres** depuis le Marketplace Vercel (ou renseigne `DATABASE_URL`) puis configure les variables listées ci-dessus.
3. Déploie en production :
   ```bash
   vercel --prod
   ```
4. `vercel.json` applique automatiquement :
   - Les en-têtes de sécurité stricts (CSP sans CDN, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Strict-Transport-Security`).
   - Le cron horaire `/api/push/cron` pour les rappels adaptatifs (hors plage 22h–8h, silence 7 premiers jours, annulation si objectif atteint).

---

## 4. Installation sur téléphone

### Android (Chrome / Xiaomi Mi 11i)
1. Ouvre l'URL Vercel dans **Google Chrome**.
2. Attends quelques secondes que l'indicateur **« Prêt hors ligne »** apparaisse sous le titre `ISTQB v4.0`.
3. Ouvre le menu Chrome (`⋮`) puis sélectionne **« Installer l'application »** (ou **« Ajouter à l'écran d'accueil »**).
4. Lance l'application depuis l'icône sur l'écran d'accueil : elle s'ouvre en plein écran (`standalone`) sans barre d'adresse.

### iPhone (Safari)
1. Ouvre l'URL Vercel dans **Safari**.
2. Touche le bouton **Partager** en bas de l'écran.
3. Sélectionne **« Sur l'écran d'accueil »**, puis valide.

---

## 5. Protocole de test en mode avion (Xiaomi Mi 11i)

1. Ouvre l'application installée une première fois en ligne et vérifie la mention **« Prêt hors ligne »**.
2. Active le **mode avion** sur le téléphone, puis **redémarre complètement** le téléphone.
3. Rouvre l'application depuis l'écran d'accueil :
   - L'accueil s'affiche sans scroll vertical ni horizontal.
   - Lance une **Session du jour** ou **Express avion**, réponds à plusieurs questions (vérifie la correction sourcée, la vibration haptique sans son et l'absence de scroll sur les questions K3).
   - Lance un **Examen blanc** (teste la langue FR 60 min ou EN 75 min, le bouton d'élimination en 1 clic, ferme l'app et rouvre-la pour vérifier la reprise et le chronomètre fondé sur l'heure réelle).
   - Ouvre **Flashcards** et évalue quelques mots-clés.
4. Désactive le mode avion : si tu es connecté par lien magique, la progression locale se synchronise automatiquement sans perte.
