# 001 — Tâches et recette

## Tâches

- [x] **T1** — Tests en échec pour tous les critères (AC-1 à AC-14)
- [x] **T2** — Protection des échéances soldées (AC-1 à AC-7, AC-9 à AC-11, AC-14)
- [x] **T3** — Détail loyer et charges, quittance (AC-8, AC-12)
- [x] **T4** — Verrouillage de la fréquence (AC-13)
- [x] **T5** — Messages de l'interface
- [x] **T6** — Vérification dans l'application
- [x] **T7** — Mise à jour de `REFERENCE.md`

## Recette

Tests automatisés : `tests/paid-dues.test.ts`, exécutés le 2026-12-19. AC-2, AC-3, AC-11, AC-14 et le second test d'AC-13 passaient déjà avant le changement : ils protègent des comportements à conserver.

| Critère | Preuve                                                                                                       | Résultat |
| ------- | ------------------------------------------------------------------------------------------------------------ | -------- |
| AC-1    | Test `001/AC-1` et application                                                                               | Conforme |
| AC-2    | Test `001/AC-2` et application                                                                               | Conforme |
| AC-3    | Test `001/AC-3`                                                                                              | Conforme |
| AC-4    | Test `001/AC-4`                                                                                              | Conforme |
| AC-5    | Test `001/AC-5`                                                                                              | Conforme |
| AC-6    | Test `001/AC-6`                                                                                              | Conforme |
| AC-7    | Test `001/AC-7`                                                                                              | Conforme |
| AC-8    | Test `001/AC-8` et application                                                                               | Conforme |
| AC-9    | Test `001/AC-9` ; « Régénérer » vérifié dans l'application, « Mettre à jour les échéances » par le test seul | Conforme |
| AC-10   | Test `001/AC-10`                                                                                             | Conforme |
| AC-11   | Test `001/AC-11`                                                                                             | Conforme |
| AC-12   | Deux tests `001/AC-12` et application                                                                        | Conforme |
| AC-13   | Deux tests `001/AC-13` et application                                                                        | Conforme |
| AC-14   | Test `001/AC-14`                                                                                             | Conforme |

**Vérification dans l'application** — build de production, mode `file`, base de test séparée, navigateur Chromium sans interface, données de démo (échéances sans détail enregistré) :

- changement de fréquence refusé avec le message prévu, rien d'enregistré ;
- loyer +100 € et charges +10 € : les 6 échéances soldées sont inchangées, les autres passent de 1 270 € à 1 380 € ;
- « Régénérer » ne modifie aucune échéance ;
- quittance identique avant et après : 1 180 € + 90 € = 1 270 € ;
- messages de modification et de révision conformes.

Le mode `local` n'a pas été vérifié dans un navigateur : il partage les mêmes opérations et le même cœur de données, couverts par les tests.

## Clôture

- [x] `npm run check` passe
- [x] Tous les critères sont vérifiés
- [x] `docs/REFERENCE.md` est à jour (règles et limites)
- [x] Le statut est à jour dans `spec.md` et dans l'index
