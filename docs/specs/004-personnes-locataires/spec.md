# 004 — Une personne peut aussi être locataire

|                       |                                                                                                                                                    |
| --------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Statut**            | Livrée                                                                                                                                             |
| **Créée le**          | 2026-12-21                                                                                                                                         |
| **Validée le**        | 2026-12-21                                                                                                                                         |
| **Règles concernées** | Nouvelles : `PER-12` à `PER-15` ; modifiées : `PER-01`, `PER-10`, `PER-11`, `LOC-01`, `LOC-05`, `CTR-14`, `BIE-05`, `DON-06` ; corrigée : `LIM-13` |

## 1. Problème

Les personnes et les locataires sont deux listes séparées. Quelqu'un qui bénéficie d'un bien et en loue un doit être saisi deux fois, avec deux fiches sans lien. Rien n'indique qu'il s'agit de la même personne, et un changement de nom ou de pièce d'identité est à reporter dans les deux.

## 2. Objectif

Avoir une seule fiche par personne. Être locataire ou bénéficiaire est un **rôle**, donné par les contrats et les biens : une même personne peut avoir l'un, l'autre, les deux ou aucun.

## 3. Périmètre

**Inclus**

- Réunir personnes et locataires dans une seule liste, avec un filtre par rôle.
- Choisir n'importe quelle personne comme locataire d'un contrat.
- Montrer sur la même fiche ce qu'une personne doit comme locataire et ce qui lui revient comme bénéficiaire.
- Convertir automatiquement les locataires existants en personnes.
- Fusionner deux fiches qui concernent la même personne.

**Exclu**

- Compenser le loyer dû par une personne avec la part qui lui revient (Q4).
- Faire du garant ou du contact d'urgence une personne.

**Inchangé** : contrats, échéances, paiements, quittances, calcul des soldes (`LOC-02` à `LOC-04`) et des parts (`PER-02` à `PER-09`).

## 4. Règles de gestion

| ID                 | Aujourd'hui                                                                                                           | Après                                                                                                                                                                                                     |
| ------------------ | --------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `PER-01`           | Prénom, nom, sexe, pièce d'identité et notes.                                                                         | S'y ajoutent les informations facultatives du locataire : e-mail, téléphone, date de naissance, contact d'urgence et garant.                                                                              |
| `PER-10`, `LOC-05` | Une personne est protégée par ses biens et ses répartitions, un locataire par ses contrats.                           | Une personne ne peut pas être supprimée si elle figure sur un contrat, même terminé, si elle bénéficie d'un bien ou si elle figure dans une répartition.                                                  |
| `PER-11`           | Numéro de pièce d'identité obligatoire et unique pour les personnes ; facultatif et non contrôlé pour les locataires. | Obligatoire et unique pour tous (Q2). Une fiche convertie sans numéro ou sans sexe reste utilisable, et ces informations sont demandées à sa prochaine modification.                                      |
| `PER-12`           | —                                                                                                                     | Une personne est **locataire** si elle figure sur un contrat, et **bénéficiaire** si elle a une part dans un bien. Ces rôles se cumulent, y compris sur le même bien, et ne sont jamais saisis à la main. |
| `PER-13`           | —                                                                                                                     | La fiche présente séparément la situation de locataire (contrats, solde dû, paiements) et celle de bénéficiaire (loyers, charges, net). Les deux montants ne sont jamais additionnés ni compensés.        |
| `PER-14`           | —                                                                                                                     | Deux fiches de la même personne peuvent être **fusionnées** : contrats, paiements, biens et répartitions sont réunis sur la fiche conservée, sans changer aucun montant.                                  |
| `PER-15`           | —                                                                                                                     | La fusion est refusée si les deux fiches sont bénéficiaires du même bien : il faut d'abord corriger les parts de ce bien.                                                                                 |
| `LOC-01`           | En place, à venir, ancien ou sans contrat.                                                                            | Inchangé, mais ne concerne que les personnes ayant un contrat. « Sans contrat » disparaît.                                                                                                                |

## 5. Critères d'acceptation

**Contexte commun** — T2 Canal, loyer 850 € CC, bénéficiaires : Nadia et Yanis à 1/2 chacun.

### Une seule fiche, plusieurs rôles

#### AC-1 — Choisir une personne comme locataire

- **Étant donné** Yanis, bénéficiaire du T2 Canal
- **Quand** je crée un contrat sur un autre bien
- **Alors** Yanis est proposé comme locataire, avec sa pièce d'identité, sans nouvelle saisie
- **Et** sa fiche indique « Locataire » et « Bénéficiaire »

#### AC-2 — Être locataire et bénéficiaire du même bien

- **Étant donné** Yanis, bénéficiaire et locataire du T2 Canal
- **Quand** j'enregistre son paiement de 400 € sur une échéance de 850 € en retard
- **Alors** sa fiche montre un solde dû de 450 € comme locataire et 200 € de loyers comme bénéficiaire, sans les compenser
- **Et** Nadia a 200 € de loyers

#### AC-3 — Filtrer par rôle

- **Étant donné** une personne locataire, une bénéficiaire, une ayant les deux rôles et une sans rôle
- **Quand** j'ouvre la liste des personnes
- **Alors** je vois les quatre, avec leurs rôles
- **Et** le filtre « Locataires » en montre deux, et « Bénéficiaires » deux

#### AC-4 — Créer une personne depuis un contrat

- **Quand** je crée une personne depuis le formulaire d'un contrat
- **Alors** elle est ajoutée aux locataires de ce contrat, ma saisie est conservée et le contrat **n'est pas envoyé**

#### AC-5 — Protéger une personne

- **Étant donné** une personne sur un contrat, même terminé, bénéficiaire d'un bien ou figurant dans une répartition
- **Quand** je veux la supprimer
- **Alors** la suppression est refusée et la raison est affichée
- **Et** une personne sans aucun de ces liens peut être supprimée

### Reprise des données

#### AC-6 — Convertir les locataires

- **Étant donné** une base avec deux locataires, un contrat et des paiements
- **Quand** j'ouvre l'application après la mise à jour
- **Alors** les deux locataires sont des personnes avec toutes leurs informations : e-mail, téléphone, date de naissance, garant, contact d'urgence et notes
- **Et** contrats, échéances, soldes, paiements et quittances sont identiques
- **Et** les informations manquantes sont signalées « À compléter », et ouvrir à nouveau l'application ne crée aucun doublon

#### AC-7 — Réunir automatiquement une même personne

- **Étant donné** une personne et un locataire ayant le même numéro de pièce d'identité, le même prénom et le même nom
- **Quand** les données sont converties
- **Alors** il ne reste qu'une fiche, avec les informations et les liens des deux
- **Et** si seul le nom est identique, ou seul le numéro, les deux fiches sont conservées ; dans le second cas, elles sont signalées « Numéro en double »

#### AC-8 — Importer un ancien export

- **Quand** j'importe un export de l'une des versions précédentes : avant les familles, avec familles, ou avec personnes et locataires séparés
- **Alors** il est accepté et converti comme dans AC-6 et AC-7
- **Et** un nouvel export puis import restitue les données à l'identique

### Fusion

#### AC-9 — Fusionner deux fiches

- **Étant donné** une fiche « Yanis » locataire avec un contrat, et une autre bénéficiaire avec 425 € de loyers
- **Quand** je saisis sur l'une le numéro de pièce d'identité de l'autre
- **Alors** l'application indique que ce numéro existe déjà et propose de fusionner
- **Et** si j'accepte après avoir vu les deux fiches, il n'en reste qu'une, avec le contrat, ses paiements et les 425 €
- **Et** les informations de la fiche conservée priment, celles qui lui manquent sont reprises de l'autre, et les notes des deux sont conservées
- **Et** si je refuse, rien ne change

#### AC-10 — Fusion impossible

- **Étant donné** deux fiches bénéficiaires du même bien
- **Quand** je veux les fusionner
- **Alors** la fusion est refusée, avec le nom du bien à corriger

### Ce qui ne change pas

#### AC-11 — Autres écrans et isolation

- **Quand** j'utilise les loyers, les quittances, le tableau de bord et les fiches des biens
- **Alors** le nom des locataires et les montants sont les mêmes qu'avant, et chaque nom mène à la fiche de la personne
- **Et** un utilisateur ne voit jamais les personnes d'un autre

## 6. Interface et messages

| Écran                            | Changement                                                                                                                |
| -------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| Menu                             | « Personnes » regroupe tout ; « Locataires » disparaît (Q1)                                                               |
| Personnes (`/personnes`)         | Rôles de chacun, recherche, filtre Toutes / Locataires / Bénéficiaires ; solde dû et net dans deux colonnes distinctes    |
| Fiche personne                   | Identité et contact, puis « En tant que locataire » et « En tant que bénéficiaire », affichés seulement si le rôle existe |
| Formulaire personne              | Identité obligatoire ; section facultative « Coordonnées et garant »                                                      |
| Formulaire contrat               | Choix parmi toutes les personnes, avec leur pièce d'identité                                                              |
| Anciennes adresses `/locataires` | Redirigées vers `/personnes`                                                                                              |

| Cas                    | Message                                                                                                               |
| ---------------------- | --------------------------------------------------------------------------------------------------------------------- |
| Numéro déjà utilisé    | « Ce numéro est déjà celui de Yanis Benali. S'il s'agit de la même personne, vous pouvez fusionner les deux fiches. » |
| Confirmation de fusion | « Les contrats, paiements et parts seront réunis sur une seule fiche. Cette action est définitive. »                  |
| Fusion refusée         | « Ces deux fiches bénéficient du même bien (T2 Canal). Corrigez d'abord ses bénéficiaires. »                          |
| Suppression refusée    | « Cette personne figure sur un contrat, bénéficie d'un bien ou a un historique de répartition. »                      |

## 7. Données et compatibilité

- Une seule liste de personnes ; la liste des locataires disparaît. Chaque locataire garde son identifiant interne : contrats et paiements ne sont pas modifiés.
- Conversion automatique à la lecture et à l'import, dans les modes `file` et `local`, à la suite de celle des familles (spec 003).
- Conversion à sens unique : exporter ses données avant la mise à jour permet de revenir en arrière.
- Les contrôles restent dans l'application, pas dans l'API (`LIM-09`).

## 8. Questions ouvertes

| N°  | Question                                                                                         | Recommandation                                                                                                    | Décision                                  |
| --- | ------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------- | ----------------------------------------- |
| Q1  | Garde-t-on un menu « Locataires » séparé ?                                                       | Non : un seul menu « Personnes » avec un filtre par rôle.                                                         | Un seul menu « Personnes », le 2026-12-21 |
| Q2  | Le numéro de pièce d'identité et le sexe deviennent-ils obligatoires aussi pour les locataires ? | Oui, puisque le numéro identifie la personne. Les locataires existants restent utilisables et seront à compléter. | Oui, le 2026-12-21                        |
| Q3  | Faut-il permettre de fusionner deux fiches ?                                                     | Oui : sans fusion, une personne déjà saisie deux fois garderait deux fiches pour toujours.                        | Oui, le 2026-12-21                        |
| Q4  | Si un bénéficiaire est aussi locataire, faut-il déduire sa part de son loyer ?                   | Non : il paie son loyer entier, puis reçoit sa part. Les deux montants sont affichés séparément.                  | Non, le 2026-12-21                        |
