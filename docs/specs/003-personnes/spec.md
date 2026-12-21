# 003 — Des personnes à la place des familles

|                       |                                                                                                                                         |
| --------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| **Statut**            | Livrée                                                                                                                                  |
| **Créée le**          | 2026-12-21                                                                                                                              |
| **Validée le**        | 2026-12-21                                                                                                                              |
| **Règles concernées** | Nouvelles : `PER-01` à `PER-11` ; supprimées : `FAM-01` à `FAM-15` ; liées : `BIE-05`, `CTR-14`, `DON-01`, `DON-02`, `DON-06`, `LIM-09` |

## 1. Problème

Un bien doit être relié à une famille entière. Or, dans un héritage, certains membres seulement en bénéficient, et ils ne sont pas les mêmes d'un bien à l'autre. Il faut alors saisir une part de 0 pour les autres, ou créer une famille par bien. Dans ce second cas, une même personne existe plusieurs fois et son cumul total n'est visible nulle part.

## 2. Objectif

Supprimer la notion de famille. Chaque personne existe une seule fois ; sur chaque bien, on choisit uniquement celles qui en bénéficient, avec leur part. On voit pour chaque personne ce qui lui revient, tous biens confondus.

## 3. Périmètre

**Inclus**

- Créer, modifier et supprimer une personne.
- Choisir sur chaque bien ses bénéficiaires et leur part.
- Afficher les cumuls par personne : loyers, charges et net, au total, par bien et par période.
- Convertir automatiquement les familles existantes en personnes.
- Remplacer les écrans, la démo et la documentation liés aux familles.

**Exclu**

- Regrouper des personnes (par famille, par succession).
- Fusionner deux personnes en double (Q3).
- Les versements réellement effectués à chacun (spec 002, Q6).

**Inchangé** : saisie des parts en pourcentage ou en fraction, total exact de 100 %, calcul au centime, partage des charges à égalité, conservation des répartitions passées.

## 4. Règles de gestion

| ID       | Aujourd'hui                                                         | Après                                                                                                                                                                                                                                                                                                                                       |
| -------- | ------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `PER-01` | `FAM-01` : un membre n'existe que dans une famille.                 | Une personne a un prénom, un nom, un sexe (homme ou femme, à titre d'information), un **numéro de pièce d'identité** et des notes facultatives. Elle existe indépendamment des biens.                                                                                                                                                       |
| `PER-02` | `FAM-02` : un bien est relié à une famille au plus.                 | Un bien a zéro, un ou plusieurs **bénéficiaires**, choisis parmi les personnes. Une personne y figure une seule fois. Sans bénéficiaire, rien n'est réparti.                                                                                                                                                                                |
| `PER-03` | `FAM-03` : une part par membre de la famille, 0 possible.           | Une part par bénéficiaire, définie bien par bien et **supérieure à 0**. Pour exclure quelqu'un, on le retire du bien.                                                                                                                                                                                                                       |
| `PER-04` | `FAM-04` à `FAM-06`                                                 | Inchangé : pourcentage ou fraction, conservé tel que saisi, calcul exact, total de 100 % exactement.                                                                                                                                                                                                                                        |
| `PER-05` | `FAM-07`                                                            | Inchangé : chaque paiement est réparti, charges comprises, selon les parts en vigueur à son enregistrement.                                                                                                                                                                                                                                 |
| `PER-06` | `FAM-08` : à égalité entre les membres ayant une part dans le bien. | Chaque facture payée par le propriétaire est partagée à égalité entre les bénéficiaires du bien.                                                                                                                                                                                                                                            |
| `PER-07` | `FAM-09`                                                            | Inchangé : somme exacte ; centimes restants aux plus forts restes puis, à égalité, dans l'ordre des bénéficiaires.                                                                                                                                                                                                                          |
| `PER-08` | `FAM-10`, `FAM-11`                                                  | Inchangé : une répartition est acquise. Changer les bénéficiaires ou les parts ne vaut que pour la suite ; corriger un montant garde les personnes et parts d'origine.                                                                                                                                                                      |
| `PER-09` | `FAM-12`, `FAM-13` : cumuls par famille.                            | Cumuls **par personne, tous biens confondus** : loyers, charges et net, au total, par bien et par période.                                                                                                                                                                                                                                  |
| `PER-10` | `FAM-14`, `FAM-15`                                                  | Une personne bénéficiaire d'un bien ou figurant dans une répartition ne peut pas être supprimée.                                                                                                                                                                                                                                            |
| `PER-11` | —                                                                   | Une personne est identifiée par son numéro de pièce d'identité, **obligatoire et unique** ; deux personnes peuvent avoir les mêmes nom et prénom. La comparaison ignore les majuscules, les espaces et les tirets. Seules les personnes issues d'une famille peuvent ne pas en avoir encore : il est demandé à leur prochaine modification. |

## 5. Critères d'acceptation

**Contexte commun** — Karim (homme), Nadia (femme) et Yanis (homme).

| Bien     | Loyer CC | Karim | Nadia | Yanis            |
| -------- | -------- | ----- | ----- | ---------------- |
| T2 Canal | 850 €    | 1/2   | 1/2   | non bénéficiaire |
| Maison   | 1 000 €  | 1/3   | 1/3   | 1/3              |

### Personnes et bénéficiaires

#### AC-1 — Gérer les personnes

- **Quand** je crée Karim avec prénom, nom, sexe et numéro de pièce d'identité
- **Alors** il apparaît dans la liste des personnes sans être relié à un bien, et je peux le modifier
- **Et** s'il manque l'une de ces quatre informations, l'enregistrement est refusé

#### AC-2 — Choisir seulement certaines personnes

- **Étant donné** Karim, Nadia et Yanis
- **Quand** j'ajoute Karim et Nadia au T2 Canal, à 1/2 chacun
- **Alors** le bien est enregistré sans rien saisir pour Yanis, qui n'apparaît pas sur la fiche du bien

#### AC-3 — Contrôler les bénéficiaires

- **Quand** j'enregistre un bien avec deux fois Karim, avec une part vide ou de 0, ou avec un total différent de 100 %
- **Alors** l'enregistrement est refusé et la raison est affichée

#### AC-4 — Créer une personne depuis un bien

- **Étant donné** le formulaire d'un bien en cours de saisie
- **Quand** je crée une personne depuis ce formulaire
- **Alors** elle est ajoutée aux bénéficiaires et ma saisie est conservée

#### AC-14 — Identifier une personne par sa pièce d'identité

- **Étant donné** Karim Benali, pièce d'identité `AB 123-456`
- **Quand** je crée un autre Karim Benali avec le numéro `CD789`
- **Alors** les deux personnes existent, avec des cumuls séparés, et leur numéro permet de les distinguer dans la liste et dans le choix des bénéficiaires
- **Et** créer une personne avec le numéro `ab123456` est refusé, quel que soit son nom

### Répartition et cumuls

#### AC-5 — Répartir entre les seuls bénéficiaires

- **Quand** j'enregistre 850 € de loyer et une facture de 90 € payée par le propriétaire sur le T2 Canal
- **Alors** Karim et Nadia ont chacun 425 € de loyer et 45 € de charges, et Yanis n'a rien

#### AC-6 — Cumuler tous les biens d'une personne

- **Étant donné** les opérations d'AC-5, puis 1 000 € de loyer et une facture de 100 € payée par le propriétaire sur la Maison
- **Quand** j'ouvre la fiche de chacun
- **Alors** je vois ces cumuls, avec le détail par bien :

| Personne | Loyers   | Charges | Net      |
| -------- | -------- | ------- | -------- |
| Karim    | 758,34 € | 78,34 € | 680,00 € |
| Nadia    | 758,33 € | 78,33 € | 680,00 € |
| Yanis    | 333,33 € | 33,33 € | 300,00 € |

- **Et** le filtre de période ne compte que les opérations datées de la période choisie

#### AC-7 — Changer les bénéficiaires

- **Étant donné** un paiement de 850 € réparti à 425 € pour Karim et pour Nadia
- **Quand** je remplace Nadia par Yanis sur le T2 Canal, puis j'enregistre un second paiement de 850 €
- **Alors** Nadia garde ses 425 €, Yanis a 425 € et Karim 850 €
- **Et** si je corrige le premier paiement à 800 €, il est réparti à 400 € pour Karim et 400 € pour Nadia

#### AC-8 — Ajouter des bénéficiaires à un bien qui a un historique

- **Étant donné** un bien sans bénéficiaire, avec un paiement de 850 €
- **Quand** j'ajoute Karim et Nadia à 1/2 chacun
- **Alors** ce paiement n'est réparti que si je coche « Répartir aussi l'historique »

#### AC-9 — Un bien sans bénéficiaire

- **Quand** j'enregistre un paiement ou une facture sur un bien sans bénéficiaire
- **Alors** l'enregistrement est accepté sans répartition, et la fiche du bien indique « Aucun bénéficiaire »

#### AC-10 — Protéger les personnes

- **Étant donné** une personne bénéficiaire d'un bien, ou retirée du bien mais figurant dans une répartition
- **Quand** je veux la supprimer
- **Alors** la suppression est refusée et la raison est affichée
- **Et** une personne sans bien ni répartition peut être supprimée

### Reprise des données

#### AC-11 — Convertir les familles existantes

- **Étant donné** une base contenant la famille « Benali » (Karim, Nadia, Yanis), un bien aux parts `1/2`, `1/2` et `0`, un paiement et une facture répartis
- **Quand** j'ouvre l'application après la mise à jour
- **Alors** Karim, Nadia et Yanis sont des personnes, et le bien a pour bénéficiaires Karim et Nadia avec leurs parts telles que saisies
- **Et** chaque montant déjà réparti est identique
- **Et** ces personnes sont signalées « Pièce d'identité à compléter », et leurs biens continuent de fonctionner sans attendre
- **Et** le nom et les notes de la famille figurent dans leurs notes
- **Et** ouvrir à nouveau l'application ne crée aucun doublon

#### AC-12 — Importer d'anciens exports

- **Quand** j'importe un export avec familles, ou un export antérieur aux familles
- **Alors** le premier est converti comme dans AC-11 et le second est importé sans bénéficiaire
- **Et** un nouvel export puis import restitue personnes, parts et répartitions à l'identique

#### AC-13 — Plus aucune famille

- **Quand** je parcours l'application
- **Alors** ni le menu, ni les écrans, ni la démo ne mentionnent de famille
- **Et** un utilisateur ne voit jamais les personnes d'un autre

## 6. Interface et messages

| Écran                                    | Changement                                                                                                                         |
| ---------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| Menu                                     | « Personnes » remplace « Familles »                                                                                                |
| Personnes (`/personnes`)                 | Liste : nom, pièce d'identité, biens dont elle bénéficie, loyers, charges et net                                                   |
| Fiche personne (`/personnes/detail?id=`) | Cumuls, détail par bien avec sa part, filtre de période                                                                            |
| Formulaire personne                      | Prénom, nom, sexe, numéro de pièce d'identité, notes                                                                               |
| Formulaire bien                          | Section « Bénéficiaires » : ajouter ou retirer une personne, saisir sa part, total en direct, case « Répartir aussi l'historique » |
| Fiche bien                               | Bénéficiaires et parts, ou « Aucun bénéficiaire »                                                                                  |
| Paiements, factures                      | Montant de chaque personne, comme aujourd'hui                                                                                      |

Les adresses `/familles` disparaissent.

| Cas                      | Message                                                                   |
| ------------------------ | ------------------------------------------------------------------------- |
| Personne en double       | « Cette personne est déjà bénéficiaire de ce bien. »                      |
| Numéro manquant          | « Numéro de pièce d'identité requis »                                     |
| Numéro déjà utilisé      | « Ce numéro de pièce d'identité est déjà celui de Karim Benali. »         |
| Part vide ou de 0        | « Saisissez une part supérieure à 0, ou retirez cette personne. »         |
| Personne non supprimable | « Cette personne bénéficie d'un bien ou a un historique de répartition. » |

Les messages sur le total et le format des parts ne changent pas.

## 7. Données et compatibilité

- Les personnes remplacent les familles. Un bien n'a plus que ses bénéficiaires et leurs parts ; une répartition ne mentionne plus de famille.
- La conversion est automatique à la lecture et à l'import, dans les modes `file` et `local`. Les parts de 0 sont retirées ; les montants ne changent jamais.
- Le nom et les notes de la famille sont copiés dans les notes de chacun de ses membres (Q2).
- Le numéro de pièce d'identité est une donnée sensible. Il est enregistré en clair, comme celui des locataires, et figure dans l'export JSON.
- La conversion est à sens unique : une ancienne version de l'application ne saurait pas lire les personnes. Exporter ses données avant la mise à jour permet de revenir en arrière.
- Les contrôles liés à l'historique restent dans l'application, pas dans l'API (`LIM-09`).

## 8. Questions ouvertes

| N°  | Question                                                                                                           | Recommandation                                                                                                                        | Décision                                                                                              |
| --- | ------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| Q1  | Les charges payées par le propriétaire restent-elles partagées **à égalité**, même si les parts sont différentes ? | Oui, comme décidé dans la spec 002.                                                                                                   | Oui, à égalité, le 2026-12-21                                                                         |
| Q2  | Que deviennent le nom et les notes d'une famille convertie ?                                                       | Les copier dans les notes de chacun de ses membres, pour ne rien perdre.                                                              | Copiés dans les notes, le 2026-12-21                                                                  |
| Q3  | Si une même personne a été saisie dans deux familles, faut-il la fusionner ?                                       | Non : deux personnes peuvent porter le même nom. Les deux fiches sont conservées, et la fusion pourra faire l'objet d'une autre spec. | Pas de fusion ; chaque personne est identifiée par sa pièce d'identité (`PER-11`), le 2026-12-21      |
| Q4  | Garde-t-on le sexe (homme ou femme) ?                                                                              | Oui, à titre d'information, comme aujourd'hui.                                                                                        | Oui, le 2026-12-21                                                                                    |
| Q5  | Comment identifier une personne ?                                                                                  | —                                                                                                                                     | Par son numéro de pièce d'identité, même si deux personnes ont les mêmes nom et prénom, le 2026-12-21 |
