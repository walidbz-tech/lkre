# 003 — Plan technique

|               |                    |
| ------------- | ------------------ |
| **Spec**      | [spec.md](spec.md) |
| **Validé le** | 2026-12-21         |

## 1. Approche

Chaque membre de famille devient une personne en gardant son identifiant interne. Les parts et répartitions, qui citent déjà cet identifiant, restent donc valables sans recalcul. Le calcul des parts (`shares.ts`) ne change pas ; seuls changent ce qu'on relie au bien et la façon de cumuler.

## 2. Fichiers concernés

| Fichier                                                                           | Changement                                                                          |
| --------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| `lib/schemas.ts`, `types/index.ts`                                                | Collection `persons` à la place de `families` ; bien et répartition sans `familyId` |
| `lib/data/migrate.ts` (nouveau)                                                   | Conversion des familles en personnes                                                |
| `lib/data/db-core.ts`                                                             | Conversion appelée à la lecture et à l'import                                       |
| `lib/business/persons.ts` (remplace `families.ts`)                                | Répartitions, cumuls par personne, numéro unique, contrôle de suppression           |
| `lib/data/operations.ts`                                                          | Enregistrer et supprimer une personne ; répartition sans famille                    |
| `app/(app)/personnes/`, `components/persons/` (remplacent `familles`, `families`) | Liste, fiche, formulaire, suppression                                               |
| `components/properties/`                                                          | Section « Bénéficiaires », création rapide d'une personne                           |
| Menu, paiements, factures, contrats, paramètres                                   | Textes et noms des bénéficiaires                                                    |
| `data/db.example.json`, `REFERENCE.md`, `README.md`                               | Démo et documentation                                                               |

## 3. Données

- Personne : `firstName`, `lastName`, `gender`, `idNumber`, `notes`. Le format enregistré accepte un `idNumber` vide, pour les personnes converties ; le formulaire l'exige.
- Bien : `shares` (`memberId` devient `personId`), sans `familyId`. Répartition : `parts`, avec le même renommage.
- La conversion s'applique à chaque lecture tant que la base contient des familles ; le nouveau format est écrit au premier enregistrement. Les identifiants étant repris, la rejouer ne crée pas de doublon.
- Les notes d'une personne acceptent 2 200 caractères : le nom de la famille s'ajoute à des notes de 2 000 caractères au plus.

## 4. Décisions

| Décision                                                              | Alternative écartée                 | Raison                                                                          |
| --------------------------------------------------------------------- | ----------------------------------- | ------------------------------------------------------------------------------- |
| Garder un identifiant interne, distinct du numéro de pièce d'identité | Utiliser le numéro comme clé        | Une pièce renouvelée change de numéro, et les personnes converties n'en ont pas |
| Convertir à la lecture                                                | Demander une action à l'utilisateur | Aucun risque d'oubli, et le même code sert à l'import                           |
| Renommer `memberId` en `personId`                                     | Garder l'ancien nom                 | Plus aucune trace des familles dans le code                                     |
| Exiger le numéro à la prochaine modification seulement                | Bloquer les biens concernés         | Les loyers doivent rester enregistrables sans attendre                          |

## 5. Stratégie de test

| Critère                          | Type                                                         | Emplacement                                           |
| -------------------------------- | ------------------------------------------------------------ | ----------------------------------------------------- |
| AC-1 à AC-3, AC-5 à AC-10, AC-14 | Unitaire, à travers les opérations réelles                   | `tests/persons.test.ts` (remplace `families.test.ts`) |
| AC-11, AC-12                     | Unitaire, sur une base et un export au format de la spec 002 | `tests/migrate.test.ts`                               |
| AC-4, AC-13 et parcours complet  | Navigateur, deux modes de stockage, mobile                   | `tasks.md`                                            |

Les tests de la spec 002 encore valables sont repris : centimes, modification et suppression d'un paiement ou d'une facture.

## 6. Risques

| Risque                                                                                           | Parade                                                                                        |
| ------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------- |
| Perte de données pendant la conversion : à la lecture, un élément invalide est ignoré (`LIM-12`) | Tests sur une base au format actuel : même nombre d'éléments et mêmes montants avant et après |
| Conversion à sens unique                                                                         | Le signaler dans la pull request : exporter ses données avant la mise à jour                  |
| Même personne dans deux familles converties : le numéro ne peut être donné qu'à une seule fiche  | Limite notée dans `REFERENCE.md` ; la fusion serait une autre spec                            |
