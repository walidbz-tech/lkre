# 003 — Tâches et recette

## Tâches

- [x] **T1** — Base de test au format de la spec 002, produite par l'ancienne version (AC-11, AC-12)
- [x] **T2** — Tests en échec (AC-1 à AC-3, AC-5 à AC-14)
- [x] **T3** — Personnes, bénéficiaires et répartition sans famille (AC-1 à AC-3, AC-5 à AC-10, AC-14)
- [x] **T4** — Conversion des familles à la lecture et à l'import (AC-11, AC-12)
- [x] **T5** — Écrans, création d'une personne depuis un bien et démo (AC-4, AC-13)
- [x] **T6** — Vérification dans l'application
- [x] **T7** — Mise à jour de `REFERENCE.md` et du README

## Recette

Tests automatisés du 2026-12-21 : `tests/persons.test.ts` et `tests/migrate.test.ts`. Avant le code, ces fichiers échouaient car le module n'existait pas ; les critères n'ont donc pas échoué un par un. Les règles reprises de la spec 002 gardent leurs tests `002/AC-n`.

| Critère | Preuve                                  | Résultat |
| ------- | --------------------------------------- | -------- |
| AC-1    | Tests `003/AC-1` et application         | Conforme |
| AC-2    | Test `003/AC-2` et application          | Conforme |
| AC-3    | Test `003/AC-3` et application          | Conforme |
| AC-4    | Application                             | Conforme |
| AC-5    | Test `003/AC-5` et application          | Conforme |
| AC-6    | Test `003/AC-6` et application          | Conforme |
| AC-7    | Test `003/AC-7` et application          | Conforme |
| AC-8    | Deux tests `003/AC-8` et application    | Conforme |
| AC-9    | Test `003/AC-9` et application          | Conforme |
| AC-10   | Test `003/AC-10` et application         | Conforme |
| AC-11   | Cinq tests `003/AC-11` et application   | Conforme |
| AC-12   | Quatre tests `003/AC-12` et application | Conforme |
| AC-13   | Deux tests `003/AC-13` et application   | Conforme |
| AC-14   | Test `003/AC-14` et application         | Conforme |

**Vérification dans l'application** — navigateur Chromium sans interface, comptes et données de test, dans les **deux modes** (`file` avec le build de production, `local` avec l'export GitHub Pages) :

- base à l'ancien format ouverte directement : trois personnes « à compléter », montants identiques, aucun doublon après enregistrement ;
- numéro de pièce d'identité exigé, doublon refusé malgré une écriture différente, homonyme accepté ;
- personne créée depuis le formulaire d'un bien sans perdre la saisie ni envoyer le bien ;
- facture de 31,40 € partagée à égalité (15,70 € chacun) malgré des parts de 1/3 et 2/3 ;
- bénéficiaire retiré : son cumul est conservé et sa suppression refusée ;
- export puis import identiques, ancien export converti ;
- aucune mention de famille ni débordement à 360 px de large sur les cinq écrans vérifiés, aucune erreur dans la console.

**Défaut trouvé pendant la recette et corrigé** : la page Paramètres validait le fichier importé avant sa conversion et refusait donc un export avec familles. Un test `003/AC-12` couvre maintenant ce cas.

## Clôture

- [x] `npm run check` passe
- [x] Tous les critères sont vérifiés
- [x] `docs/REFERENCE.md` est à jour (règles et limites)
- [x] Le statut est à jour dans `spec.md` et dans l'index
