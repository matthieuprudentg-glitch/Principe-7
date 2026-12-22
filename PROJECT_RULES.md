# Règles permanentes du projet — ISTQB Fondation v4.0 / v4.0.1

Ce fichier définit les invariants techniques, éditoriaux et ergonomiques du projet. Toute modification doit respecter l'ensemble de ces règles sans exception.

## 1. Sources de vérité autorisées (règle absolue)
- Toutes les connaissances (questions, réponses, justifications, explications, définitions) proviennent **exclusivement** :
  - des PDF officiels ISTQB / CFTL Niveau Fondation v4.0 et v4.0.1 présents dans `docs/sources/`,
  - des sites officiels `istqb.org`, `cftl.fr` et du glossaire officiel en ligne `glossary.istqb.org`.
- **Interdit** : sources non fiables, blogs tiers, anciennes versions (< v4.0), autres niveaux d'examen, connaissances ou questions inventées, génération par IA à l'exécution.
- En cas d'écart mineur entre le syllabus français v4.0 et le syllabus anglais v4.0.1, la **v4.0.1 fait foi** (notamment les 3 mots-clés ajoutés : `test process`, `traceability`, `test strategy`, et la mise à jour ISO/IEC 25010:2023).
- Matière examinable : **chapitres 1 à 6 uniquement** (introduction et annexes exclues).
- Définitions : les plus proches possibles de la définition officielle, le plus court possible, sans supprimer d'information importante ou nécessaire.
- Tout manque officiel (objectif non couvert, paire FR/EN absente, définition introuvable) est consigné dans `docs/a-verifier.md` sans jamais inventer de contenu.
- Les sources (ISTQB, CFTL, syllabus v4.0 / v4.0.1, glossaire officiel, examens blancs officiels) sont citées dans l'écran « À propos » (usage personnel et non commercial).

## 2. Architecture offline-first (PWA)
- Après la première ouverture en ligne, l'intégralité de l'application fonctionne **en mode avion**, même après redémarrage du téléphone.
- Le Service Worker met en cache l'application, les polices locales, tous les schémas/médias SVG et toute la banque JSON. **Aucune ressource externe chargée depuis un CDN.**
- Toute progression est écrite d'abord en local (**IndexedDB** avec demande de stockage persistant `navigator.storage.persist()`), puis synchronisée automatiquement au retour du réseau avec fusion sans perte.
- Une mise à jour de l'application ne doit jamais effacer la progression ni interrompre une session en cours.

## 3. Motivation saine (sans gamification toxique)
- **Zéro XP**, **zéro grade**, **zéro niveau de joueur**.
- **Zéro publicité**, **zéro fausse urgence**, **zéro message culpabilisant**, **zéro achat**.
- Les cœurs (mode Défi et optionnels en Examen blanc) ne bloquent jamais l'apprentissage : à zéro, la partie s'arrête et peut être relancée immédiatement.

## 4. Retours haptiques sans aucun son
- **Aucun son** dans toute l'application.
- Retours haptiques uniquement via `web-haptics` (`useWebHaptics` depuis `web-haptics/react`), centralisés dans `src/lib/haptics.ts`, désactivables dans les paramètres.
- L'application reste totalement compréhensible sans vibration grâce à un retour visuel systématique.

## 5. Ergonomie mobile stricte (Xiaomi Mi 11i) et zéro appui long
- **Aucun appui long nulle part** dans l'application : toutes les actions se font en un simple clic (y compris le bouton dédié pour rayer/éliminer une option en examen blanc).
- **Zéro scroll** (ni vertical, ni horizontal) sur les écrans principaux en format mobile Xiaomi Mi 11i (`100dvh`, `overflow: hidden`), sans bouton d'agrandissement.
- Pour les longs énoncés K3 (tableaux, logs, schémas), ajustement automatique et fluide de la taille du texte et des médias pour que l'énoncé et les boutons tiennent sur un seul écran.
- Boutons confortables et bien proportionnés pour une utilisation à une main.
- Thèmes clair et sombre, animations courtes et désactivables. L'information ne repose jamais sur la seule couleur.

## 6. Direction visuelle, maquette Stitch et règles strictes anti-IA
- Maquette de référence : projet Google Stitch **ISTQB Flash & Quiz PWA** (`13805346893604150479`, 6 écrans exportés dans `docs/mockups/screens/`). Accueil **Focus Pouce** par défaut avec bascule vers **Liste Compacte** dans les paramètres.
- Style **cartoon ludique** avec emplacement prévu pour le futur logo (`LogoSlot`) et couleurs temporaires centralisées dans `src/ui/theme/tokens.css`.
- **Règles anti-IA strictes (design et textes)** :
  - Bannis : émojis, tirets cadratins (`—`), points d'exclamation excessifs, titres en deux parties séparées par deux-points (`Titre : sous-titre`).
  - Bannis : police Inter par défaut, cartes génériques empilées en grilles prévisibles, badges clignotants (« Live », « En ligne »), pastilles décoratives flottantes au-dessus des titres, dégradés violet-bleu clichés, effets de lueur néon, glassmorphisme abusif, icônes enfermées dans des cercles colorés.
  - Bannis côté textes : jargon marketing creux (« révolutionnez », « propulsez », « sans friction », « solution tout-en-un », « au cœur de »), faux chiffres rassurants, témoignages inventés.
  - Privilégier : mise en page sobre et franche, contrastes nets, typographie de caractère locale, ton direct, concret et naturel.

## 7. Sécurité et conformité
- Formatage structuré sûr dans les énoncés et explications (tableaux, listes, gras, logs) avec **HTML brut désactivé** (protection XSS).
- Rate-limiting par IP sur tous les endpoints API et plafond d'envoi de liens magiques par email (usage unique, expiration 15 min).
- En-têtes de sécurité stricts (CSP sans CDN, `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`) dans `vercel.json`.
- Suppression complète du compte et des données (RGPD) accessible depuis les paramètres.

## 8. Tests obligatoires avant toute validation d'étape
- `npm test` (tests unitaires avec horloge simulée pour la logique métier et les endpoints).
- `npm run validate` (schéma JSON, FR/EN, identifiants uniques, doublons, couverture des 64 objectifs, extraits vérifiés dans les PDF normalisés).
- `npm run build` (compilation TypeScript stricte + build Vite + Service Worker PWA).
- Vérification visuelle mobile (viewport Xiaomi Mi 11i sans scroll).
- Ne jamais déclarer un point « vérifié » sans l'avoir exécuté ; toujours lister les tests manuels à réaliser sur Xiaomi Mi 11i.
