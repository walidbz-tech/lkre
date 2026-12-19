# 002 — Familles et répartition des loyers

|                       |                                                                                                                                              |
| --------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| **Statut**            | Livrée                                                                                                                                       |
| **Créée le**          | 2026-12-19                                                                                                                                   |
| **Validée le**        | 2026-12-19                                                                                                                                   |
| **Règles concernées** | Nouvelles : `FAM-01` à `FAM-15` ; liées : `BIE-05`, `PAI-06`, `PAI-08`, `PAI-09`, `FAC-03`, `FAC-08`, `CTR-14`, `DON-01`, `DON-02`, `DON-06` |

## 1. Problème

Un bien appartient souvent à plusieurs membres d'une même famille, avec des parts qui changent d'un bien à l'autre. L'application ne connaît que le bailleur connecté : pour savoir combien revient à chacun, il faut reprendre chaque paiement et chaque charge à la main.

## 2. Objectif

Relier chaque bien à une famille, donner à chaque membre sa part dans ce bien, et connaître à tout moment ce qui lui revient : sa part des loyers encaissés, moins sa part des charges non payées par le locataire.

## 3. Périmètre

**Inclus**

- Créer, modifier et supprimer une famille et ses membres (prénom, nom, homme ou femme).
- Relier un bien à une famille et y saisir la part de chaque membre, en **pourcentage** ou en **fraction** (`1/3`, `2/4`).
- Répartir chaque paiement de loyer selon ces parts.
- Répartir à parts égales les charges non payées par le locataire.
- Afficher pour chaque membre le cumul des loyers, des charges et le net, au total, par bien et par période.
- Ajouter une famille aux données de démonstration.

**Exclu**

- Les versements réellement effectués aux membres et le solde restant à leur verser (Q6).
- Le calcul automatique des parts selon le sexe (Q2).
- Un accès à l'application pour les membres de la famille.
- L'affichage sur le tableau de bord et la quittance, qui ne changent pas.

## 4. Règles de gestion

### Famille et parts

| ID       | Règle                                                                                                                                                                                       |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `FAM-01` | Une famille a un nom et au moins un membre. Un membre a un prénom, un nom et un sexe (homme ou femme), donné à titre d'information.                                                         |
| `FAM-02` | Un bien est relié à une famille au plus, et ce lien est facultatif. Une famille peut avoir plusieurs biens.                                                                                 |
| `FAM-03` | Les parts sont définies **bien par bien** : un même membre peut avoir 1/3 d'un bien et 1/2 d'un autre.                                                                                      |
| `FAM-04` | Une part se saisit en pourcentage (`40`, `40 %`, `33,33 %`, 2 décimales au plus) ou en fraction de nombres entiers (`1/3`, `2/4`). Les deux formes peuvent être mélangées sur un même bien. |
| `FAM-05` | Une part est comprise entre 0 et 1 (0 et 100 %). Elle est conservée telle que saisie et calculée de façon exacte : `1/3` n'est jamais arrondi à 33,33 %.                                    |
| `FAM-06` | La somme des parts d'un bien est **exactement 1** (100 %). Sinon, l'enregistrement est refusé.                                                                                              |

### Répartition

| ID       | Règle                                                                                                                                                                                                                                     |
| -------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `FAM-07` | Chaque paiement reçu sur un bien relié est réparti, charges comprises, selon les parts **en vigueur à son enregistrement**.                                                                                                               |
| `FAM-08` | Chaque facture **payée par le propriétaire** sur un bien relié est répartie **à parts égales** entre les membres ayant une part supérieure à 0 dans ce bien (Q8, Q9). Une facture à payer, ou payée par le locataire, n'est pas répartie. |
| `FAM-09` | La somme des montants répartis est toujours égale au paiement ou à la facture. Les montants sont arrondis au centime inférieur, puis les centimes restants vont aux plus forts restes et, à égalité, dans l'ordre des membres.            |
| `FAM-10` | Une répartition est acquise : changer les parts, ou la famille du bien, ne concerne que les paiements et factures suivants.                                                                                                               |
| `FAM-11` | Modifier le montant d'un paiement ou d'une facture recalcule sa répartition avec les membres et les parts d'origine. Supprimer l'un ou l'autre, ou repasser une facture à « à payer » ou « locataire », retire sa répartition.            |

### Cumul et suppressions

| ID       | Règle                                                                                                                                                                |
| -------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `FAM-12` | Net d'un membre = cumul de ses loyers − cumul de ses charges. Il peut être négatif.                                                                                  |
| `FAM-13` | Le filtre de période utilise la date du paiement et la date de paiement de la facture.                                                                               |
| `FAM-14` | Un membre ne peut pas être supprimé s'il a une part supérieure à 0 dans un bien ou s'il figure dans une répartition. Pour l'exclure de la suite, on met sa part à 0. |
| `FAM-15` | Une famille ne peut pas être supprimée si elle est reliée à un bien ou figure dans une répartition.                                                                  |

## 5. Critères d'acceptation

**Contexte commun** — famille « Benali » : Karim (homme), Nadia (femme), Yanis (homme).

| Bien     | Loyer CC | Karim | Nadia | Yanis |
| -------- | -------- | ----- | ----- | ----- |
| T2 Canal | 850 €    | 1/2   | 1/4   | 1/4   |
| Maison   | 1 000 €  | 1/3   | 1/3   | 1/3   |

### Famille et parts

#### AC-1 — Créer une famille

- **Étant donné** aucune famille
- **Quand** j'enregistre « Benali » avec ses trois membres
- **Alors** elle apparaît dans la liste avec 3 membres et aucun bien

#### AC-2 — Un membre incomplet est refusé

- **Étant donné** un membre sans prénom, sans nom ou sans sexe
- **Quand** j'enregistre la famille
- **Alors** l'erreur s'affiche sur le champ, et rien n'est enregistré

#### AC-3 — Saisir des fractions

- **Étant donné** la Maison reliée à « Benali »
- **Quand** je saisis 1/3, 1/3 et 1/3
- **Alors** le total affiché est 100 %, les parts sont enregistrées, et chacune est réaffichée « 1/3 » avec son équivalent « ≈ 33,33 % »

#### AC-4 — Mélanger les formes

- **Étant donné** le T2 Canal relié à « Benali »
- **Quand** je saisis `2/4`, `25 %` et `25`
- **Alors** le total est 100 %, les parts sont enregistrées, et `2/4` est réaffiché tel quel

#### AC-5 — La somme doit être exacte

- **Étant donné** le formulaire des parts
- **Quand** je saisis 1/2, 1/4 et 1/5
- **Alors** un message indique un total de 95 % et 5 % manquants, et rien n'est enregistré
- **Et** avec 1/2, 1/4 et 3/10, le message indique un dépassement de 5 %
- **Et** avec trois fois 33,33 %, l'enregistrement est refusé : il manque 0,01 %

#### AC-6 — Une part mal écrite est refusée

- **Étant donné** le formulaire des parts
- **Quand** je saisis `1/0`, `4/3`, `-1/2`, `1,5/3`, `120 %`, `33,333 %` ou `abc`
- **Alors** l'erreur s'affiche sur le champ, et rien n'est enregistré

#### AC-7 — Des parts différentes selon le bien

- **Étant donné** le contexte commun
- **Quand** j'enregistre un paiement de 850 € sur le T2 Canal et un de 1 000 € sur la Maison
- **Alors** Karim reçoit 425,00 € et 333,34 €, Nadia et Yanis 212,50 € et 333,33 € chacun

### Répartition des loyers

#### AC-8 — Les parts se cumulent

- **Étant donné** un paiement de 850 € sur le T2 Canal
- **Quand** j'en enregistre un second de 850 €
- **Alors** les cumuls sont 850 €, 425 € et 425 €

#### AC-9 — Un paiement partiel est réparti

- **Étant donné** le contexte commun
- **Quand** j'enregistre 400 € sur le T2 Canal
- **Alors** les parts sont 200 €, 100 € et 100 €

#### AC-10 — Aucun centime n'est perdu

- **Étant donné** un bien partagé entre deux membres à 1/2 chacun
- **Quand** j'enregistre un paiement de 1 000,01 €
- **Alors** les parts sont 500,01 € et 500,00 €

#### AC-11 — L'excédent reporté est réparti

- **Étant donné** deux échéances de 850 € à régler sur le T2 Canal
- **Quand** j'enregistre 1 700 € sur la première, avec report de l'excédent
- **Alors** les deux paiements créés sont répartis, et les cumuls sont 850 €, 425 € et 425 €

#### AC-12 — Modifier ou supprimer un paiement

- **Étant donné** un paiement réparti de 850 € sur le T2 Canal
- **Quand** je le corrige à 800 €
- **Alors** les parts deviennent 400 €, 200 € et 200 €
- **Et quand** je le supprime, les cumuls reviennent à 0 €

### Répartition des charges

#### AC-13 — Une charge non payée par le locataire est partagée à égalité

- **Étant donné** deux paiements de 850 € répartis sur le T2 Canal
- **Quand** j'enregistre une facture d'eau de 90 €, payée par le propriétaire
- **Alors** chaque membre supporte 30 €, quelle que soit sa part
- **Et** les nets sont 820 €, 395 € et 395 €

#### AC-14 — Les autres factures ne sont pas réparties

- **Étant donné** une facture de 90 € payée par le locataire, et une autre encore à payer par le propriétaire
- **Quand** je consulte la famille
- **Alors** aucune des deux n'est déduite
- **Et quand** je marque la seconde comme payée, chaque membre supporte 30 €

#### AC-15 — Une charge non divisible est répartie au centime

- **Étant donné** le contexte commun
- **Quand** j'enregistre une facture de 100 € payée par le propriétaire
- **Alors** les charges sont 33,34 €, 33,33 € et 33,33 €

#### AC-16 — Un membre sans part dans le bien ne paie pas ses charges

- **Étant donné** un bien où Karim et Nadia ont 1/2 chacun, et Yanis 0
- **Quand** j'enregistre une facture de 90 € payée par le propriétaire
- **Alors** Karim et Nadia supportent 45 € chacun, et Yanis 0 €

#### AC-17 — Modifier une facture répartie

- **Étant donné** une facture répartie de 90 €
- **Quand** je la corrige à 120 €
- **Alors** chaque membre supporte 40 €
- **Et quand** je la repasse à « à payer », à « locataire », ou la supprime, plus rien n'est déduit

### Changements dans le temps

#### AC-18 — Les nouvelles parts valent pour la suite

- **Étant donné** deux paiements de 850 € répartis à 1/2, 1/4 et 1/4
- **Quand** je passe les parts à 2/5, 2/5 et 1/5, puis enregistre un troisième paiement de 850 €
- **Alors** les cumuls sont 1 190 €, 765 € et 595 €
- **Et** corriger le premier paiement à 800 € lui donne 400 €, 200 € et 200 €

#### AC-19 — Changer la famille d'un bien

- **Étant donné** un paiement et une facture répartis à « Benali »
- **Quand** je relie le bien à une autre famille
- **Alors** les montants de « Benali » ne changent pas, et la suite va à la nouvelle famille

#### AC-20 — Relier un bien qui a déjà un historique

- **Étant donné** un bien sans famille, avec deux paiements de 850 € et une facture de 90 € payée par le propriétaire
- **Quand** je le relie à « Benali » à 1/2, 1/4 et 1/4, sans cocher « Répartir aussi l'historique »
- **Alors** les cumuls restent à 0 €
- **Et** si je coche la case, les nets sont 820 €, 395 € et 395 €

### Suppressions

#### AC-21 — Protéger les membres

- **Étant donné** que Yanis a une part dans un bien ou figure dans une répartition
- **Quand** je veux le supprimer
- **Alors** la suppression est refusée et la raison est affichée
- **Et** mettre sa part à 0 dans chaque bien est accepté si le total reste à 100 %, et son cumul est conservé

#### AC-22 — Protéger les familles

- **Étant donné** une famille reliée à un bien ou figurant dans une répartition
- **Quand** je veux la supprimer
- **Alors** la suppression est refusée et la raison est affichée
- **Et** une famille sans lien ni répartition peut être supprimée

### Affichage et données

#### AC-23 — Consulter les cumuls

- **Étant donné** des paiements et des factures sur les deux biens, en 2026 et en 2027
- **Quand** j'ouvre la fiche de la famille
- **Alors** je vois pour chaque membre loyers, charges et net, au total et par bien
- **Et** le total des membres est égal aux loyers répartis moins les charges réparties
- **Et** si je choisis 2026, seules les opérations datées de 2026 comptent

#### AC-24 — Un bien sans famille fonctionne comme avant

- **Étant donné** un bien sans famille
- **Quand** j'enregistre un paiement ou une facture
- **Alors** l'enregistrement est accepté sans répartition, et la fiche du bien indique « Aucune famille »

#### AC-25 — Compatibilité et isolation

- **Étant donné** une base ou un export créé avant ce changement
- **Quand** je l'ouvre ou l'importe
- **Alors** rien n'est perdu, et les biens n'ont pas de famille
- **Et** un nouvel export puis import restitue familles, parts et répartitions à l'identique
- **Et** un utilisateur ne voit jamais les familles d'un autre

## 6. Interface et messages

| Écran                                  | Changement                                                                                                                                      |
| -------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| Menu                                   | Nouvelle entrée « Familles »                                                                                                                    |
| Familles (`/familles`)                 | Liste : nom, nombre de membres, biens reliés, net réparti                                                                                       |
| Fiche famille (`/familles/detail?id=`) | Pour chaque membre : sexe, loyers, charges et net ; détail par bien avec sa part ; filtre de période                                            |
| Formulaire famille                     | Nom et lignes de membres à ajouter ou retirer                                                                                                   |
| Formulaire bien                        | Famille facultative, puis une part par membre, avec équivalent en pourcentage et total en direct ; case « Répartir aussi l'historique » (AC-20) |
| Fiche bien                             | Famille et part de chaque membre, ou « Aucune famille »                                                                                         |
| Historique d'un paiement, facture      | Montant de chaque membre                                                                                                                        |

| Cas                     | Message                                                                                                |
| ----------------------- | ------------------------------------------------------------------------------------------------------ |
| Total inférieur à 100 % | « Le total est de 95 %. Il manque 5 %. »                                                               |
| Total supérieur à 100 % | « Le total est de 105 %. Il dépasse de 5 %. »                                                          |
| Part mal écrite         | « Saisissez un pourcentage (40 %) ou une fraction (1/3). »                                             |
| Membre non supprimable  | « Ce membre a une part dans un bien ou un historique. Mettez sa part à 0 pour l'exclure de la suite. » |
| Famille non supprimable | « Cette famille est reliée à un bien ou a un historique de répartition. »                              |

## 7. Données et compatibilité

- Nouvelles données : les familles et leurs membres ; sur le bien, la famille et les parts ; sur chaque paiement et facture répartis, la famille, les membres, les parts et les montants.
- Les bases et exports existants restent valides, sans migration.
- Supprimer un contrat ou un bien supprime des paiements ou des factures (`CTR-14`, `BIE-05`), donc aussi leur répartition : les cumuls changent. Les messages de confirmation le préciseront.
- Comme les autres règles métier, les contrôles liés à l'historique se font dans l'application, pas dans l'API (`LIM-09`).
- Le comportement est identique dans les modes `file` et `local`.

## 8. Questions ouvertes

| N°  | Question                                                                 | Recommandation                                                                                                                                                                                | Décision                                                                                             |
| --- | ------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| Q1  | Les parts sont-elles les mêmes pour tous les biens de la famille ?       | —                                                                                                                                                                                             | Non, elles sont définies bien par bien (`FAM-03`), le 2026-12-19                                     |
| Q2  | Le sexe influence-t-il le calcul ?                                       | Non, c'est une information.                                                                                                                                                                   | Non : les parts sont saisies, le 2026-12-19                                                          |
| Q3  | Répartir le paiement charges comprises, ou le loyer seul ?               | Charges comprises.                                                                                                                                                                            | Charges comprises, le 2026-12-19                                                                     |
| Q4  | Faut-il déduire des charges ?                                            | —                                                                                                                                                                                             | Oui : celles non payées par le locataire, à parts égales entre les membres (`FAM-08`), le 2026-12-19 |
| Q5  | Les anciennes répartitions sont-elles conservées si les parts changent ? | Oui.                                                                                                                                                                                          | Oui (AC-18), le 2026-12-19                                                                           |
| Q6  | Faut-il suivre l'argent réellement versé à chaque membre ?               | Plus tard, dans une autre spec.                                                                                                                                                               | Plus tard, le 2026-12-19                                                                             |
| Q7  | La famille est-elle obligatoire pour chaque bien ?                       | Non.                                                                                                                                                                                          | Non, le 2026-12-19                                                                                   |
| Q8  | Que sont exactement les « charges non payées par le locataire » ?        | Les factures marquées « payée par le propriétaire » (AC-13). Les provisions pour charges qu'un locataire n'a pas encore réglées ne sont pas déduites : cet argent n'a été ni reçu ni dépensé. | Les factures payées par le propriétaire, le 2026-12-19                                               |
| Q9  | Un membre dont la part est de 0 dans un bien partage-t-il ses charges ?  | Non : seuls les membres ayant une part dans ce bien les partagent (AC-16).                                                                                                                    | Non (AC-16), le 2026-12-19                                                                           |
