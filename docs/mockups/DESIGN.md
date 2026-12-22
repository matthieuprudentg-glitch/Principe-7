---
name: "ISTQB v4.0 — Tactile Cartoon"
description: "Système de design tactile, ludique et à fort contraste pour la révision QCM ISTQB Niveau Fondation v4.0 sur mobile sans défilement."
---

## Overview

Cette interface adopte un style **cartoon ludique, tactile et franc**, inspiré de l'imprimé bande dessinée et des cartes à jouer physiques. Chaque élément interactif possède un contour net, une ombre portée franche sans flou excessif et une hiérarchie lisible d'un coup d'œil sur un smartphone de 393 px de large, sans aucun défilement vertical ni horizontal.

- **Public :** Candidats à la certification ISTQB Niveau Fondation v4.0 (en français, avec bascule FR/EN ponctuelle sur les énoncés et mots-clés).
- **Ergonomie :** Utilisation confortable à une main, cibles tactiles proportionnées, toutes les actions en un simple clic, zéro mécanisme de joueur (pas d'XP, pas de grades, pas de niveaux).

## Colors

La palette temporaire privilégie un contraste franc entre un papier crème chaud (ou brun-noir profond en mode sombre), une encre sombre pour les contours et des teintes franches faciles à remplacer ultérieurement : vermillon pour l'action principale, sarcelle profond pour la maîtrise et la validation, ambre pour les séries et le niveau Or, et rouge franc pour les erreurs. L'information ne repose jamais uniquement sur la couleur : chaque état s'accompagne d'une icône, d'un libellé ou d'une forme distincte.

```yaml
colors:
  gold: "#D97706"
  silver: "#64748B"
  bronze: "#9A3412"
  light:
    ink: "#1E1410"
    primary: "#9B2F00"
    on-primary: "#FFFFFF"
    primary-container: "#C2410C"
    on-primary-container: "#FFECE7"
    secondary: "#006A63"
    on-secondary: "#FFFFFF"
    secondary-container: "#99EFE5"
    on-secondary-container: "#006F67"
    tertiary: "#8C3D00"
    on-tertiary: "#FFFFFF"
    tertiary-container: "#B15106"
    on-tertiary-container: "#FFECE4"
    error: "#BA1A1A"
    on-error: "#FFFFFF"
    error-container: "#FFDAD6"
    on-error-container: "#93000A"
    background: "#FFF8F6"
    on-background: "#261814"
    surface: "#FFF8F6"
    surface-dim: "#EED5CD"
    surface-bright: "#FFF8F6"
    surface-container-lowest: "#FFFFFF"
    surface-container-low: "#FFF1ED"
    surface-container: "#FFE9E3"
    surface-container-high: "#FCE3DB"
    surface-container-highest: "#F7DDD6"
    on-surface: "#261814"
    surface-variant: "#FFDBD0"
    on-surface-variant: "#59413A"
    outline: "#8D7168"
    outline-variant: "#E1BFB5"
    inverse-surface: "#3C2D28"
    inverse-on-surface: "#FFEDE8"
    inverse-primary: "#FFB59D"
  dark:
    ink: "#F7DDD6"
    primary: "#FFB59D"
    on-primary: "#5D1800"
    primary-container: "#C2410C"
    on-primary-container: "#FFECE7"
    secondary: "#80D5CB"
    on-secondary: "#003733"
    secondary-container: "#007068"
    on-secondary-container: "#9AF0E5"
    tertiary: "#FFB68E"
    on-tertiary: "#532200"
    tertiary-container: "#B15106"
    on-tertiary-container: "#FFECE4"
    error: "#FFB4AB"
    on-error: "#690005"
    error-container: "#93000A"
    on-error-container: "#FFDAD6"
    background: "#1D100C"
    on-background: "#F7DDD6"
    surface: "#1D100C"
    surface-dim: "#1D100C"
    surface-bright: "#463631"
    surface-container-lowest: "#170B08"
    surface-container-low: "#261814"
    surface-container: "#2A1C18"
    surface-container-high: "#352722"
    surface-container-highest: "#41312C"
    on-surface: "#F7DDD6"
    surface-variant: "#59413A"
    on-surface-variant: "#E1BFB5"
    outline: "#A88A81"
    outline-variant: "#59413A"
    inverse-surface: "#F7DDD6"
    inverse-on-surface: "#3C2D28"
    inverse-primary: "#AC3400"
```

## Typography

La typographie associe **Boogaloo** pour les titres expressifs et les grands chiffres, **Truculenta** pour les énoncés, options et libellés à forte lisibilité, et **Spline Sans Mono** pour les références de syllabus, codes K1/K2/K3 et compteurs tabulaires. Aucune police Inter n'est utilisée.

```yaml
typography:
  display-lg:
    fontFamily: "Boogaloo"
    fontSize: 36px
    fontWeight: 400
    lineHeight: 40px
    letterSpacing: 0px
  display-lg-mobile:
    fontFamily: "Boogaloo"
    fontSize: 30px
    fontWeight: 400
    lineHeight: 34px
    letterSpacing: 0px
  headline-lg:
    fontFamily: "Boogaloo"
    fontSize: 28px
    fontWeight: 400
    lineHeight: 32px
    letterSpacing: 0px
  headline-md:
    fontFamily: "Boogaloo"
    fontSize: 22px
    fontWeight: 400
    lineHeight: 26px
    letterSpacing: 0px
  title-md:
    fontFamily: "Truculenta"
    fontSize: 18px
    fontWeight: 700
    lineHeight: 22px
    letterSpacing: 0px
  body-md:
    fontFamily: "Truculenta"
    fontSize: 15px
    fontWeight: 500
    lineHeight: 20px
    letterSpacing: 0px
  body-sm:
    fontFamily: "Truculenta"
    fontSize: 13px
    fontWeight: 500
    lineHeight: 17px
    letterSpacing: 0px
  label-lg:
    fontFamily: "Truculenta"
    fontSize: 16px
    fontWeight: 700
    lineHeight: 20px
    letterSpacing: 0.1px
  label-sm:
    fontFamily: "Spline Sans Mono"
    fontSize: 12px
    fontWeight: 600
    lineHeight: 14px
    letterSpacing: 0.2px
```

## Layout & Spacing

Conçu pour un smartphone grand format de **393 px de large** avec une contrainte absolue de **zéro scroll** : l'écran complet s'inscrit dans la hauteur visible (`h-screen` / `min-h-screen` structuré en colonne flex/grid avec zones fixes en haut et en bas et zone centrale ajustée). Une échelle stricte de 4 px / 8 px régit marges et gouttières.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 12px
  gutter-lg: 16px
  gutter-xl: 24px
  page-margin: 16px
```

## Elevation & Depth

La hiérarchie visuelle repose sur des **contours nets de 2 px** (`border-2 border-light-ink dark:border-dark-ink`) et des **ombres portées franches sans flou** (`shadow-[3px_3px_0px_#1E1410]` pour les cartes et boutons principaux, `shadow-[2px_2px_0px_#1E1410]` pour les contrôles compacts). Aucun flou d'arrière-plan, aucun glassmorphisme et aucune lueur néon.

## Shapes

Les coins sont généreusement arrondis pour renforcer le côté tactile et cartoon, tout en gardant des arêtes nettes.

```yaml
rounded:
  sm: 6px
  DEFAULT: 12px
  md: 14px
  lg: 18px
  xl: 24px
  full: 9999px
```

## Motion & Micro-interaction

Les boutons réagissent au clic par un enfoncement tactile immédiat (décalage de 2 px vers le bas et la droite réduisant l'ombre portée). Aucune animation en boucle, aucun clignotement et aucun effet décoratif continu.

```yaml
motion:
  press:
    duration: 90ms
    delay: 0ms
    timingFunction: ease-out
  flip:
    duration: 220ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
```

## Voice & Content Strategy

- **Ton :** Direct, sobre, encourageant sans familiarité excessive ni jargon marketing.
- **Typographie textuelle :** Phrases courtes, ponctuation maîtrisée (aucun point d'exclamation superflu), casse de phrase standard.
- **Libellés d'action :** Verbes ou intitulés courts à l'infinitif ou impératif clair (« Continuer », « Suivant », « J'ai deviné », « À revoir », « Je savais »).

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Badge** → `@components/badge.html` — `badge-numeric`, `badge-dot`
- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Typography** → `@components/typography.html` — `typography-display`, `typography-body`, `typography-label`

## Do's and Don'ts

- **À faire :** Utiliser des contours francs de 2 px et des ombres dures sans flou ; garantir le zéro scroll sur 393 px ; associer systématiquement icône ou texte à la couleur ; garder toutes les actions accessibles en un clic.
- **À éviter :** Aucun emoji ; aucun dégradé violet ou bleu ; aucune lueur néon ; aucun glassmorphisme ; aucune pastille flottante au-dessus des titres ; aucun badge clignotant ; aucune icône enfermée dans un cercle coloré ; aucune grille générique de cartes identiques ; aucun XP, grade ou niveau de joueur.
