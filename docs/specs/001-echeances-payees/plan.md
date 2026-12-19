# 001 — Plan technique

|               |                    |
| ------------- | ------------------ |
| **Spec**      | [spec.md](spec.md) |
| **Validé le** | 2026-12-19         |

## 1. Approche

Toutes les synchronisations passent par `planDueSync`. Cette fonction reçoit désormais le **montant payé** par échéance, reconnaît les échéances soldées et n'y modifie plus que la fin de période. Chaque échéance enregistre sa part de loyer et sa part de charges, que la quittance affiche telles quelles.

## 2. Fichiers concernés

| Fichier                                                        | Changement                                                                              |
| -------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| `lib/schemas.ts`                                               | `rentPart` et `chargesPart` facultatifs sur l'échéance                                  |
| `lib/business/dues.ts`                                         | Protection des échéances soldées, calcul et déduction du détail                         |
| `lib/data/operations.ts`                                       | Montants payés transmis, contrat d'avant modification, refus du changement de fréquence |
| `components/leases/lease-form.tsx`                             | Erreur sur le champ fréquence                                                           |
| `components/leases/lease-editor-page.tsx`, `lease-actions.tsx` | Messages                                                                                |
| `components/payments/receipt.tsx`                              | Lecture du détail enregistré                                                            |

## 3. Données

- Les deux champs sont facultatifs : bases et exports existants restent valides, sans migration.
- Échéance soldée sans détail : il est enregistré d'après le contrat **avant** la première modification qui le changerait.
- À l'affichage, sans détail enregistré : celui du contrat si sa somme est égale au total dû ; sinon les charges sont conservées et le loyer est ajusté.
- Pour une échéance déjà altérée par `LIM-02`, la somme est juste, mais le détail d'origine est perdu.

## 4. Décisions

| Décision                                                      | Alternative écartée             | Raison                                                                |
| ------------------------------------------------------------- | ------------------------------- | --------------------------------------------------------------------- |
| Enregistrer le détail sur l'échéance                          | Le recalculer depuis le contrat | Le contrat ne garde pas l'ancien loyer après une modification directe |
| Protéger dans `planDueSync`                                   | Protéger dans chaque écran      | Un seul point couvre toutes les synchronisations                      |
| Contrôler la fréquence dans `updateLeaseOps` et le formulaire | Le formulaire seul              | La règle reste testable sans interface                                |

Les appels directs à l'API restent sans contrôle métier (`LIM-09`).

## 5. Stratégie de test

| Critère                       | Type                                       | Emplacement               |
| ----------------------------- | ------------------------------------------ | ------------------------- |
| AC-1 à AC-14                  | Unitaire, à travers les opérations réelles | `tests/paid-dues.test.ts` |
| AC-1, AC-8, AC-13 et messages | Manuel, dans l'application                 | `tasks.md`                |

## 6. Risques

| Risque                                                     | Parade                                                                     |
| ---------------------------------------------------------- | -------------------------------------------------------------------------- |
| Une régénération réécrit inutilement d'anciennes échéances | Le détail n'est ajouté que s'il allait changer ; test d'idempotence (AC-9) |
| Perte de données à la lecture d'une ancienne base          | Champs facultatifs ; test sur une base sans détail (AC-12)                 |
