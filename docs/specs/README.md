# Développement piloté par les spécifications (SDD)

Chaque changement de comportement est décrit, validé, puis seulement codé. Le [document de référence](../REFERENCE.md) dit ce que l'application fait **aujourd'hui** ; une spec décrit un **changement** à y apporter.

## Quand écrire une spec

| Changement                                                                                  | Spec                                         |
| ------------------------------------------------------------------------------------------- | -------------------------------------------- |
| Nouvelle fonctionnalité, règle métier ajoutée ou modifiée, correction d'une limite `LIM-xx` | **Oui**                                      |
| Modification du modèle de données, de l'API ou du calcul d'un montant                       | **Oui**                                      |
| Bug où le code contredit une règle déjà écrite                                              | Non : un test qui échoue, puis la correction |
| Texte, style, dépendance, refactorisation sans effet visible                                | Non                                          |

En cas de doute, écrire une spec courte.

## Les étapes

| Étape        | Livrable                         | Condition pour passer à la suite                       |
| ------------ | -------------------------------- | ------------------------------------------------------ |
| 1. Spécifier | `spec.md`                        | Aucune question ouverte, **validation du responsable** |
| 2. Planifier | `plan.md`                        | **Validation du responsable**                          |
| 3. Découper  | `tasks.md`                       | Chaque critère est couvert par une tâche               |
| 4. Réaliser  | Un test qui échoue, puis le code | `npm run check` passe                                  |
| 5. Recetter  | Tableau de recette de `tasks.md` | Chaque critère est vérifié, preuve à l'appui           |
| 6. Clôturer  | `REFERENCE.md` et index à jour   | La documentation correspond au code                    |

Si la réalisation révèle un manque, on corrige d'abord la spec et on la fait revalider.

## Conventions

- Un dossier par changement : `NNN-nom-court/`, numéro sur 3 chiffres jamais réutilisé. Copier `_template/`.
- **Statuts** : `Brouillon` → `Validée` → `En cours` → `Livrée`, ou `Abandonnée`.
- **Critères d'acceptation** : `AC-1`, `AC-2`… au format _Étant donné / Quand / Alors_, avec des valeurs concrètes.
- **Tests** : le nom commence par la spec et le critère, par exemple `it("001/AC-1 : …")`.
- **Règles** : citer les identifiants de `REFERENCE.md`. Une règle supprimée garde son numéro, qui n'est pas réattribué.
- Une spec livrée n'est plus modifiée : un nouveau changement donne une nouvelle spec.

## Index

| N°  | Spec                                                                       | Statut | Règles concernées                                                                           |
| --- | -------------------------------------------------------------------------- | ------ | ------------------------------------------------------------------------------------------- |
| 001 | [Protéger les échéances payées](001-echeances-payees/spec.md)              | Livrée | `ECH-08`, `QUI-03`, `CTR-15`, `LIM-02`                                                      |
| 002 | [Familles et répartition des loyers](002-familles/spec.md)                 | Livrée | `FAM-01` à `FAM-15` (nouvelles)                                                             |
| 003 | [Des personnes à la place des familles](003-personnes/spec.md)             | Livrée | `PER-01` à `PER-11` (nouvelles), `FAM-01` à `FAM-15` (supprimées)                           |
| 004 | [Une personne peut aussi être locataire](004-personnes-locataires/spec.md) | Livrée | `PER-12` à `PER-15` (nouvelles), `PER-01`, `PER-10`, `PER-11`, `LOC-01`, `LOC-05`, `LIM-13` |
