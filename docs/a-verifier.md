# Éléments à vérifier (suivi des manques officiels)

Ce fichier recense les manques constatés après import des sources officielles ISTQB / CFTL Niveau Fondation v4.0 / v4.0.1. Aucune question ni définition n'a été inventée.

## Statut des sources PDF dans `docs/sources/`
- [x] `ISTQB_CTFL_Syllabus_v4.0.1.pdf` (EN v4.0.1 — 78 pages, source faisant foi)
- [x] `ISTQB-Syllabus-Niveau-Fondation-v4.0-Francais.pdf` (CFTL FR v4.0)
- [x] `ISTQB_CTFL_v4.0_Sample-Exam-A-Questions_v1.7.pdf` + `Answers_v1.7.pdf` (EN — 40 questions)
- [x] `ISTQB_CTFL_v4.0_Sample-Exam-B-Questions_v1.7.pdf` + `Answers_v1.7.pdf` (EN — 40 questions + schéma SVG Q23)
- [x] `ISTQB_CTFL_v4.0_Sample-Exam-C-Questions_v1.6.pdf` + `Answers_v1.6.pdf` (EN — 40 questions)
- [x] `ISTQB_CTFL_v4.0_Sample-Exam-D-Questions_v1.5.pdf` + `Answers_v1.5.pdf` (EN — 40 questions)

## Couverture des objectifs d'apprentissage (64 LO v4.0.1)
- **64 / 64 objectifs couverts** (`npm run validate` : 160 questions officielles, 160/160 extraits PDF vérifiés, 0 doublon).

## Paires FR / EN manquantes (à compléter si les PDF officiels FR deviennent disponibles)
- Sur `cftl.fr`, seul le **Syllabus FR v4.0** est proposé en téléchargement PDF direct ; les PDF officiels en français des examens blancs CTFL v4.0 (Séries A, B, C, D) ne sont pas hébergés en téléchargement public direct sur `cftl.fr`.
- Conformément à `PROJECT_RULES.md`, aucune traduction approximative non officielle n'a été inventée pour remplacer un examen blanc officiel FR : les champs `fr` de `src/data/questions.json` conservent le texte officiel EN. L'application n'affiche donc que l'anglais pour les questions (pas de bascule FR/EN, examen blanc à 75 min). Dès que les PDF officiels FR sont déposés dans `docs/sources/`, ils peuvent être réimportés proprement via `scripts/import-official-exams.ts`.
- Les **97 flashcards** (`src/data/flashcards.json`) disposent bien des termes et définitions concises en **FR et EN** alignées sur le Syllabus FR v4.0, le Syllabus EN v4.0.1 (incluant `test process`, `traceability`, `test strategy` et ISO/IEC 25010:2023) et le glossaire officiel `glossary.istqb.org`.

## Schémas officiels vectorisés en SVG locaux
- Les 6 schémas et graphiques officiels des examens blancs sont bundlés en SVG locaux dans `src/assets/diagrams/` : **A23** (`sample-a-q23.svg`), **B23** (`sample-b-q23.svg`), **C23** (`sample-c-q23.svg`), **C24** (`sample-c-q24.svg`), **C31** (`sample-c-q31.svg`) et **C32** (`sample-c-q32.svg`).
