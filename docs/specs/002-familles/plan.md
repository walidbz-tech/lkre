# 002 — Plan technique

|               |                    |
| ------------- | ------------------ |
| **Spec**      | [spec.md](spec.md) |
| **Validé le** | 2026-12-19         |

## 1. Approche

Chaque paiement et chaque facture payée par le propriétaire enregistrent leur **répartition** (famille, membres, parts, montants) au moment de l'écriture. Les cumuls additionnent ces répartitions : modifier ou supprimer une opération les met à jour sans traitement supplémentaire. Les parts sont des fractions exactes, calculées en entiers.

## 2. Fichiers concernés

| Fichier                                                                 | Changement                                                                             |
| ----------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| `lib/schemas.ts`, `types/index.ts`                                      | Collection `families`, famille et parts du bien, répartition des paiements et factures |
| `lib/business/shares.ts` (nouveau)                                      | Lecture des parts, total exact, partage au centime                                     |
| `lib/business/families.ts` (nouveau)                                    | Répartitions, cumuls, contrôles de suppression                                         |
| `lib/data/operations.ts`                                                | Écriture des paiements, factures, biens et familles                                    |
| `components/families/`, `app/(app)/familles/` (nouveaux)                | Liste, fiche et formulaire                                                             |
| `components/properties/`, `payments/`, `bills/`, `leases/`, `settings/` | Parts du bien, montants par membre, messages                                           |
| `data/db.example.json`                                                  | Famille de démonstration                                                               |

## 3. Données

- Tous les nouveaux champs sont facultatifs : pas de migration.
- Bien : `familyId` (`""` = aucune) et `shares`, une part par membre, conservée telle que saisie.
- Paiement et facture : `distribution`, `null` si l'opération n'est pas répartie.
- Un champ vidé est enregistré à `""`, `[]` ou `null`, jamais `undefined` : le format JSON de l'API ignore les champs `undefined`.

## 4. Décisions

| Décision                                                           | Alternative écartée                    | Raison                                                                       |
| ------------------------------------------------------------------ | -------------------------------------- | ---------------------------------------------------------------------------- |
| Enregistrer la répartition avec l'opération                        | La recalculer à l'affichage            | Les répartitions passées doivent rester acquises (`FAM-10`)                  |
| Membres enregistrés dans la famille                                | Collection séparée                     | Une famille et ses membres s'enregistrent ensemble                           |
| Fractions en entiers (`BigInt`)                                    | Nombres décimaux                       | Trois fois 1/3 doit faire exactement 100 %                                   |
| Une opération commune par type d'écriture                          | Calcul dans chaque écran               | Aucun écran ne peut oublier la répartition                                   |
| Une opération antérieure au lien reste non répartie, même modifiée | La répartir à la première modification | Seule la case « Répartir aussi l'historique » reprend le passé (AC-20)       |
| La case reste proposée tant qu'il existe un historique non réparti | Seulement à la création du lien        | Un oubli peut être corrigé ; une répartition existante n'est jamais modifiée |

## 5. Stratégie de test

| Critère                                          | Type                                       | Emplacement              |
| ------------------------------------------------ | ------------------------------------------ | ------------------------ |
| AC-3 à AC-6, AC-10, AC-15                        | Unitaire                                   | `tests/shares.test.ts`   |
| Les autres                                       | Unitaire, à travers les opérations réelles | `tests/families.test.ts` |
| Parcours complet, deux modes de stockage, mobile | Navigateur                                 | `tasks.md`               |

## 6. Risques

| Risque                                                          | Parade                                                                 |
| --------------------------------------------------------------- | ---------------------------------------------------------------------- |
| Données incohérentes envoyées directement à l'API (`LIM-09`)    | Une opération n'est pas répartie si le total des parts n'est pas 100 % |
| Cumuls en baisse après la suppression d'un contrat ou d'un bien | Avertissement dans les confirmations                                   |
