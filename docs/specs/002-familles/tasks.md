# 002 — Tâches et recette

## Tâches

- [x] **T1** — Tests en échec pour tous les critères (AC-1 à AC-25)
- [x] **T2** — Données : familles, parts, répartitions (AC-1, AC-2, AC-24, AC-25)
- [x] **T3** — Lecture des parts et partage au centime (AC-3 à AC-6, AC-10, AC-15)
- [x] **T4** — Répartition des paiements et des factures (AC-7 à AC-20)
- [x] **T5** — Cumuls et protections (AC-21 à AC-23)
- [x] **T6** — Écrans et données de démonstration
- [x] **T7** — Vérification dans l'application
- [x] **T8** — Mise à jour de `REFERENCE.md` et du README

## Recette

Tests automatisés : `tests/shares.test.ts` et `tests/families.test.ts`, exécutés le 2026-12-19. Avant le code, les deux fichiers échouaient car les modules n'existaient pas ; les critères n'ont donc pas échoué un par un.

| Critère | Preuve                                | Résultat |
| ------- | ------------------------------------- | -------- |
| AC-1    | Test `002/AC-1` et application        | Conforme |
| AC-2    | Test `002/AC-2` et application        | Conforme |
| AC-3    | Test `002/AC-3` et application        | Conforme |
| AC-4    | Test `002/AC-4`                       | Conforme |
| AC-5    | Test `002/AC-5` et application        | Conforme |
| AC-6    | Test `002/AC-6` et application        | Conforme |
| AC-7    | Test `002/AC-7`                       | Conforme |
| AC-8    | Test `002/AC-8`                       | Conforme |
| AC-9    | Test `002/AC-9`                       | Conforme |
| AC-10   | Trois tests `002/AC-10`               | Conforme |
| AC-11   | Test `002/AC-11`                      | Conforme |
| AC-12   | Test `002/AC-12` et application       | Conforme |
| AC-13   | Test `002/AC-13`                      | Conforme |
| AC-14   | Test `002/AC-14` et application       | Conforme |
| AC-15   | Test `002/AC-15`                      | Conforme |
| AC-16   | Test `002/AC-16`                      | Conforme |
| AC-17   | Deux tests `002/AC-17`                | Conforme |
| AC-18   | Deux tests `002/AC-18`                | Conforme |
| AC-19   | Test `002/AC-19`                      | Conforme |
| AC-20   | Test `002/AC-20` et application       | Conforme |
| AC-21   | Deux tests `002/AC-21` et application | Conforme |
| AC-22   | Test `002/AC-22` et application       | Conforme |
| AC-23   | Test `002/AC-23` et application       | Conforme |
| AC-24   | Test `002/AC-24` et application       | Conforme |
| AC-25   | Test `002/AC-25` et application       | Conforme |

**Vérification dans l'application** — navigateur Chromium sans interface, compte de test et données de démo, dans les **deux modes** (`file` avec le build de production, `local` avec l'export GitHub Pages) :

- famille créée ; membre incomplet, total de 95 % et part `4/3` refusés avec les messages prévus ;
- parts de 1/3 acceptées, historique du bien réparti avec la case prévue ;
- facture marquée « payée » : 58,12 € répartis en 19,38 / 19,37 / 19,37 € ;
- paiement de 100,01 € à 1/2, 1/4, 1/4 : 50,01 / 25 / 25 €, puis 100 / 50 / 50 € après correction à 200 € ;
- membre et famille protégés contre la suppression ;
- export, effacement puis import : données identiques ;
- aucun débordement horizontal à 360 px de large, aucune erreur dans la console.

## Clôture

- [x] `npm run check` passe
- [x] Tous les critères sont vérifiés
- [x] `docs/REFERENCE.md` est à jour (règles et limites)
- [x] Le statut est à jour dans `spec.md` et dans l'index
