import type { ChapterNumber, KLevel } from '../types/question.js';

export interface ChapterMeta {
  number: ChapterNumber;
  titleFr: string;
  titleEn: string;
  examQuota: number;
}

export interface LearningObjectiveMeta {
  id: string;
  chapter: ChapterNumber;
  kLevel: KLevel;
  titleEn: string;
  titleFr: string;
}

export const SYLLABUS_CHAPTERS: readonly ChapterMeta[] = [
  { number: 1, titleFr: 'Fondamentaux des tests', titleEn: 'Fundamentals of Testing', examQuota: 8 },
  { number: 2, titleFr: 'Tester tout au long du cycle de vie', titleEn: 'Testing Throughout the SDLC', examQuota: 6 },
  { number: 3, titleFr: 'Tests statiques', titleEn: 'Static Testing', examQuota: 4 },
  { number: 4, titleFr: 'Analyse et conception des tests', titleEn: 'Test Analysis and Design', examQuota: 11 },
  { number: 5, titleFr: 'Gestion des activités de test', titleEn: 'Managing the Test Activities', examQuota: 9 },
  { number: 6, titleFr: 'Outils de test', titleEn: 'Test Tools', examQuota: 2 },
] as const;

/**
 * Exact 64 examinable Learning Objectives from ISTQB CTFL Syllabus v4.0.1
 * (14 K1 + 42 K2 + 8 K3 = 64).
 */
export const LEARNING_OBJECTIVES: readonly LearningObjectiveMeta[] = [
  // Chapter 1 (14 LOs)
  { id: 'FL-1.1.1', chapter: 1, kLevel: 'K1', titleEn: 'Identify typical test objectives', titleFr: 'Identifier les objectifs typiques des tests' },
  { id: 'FL-1.1.2', chapter: 1, kLevel: 'K2', titleEn: 'Differentiate testing from debugging', titleFr: 'Différencier le test du débogage' },
  { id: 'FL-1.2.1', chapter: 1, kLevel: 'K2', titleEn: 'Exemplify why testing is necessary', titleFr: 'Illustrer pourquoi les tests sont nécessaires' },
  { id: 'FL-1.2.2', chapter: 1, kLevel: 'K1', titleEn: 'Recall the relation between testing and quality assurance', titleFr: 'Rappeler la relation entre le test et l\'assurance qualité' },
  { id: 'FL-1.2.3', chapter: 1, kLevel: 'K2', titleEn: 'Distinguish between root cause, error, defect, and failure', titleFr: 'Distinguer cause racine, erreur, défaut et défaillance' },
  { id: 'FL-1.3.1', chapter: 1, kLevel: 'K2', titleEn: 'Explain the seven testing principles', titleFr: 'Expliquer les sept principes des tests' },
  { id: 'FL-1.4.1', chapter: 1, kLevel: 'K2', titleEn: 'Explain the different test activities and related tasks', titleFr: 'Expliquer les différentes activités de test et tâches associées' },
  { id: 'FL-1.4.2', chapter: 1, kLevel: 'K2', titleEn: 'Explain the impact of context on the test process', titleFr: 'Expliquer l\'impact du contexte sur le processus de test' },
  { id: 'FL-1.4.3', chapter: 1, kLevel: 'K2', titleEn: 'Differentiate the testware that supports the test activities', titleFr: 'Différencier les produits d\'activités de test' },
  { id: 'FL-1.4.4', chapter: 1, kLevel: 'K2', titleEn: 'Explain the value of maintaining traceability', titleFr: 'Expliquer la valeur du maintien de la traçabilité' },
  { id: 'FL-1.4.5', chapter: 1, kLevel: 'K2', titleEn: 'Compare the different roles in testing', titleFr: 'Comparer les différents rôles dans les tests' },
  { id: 'FL-1.5.1', chapter: 1, kLevel: 'K2', titleEn: 'Give examples of the generic skills required for testing', titleFr: 'Donner des exemples de compétences génériques requises pour tester' },
  { id: 'FL-1.5.2', chapter: 1, kLevel: 'K1', titleEn: 'Recall the advantages of the whole team approach', titleFr: 'Rappeler les avantages de l\'approche toute l\'équipe' },
  { id: 'FL-1.5.3', chapter: 1, kLevel: 'K2', titleEn: 'Distinguish the benefits and drawbacks of independence of testing', titleFr: 'Distinguer les avantages et inconvénients de l\'indépendance des tests' },

  // Chapter 2 (10 LOs)
  { id: 'FL-2.1.1', chapter: 2, kLevel: 'K2', titleEn: 'Explain the impact of the chosen software development lifecycle on testing', titleFr: 'Expliquer l\'impact du cycle de vie logiciel choisi sur les tests' },
  { id: 'FL-2.1.2', chapter: 2, kLevel: 'K1', titleEn: 'Recall good testing practices that apply to all software development lifecycles', titleFr: 'Rappeler les bonnes pratiques de test applicables à tout cycle de vie' },
  { id: 'FL-2.1.3', chapter: 2, kLevel: 'K1', titleEn: 'Recall the examples of test-first approaches to development', titleFr: 'Rappeler les exemples d\'approches de développement pilotées par les tests' },
  { id: 'FL-2.1.4', chapter: 2, kLevel: 'K2', titleEn: 'Summarize how DevOps might have an impact on testing', titleFr: 'Résumer l\'impact de DevOps sur les tests' },
  { id: 'FL-2.1.5', chapter: 2, kLevel: 'K2', titleEn: 'Explain shift left', titleFr: 'Expliquer le shift left' },
  { id: 'FL-2.1.6', chapter: 2, kLevel: 'K2', titleEn: 'Explain how retrospectives can be used as a mechanism for process improvement', titleFr: 'Expliquer comment les rétrospectives améliorent le processus' },
  { id: 'FL-2.2.1', chapter: 2, kLevel: 'K2', titleEn: 'Distinguish the different test levels', titleFr: 'Distinguer les différents niveaux de test' },
  { id: 'FL-2.2.2', chapter: 2, kLevel: 'K2', titleEn: 'Distinguish the different test types', titleFr: 'Distinguer les différents types de test' },
  { id: 'FL-2.2.3', chapter: 2, kLevel: 'K2', titleEn: 'Distinguish confirmation testing from regression testing', titleFr: 'Distinguer les tests de confirmation des tests de régression' },
  { id: 'FL-2.3.1', chapter: 2, kLevel: 'K2', titleEn: 'Summarize maintenance testing and its triggers', titleFr: 'Résumer les tests de maintenance et leurs déclencheurs' },

  // Chapter 3 (8 LOs)
  { id: 'FL-3.1.1', chapter: 3, kLevel: 'K1', titleEn: 'Recognize types of work products that can be examined by static testing', titleFr: 'Reconnaître les produits d\'activité examinables par test statique' },
  { id: 'FL-3.1.2', chapter: 3, kLevel: 'K2', titleEn: 'Explain the value of static testing', titleFr: 'Expliquer la valeur des tests statiques' },
  { id: 'FL-3.1.3', chapter: 3, kLevel: 'K2', titleEn: 'Compare and contrast static testing and dynamic testing', titleFr: 'Comparer et opposer tests statiques et tests dynamiques' },
  { id: 'FL-3.2.1', chapter: 3, kLevel: 'K1', titleEn: 'Identify the benefits of early and frequent stakeholder feedback', titleFr: 'Identifier les bénéfices des retours précoces et fréquents des parties prenantes' },
  { id: 'FL-3.2.2', chapter: 3, kLevel: 'K2', titleEn: 'Summarize the activities of the review process', titleFr: 'Résumer les activités du processus de revue' },
  { id: 'FL-3.2.3', chapter: 3, kLevel: 'K1', titleEn: 'Recall which responsibilities are assigned to the principal roles when performing reviews', titleFr: 'Rappeler les responsabilités des principaux rôles en revue' },
  { id: 'FL-3.2.4', chapter: 3, kLevel: 'K2', titleEn: 'Compare and contrast the different review types', titleFr: 'Comparer et opposer les différents types de revue' },
  { id: 'FL-3.2.5', chapter: 3, kLevel: 'K1', titleEn: 'Recall the factors that contribute to a successful review', titleFr: 'Rappeler les facteurs de succès d\'une revue' },

  // Chapter 4 (14 LOs)
  { id: 'FL-4.1.1', chapter: 4, kLevel: 'K2', titleEn: 'Distinguish black-box test techniques, white-box test techniques and experience-based test techniques', titleFr: 'Distinguer techniques boîte noire, boîte blanche et basées sur l\'expérience' },
  { id: 'FL-4.2.1', chapter: 4, kLevel: 'K3', titleEn: 'Use equivalence partitioning to derive test cases', titleFr: 'Utiliser les partitions d\'équivalence pour concevoir des cas de test' },
  { id: 'FL-4.2.2', chapter: 4, kLevel: 'K3', titleEn: 'Use boundary value analysis to derive test cases', titleFr: 'Utiliser l\'analyse des valeurs limites pour concevoir des cas de test' },
  { id: 'FL-4.2.3', chapter: 4, kLevel: 'K3', titleEn: 'Use decision table testing to derive test cases', titleFr: 'Utiliser les tables de décision pour concevoir des cas de test' },
  { id: 'FL-4.2.4', chapter: 4, kLevel: 'K3', titleEn: 'Use state transition testing to derive test cases', titleFr: 'Utiliser les tests de transition d\'états pour concevoir des cas de test' },
  { id: 'FL-4.3.1', chapter: 4, kLevel: 'K2', titleEn: 'Explain statement testing', titleFr: 'Expliquer le test des instructions' },
  { id: 'FL-4.3.2', chapter: 4, kLevel: 'K2', titleEn: 'Explain branch testing', titleFr: 'Expliquer le test des branches' },
  { id: 'FL-4.3.3', chapter: 4, kLevel: 'K2', titleEn: 'Explain the value of white-box testing', titleFr: 'Expliquer la valeur des tests boîte blanche' },
  { id: 'FL-4.4.1', chapter: 4, kLevel: 'K2', titleEn: 'Explain error guessing', titleFr: 'Expliquer l\'estimation d\'erreurs' },
  { id: 'FL-4.4.2', chapter: 4, kLevel: 'K2', titleEn: 'Explain exploratory testing', titleFr: 'Expliquer les tests exploratoires' },
  { id: 'FL-4.4.3', chapter: 4, kLevel: 'K2', titleEn: 'Explain checklist-based testing', titleFr: 'Expliquer les tests basés sur des listes de contrôle' },
  { id: 'FL-4.5.1', chapter: 4, kLevel: 'K2', titleEn: 'Explain how to write user stories in collaboration with developers and business representatives', titleFr: 'Expliquer la rédaction collaborative des user stories' },
  { id: 'FL-4.5.2', chapter: 4, kLevel: 'K2', titleEn: 'Classify the different options for writing acceptance criteria', titleFr: 'Classer les formats de rédaction des critères d\'acceptation' },
  { id: 'FL-4.5.3', chapter: 4, kLevel: 'K3', titleEn: 'Use acceptance test-driven development (ATDD) to derive test cases', titleFr: 'Utiliser l\'ATDD pour concevoir des cas de test' },

  // Chapter 5 (16 LOs)
  { id: 'FL-5.1.1', chapter: 5, kLevel: 'K2', titleEn: 'Exemplify the purpose and content of a test plan', titleFr: 'Illustrer l\'objectif et le contenu d\'un plan de test' },
  { id: 'FL-5.1.2', chapter: 5, kLevel: 'K1', titleEn: 'Recognize how a tester adds value to iteration and release planning', titleFr: 'Reconnaître l\'apport du testeur à la planification d\'itération et de livraison' },
  { id: 'FL-5.1.3', chapter: 5, kLevel: 'K2', titleEn: 'Compare and contrast entry criteria and exit criteria', titleFr: 'Comparer et opposer critères d\'entrée et critères de sortie' },
  { id: 'FL-5.1.4', chapter: 5, kLevel: 'K3', titleEn: 'Use estimation techniques to calculate the required test effort', titleFr: 'Utiliser les techniques d\'estimation pour calculer l\'effort de test' },
  { id: 'FL-5.1.5', chapter: 5, kLevel: 'K3', titleEn: 'Apply test case prioritization', titleFr: 'Appliquer la priorisation des cas de test' },
  { id: 'FL-5.1.6', chapter: 5, kLevel: 'K1', titleEn: 'Recall the concepts of the test pyramid', titleFr: 'Rappeler les concepts de la pyramide de tests' },
  { id: 'FL-5.1.7', chapter: 5, kLevel: 'K2', titleEn: 'Summarize the testing quadrants and their relationships with test levels and test types', titleFr: 'Résumer les quadrants de test et leurs liens avec niveaux et types' },
  { id: 'FL-5.2.1', chapter: 5, kLevel: 'K1', titleEn: 'Identify risk level by using risk likelihood and risk impact', titleFr: 'Identifier le niveau de risque à partir de la probabilité et de l\'impact' },
  { id: 'FL-5.2.2', chapter: 5, kLevel: 'K2', titleEn: 'Distinguish between project risks and product risks', titleFr: 'Distinguer risques projet et risques produit' },
  { id: 'FL-5.2.3', chapter: 5, kLevel: 'K2', titleEn: 'Explain how product risk analysis may influence thoroughness and test scope', titleFr: 'Expliquer l\'influence de l\'analyse des risques produit sur l\'effort et le périmètre' },
  { id: 'FL-5.2.4', chapter: 5, kLevel: 'K2', titleEn: 'Explain what measures can be taken in response to analyzed product risks', titleFr: 'Expliquer les mesures de réponse aux risques produit analysés' },
  { id: 'FL-5.3.1', chapter: 5, kLevel: 'K1', titleEn: 'Recall metrics used for testing', titleFr: 'Rappeler les métriques utilisées pour les tests' },
  { id: 'FL-5.3.2', chapter: 5, kLevel: 'K2', titleEn: 'Summarize the purposes, content, and audiences for test reports', titleFr: 'Résumer objectifs, contenu et destinataires des rapports de test' },
  { id: 'FL-5.3.3', chapter: 5, kLevel: 'K2', titleEn: 'Exemplify how to communicate the status of testing', titleFr: 'Illustrer comment communiquer le statut des tests' },
  { id: 'FL-5.4.1', chapter: 5, kLevel: 'K2', titleEn: 'Summarize how configuration management supports testing', titleFr: 'Résumer comment la gestion de configuration soutient les tests' },
  { id: 'FL-5.5.1', chapter: 5, kLevel: 'K3', titleEn: 'Prepare a defect report', titleFr: 'Préparer un rapport de défaut' },

  // Chapter 6 (2 LOs)
  { id: 'FL-6.1.1', chapter: 6, kLevel: 'K2', titleEn: 'Explain how different types of test tools support testing', titleFr: 'Expliquer comment les différents types d\'outils soutiennent les tests' },
  { id: 'FL-6.2.1', chapter: 6, kLevel: 'K1', titleEn: 'Recall the benefits and risks of test automation', titleFr: 'Rappeler les bénéfices et les risques de l\'automatisation des tests' },
] as const;

export const LEARNING_OBJECTIVE_MAP: ReadonlyMap<string, LearningObjectiveMeta> = new Map(
  LEARNING_OBJECTIVES.map((lo) => [lo.id, lo])
);
