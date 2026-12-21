# 004 — Tâches et recette

## Tâches

- [x] **T1** — Bases de test des trois formats précédents et montants de référence, produits par ces versions (AC-6 à AC-8, AC-11)
- [x] **T2** — Tests en échec (AC-2, AC-3, AC-5 à AC-11)
- [x] **T3** — Fiche unique, rôles et protection contre la suppression (AC-2, AC-3, AC-5)
- [x] **T4** — Conversion des locataires à la lecture et à l'import (AC-6 à AC-8)
- [x] **T5** — Fusion de deux fiches (AC-9, AC-10)
- [x] **T6** — Écrans, formulaire de contrat, redirections et démo (AC-1, AC-4, AC-11)
- [x] **T7** — Vérification dans l'application
- [x] **T8** — Mise à jour de `REFERENCE.md` et du README

## Recette

Tests automatisés du 2026-12-21 : `tests/persons.test.ts`, `tests/migrate.test.ts` et `tests/merge-persons.test.ts`. Avant le code, 10 tests échouaient ; `merge-persons.test.ts` échouait en bloc car le module n'existait pas.

| Critère | Preuve                                                  | Résultat |
| ------- | ------------------------------------------------------- | -------- |
| AC-1    | Application                                             | Conforme |
| AC-2    | Test `004/AC-2` et application                          | Conforme |
| AC-3    | Test `004/AC-3` et application                          | Conforme |
| AC-4    | Application                                             | Conforme |
| AC-5    | Test `004/AC-5` et application                          | Conforme |
| AC-6    | Tests `004/AC-6` et application                         | Conforme |
| AC-7    | Tests `004/AC-7` et application                         | Conforme |
| AC-8    | Test `004/AC-6, AC-8, AC-11` (3 formats) et application | Conforme |
| AC-9    | Tests `004/AC-9` et application                         | Conforme |
| AC-10   | Test `004/AC-10` et application                         | Conforme |
| AC-11   | Test `004/AC-6, AC-8, AC-11` (3 formats) et application | Conforme |

L'isolation entre utilisateurs (AC-11) est couverte par `tests/db-core.test.ts`, qui porte maintenant sur les personnes.

**Vérification dans l'application** — navigateur Chromium sans interface, comptes et données de test, 30 contrôles dans **chacun des deux modes** (`file` avec le build de production, `local` avec l'export GitHub Pages) :

- base à l'ancien format ouverte directement : locataires convertis, Yanis réuni sur une seule fiche, « Numéro en double » et « à compléter » signalés ;
- filtres par rôle et par situation, recherche, anciennes adresses `/locataires` redirigées ;
- fiche avec les deux rôles, montants séparés ;
- personne puis bien créés depuis un contrat, sans envoyer le contrat ni perdre le locataire déjà choisi ; contrat enregistré pour un bénéficiaire, qui devient locataire ;
- fusion refusée pour un bien commun, abandonnée sans effet, puis acceptée avec la dernière saisie ;
- suppression refusée ; noms corrects sur la quittance, les loyers, le tableau de bord et les contrats ;
- démo, import des trois anciens formats, export puis import identiques ;
- aucun débordement à 360 px de large sur les quatre écrans vérifiés, aucune erreur dans la console.

**Défauts antérieurs trouvés et corrigés** :

- créer un locataire ou un bien depuis un contrat envoyait aussi le contrat et affichait ses erreurs ;
- un bien créé depuis un contrat n'y était pas sélectionné (`SelectField`).

Dans les fiches des contrats et des biens, le nom d'un locataire mène à la fiche de la personne. Dans la liste des loyers, le tableau de bord et la quittance, les noms ne sont pas des liens, comme avant.

## Clôture

- [x] `npm run check` passe
- [x] Tous les critères sont vérifiés
- [x] `docs/REFERENCE.md` est à jour (règles et limites)
- [x] Le statut est à jour dans `spec.md` et dans l'index
