# LKRE — Document de référence

Référence fonctionnelle et règles de gestion de l'application, établies à partir du code. Pour l'installation, les commandes et le déploiement, voir le [README](../README.md).

Chaque règle porte un identifiant stable (ex. `ECH-03`) à citer dans les tickets, commits et tests. **En cas de divergence, le code fait foi** : toute modification d'une règle doit mettre à jour ce document.

## Sommaire

1. [Présentation](#1-présentation)
2. [Glossaire](#2-glossaire)
3. [Modèle de données](#3-modèle-de-données)
4. [Règles transverses](#4-règles-transverses)
5. [Comptes et sessions](#5-comptes-et-sessions)
6. [Biens](#6-biens)
7. [Locataires](#7-locataires)
8. [Contrats](#8-contrats)
9. [Échéances de loyer](#9-échéances-de-loyer)
10. [Paiements](#10-paiements)
11. [Quittances et reçus](#11-quittances-et-reçus)
12. [Factures](#12-factures)
13. [Relevés de compteurs](#13-relevés-de-compteurs)
14. [Personnes et répartition](#14-personnes-et-répartition)
15. [Tableau de bord](#15-tableau-de-bord)
16. [Import, export et démo](#16-import-export-et-démo)
17. [Architecture technique](#17-architecture-technique)
18. [Limites connues et points d'attention](#18-limites-connues-et-points-dattention)

## 1. Présentation

LKRE est une application de gestion locative pour propriétaires particuliers. Un utilisateur y gère ses biens, les personnes qui les louent ou en bénéficient, ses contrats, loyers, factures d'énergie et d'eau, et relevés de compteurs.

Le parcours type : créer un bien et une personne → les lier par un contrat → l'échéancier est généré → enregistrer les paiements → éditer les quittances → suivre le tout sur le tableau de bord.

| Écran                  | Route                                                                              | Rôle                                                  |
| ---------------------- | ---------------------------------------------------------------------------------- | ----------------------------------------------------- |
| Connexion, inscription | `/connexion`, `/inscription`                                                       | Pages publiques                                       |
| Tableau de bord        | `/tableau-de-bord`                                                                 | Indicateurs, graphiques, retards                      |
| Biens                  | `/biens`, `/biens/detail?id=`                                                      | Liste et fiche                                        |
| Personnes              | `/personnes`, `/personnes/detail?id=`                                              | Locataires et bénéficiaires, solde dû et part cumulée |
| Contrats               | `/contrats`, `/contrats/nouveau`, `/contrats/modifier?id=`, `/contrats/detail?id=` | Cycle de vie du contrat                               |
| Loyers                 | `/loyers`                                                                          | Échéances et paiements                                |
| Quittance              | `/quittance?id=` (id de l'échéance)                                                | Document imprimable                                   |
| Factures               | `/factures`                                                                        | Énergie et eau                                        |
| Relevés                | `/releves`                                                                         | Index et consommations                                |
| Paramètres             | `/parametres`                                                                      | Compte, thème, sauvegarde, démo                       |

## 2. Glossaire

| Terme        | Dans le code    | Définition                                                               |
| ------------ | --------------- | ------------------------------------------------------------------------ |
| Bien         | `Property`      | Logement ou local mis en location                                        |
| Contrat      | `Lease`         | Lie un bien à un ou plusieurs locataires sur une durée                   |
| Échéance     | `RentDue`       | Somme due pour une période du contrat                                    |
| Paiement     | `Payment`       | Règlement rattaché à une échéance                                        |
| Révision     | `RentRevision`  | Changement de loyer ou de charges à une date d'effet                     |
| Facture      | `UtilityBill`   | Facture d'énergie ou d'eau d'un bien                                     |
| Relevé       | `MeterReading`  | Index d'un compteur à une date                                           |
| Personne     | `Person`        | Quelqu'un qui peut être locataire, bénéficiaire, les deux ou aucun       |
| Locataire    | `tenantIds`     | Personne figurant sur un contrat                                         |
| Bénéficiaire | `shares`        | Personne ayant une part dans un bien                                     |
| Part         | `PropertyShare` | Fraction d'un bien revenant à un bénéficiaire                            |
| Répartition  | `Distribution`  | Partage enregistré d'un paiement ou d'une charge entre les bénéficiaires |
| HC / CC      | —               | Hors charges / charges comprises (loyer + charges)                       |
| Solde        | `balance`       | Montant dû − montant payé ; négatif en cas de trop-perçu                 |

## 3. Modèle de données

```mermaid
erDiagram
  USER ||--o{ PROPERTY : "possède"
  USER ||--o{ PERSON : "possède"
  PERSON }o--o{ PROPERTY : "bénéficie de"
  PROPERTY ||--o{ LEASE : "loué par"
  PERSON }|--o{ LEASE : "loue par"
  LEASE ||--o{ RENT_DUE : "génère"
  RENT_DUE ||--o{ PAYMENT : "réglée par"
  PROPERTY ||--o{ UTILITY_BILL : "concerne"
  PROPERTY ||--o{ METER_READING : "concerne"
  LEASE |o--o{ UTILITY_BILL : "rattachée à"
  LEASE |o--o{ METER_READING : "rattaché à"
```

Toutes les entités portent `id`, `userId`, `createdAt` et `updatedAt`, gérés par le système. Source : `lib/schemas.ts`.

### Bien

| Champ                           | Contrainte                                                                                                                                         |
| ------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| `name`                          | Requis, 120 caractères max                                                                                                                         |
| `type`                          | `appartement`, `maison`, `studio`, `local commercial`, `parking`, `autre`                                                                          |
| `address`                       | Rue, ville et pays requis (pays : France par défaut) ; code postal de 3 à 10 caractères alphanumériques, espaces ou tirets ; complément facultatif |
| `surface`                       | De 0 à 100 000 m²                                                                                                                                  |
| `rooms`                         | Entier de 0 à 100                                                                                                                                  |
| `furnished`                     | Oui / non                                                                                                                                          |
| `defaultRent`, `defaultCharges` | Montants ≥ 0, préremplissent les contrats                                                                                                          |
| `purchasePrice`                 | Facultatif, informatif                                                                                                                             |
| `notes`                         | 2 000 caractères max                                                                                                                               |
| `shares`                        | Facultatif : bénéficiaires et part de chacun telle que saisie (total exact de 100 %)                                                               |

### Personne

| Champ                                                         | Contrainte                                                       |
| ------------------------------------------------------------- | ---------------------------------------------------------------- |
| `firstName`, `lastName`                                       | Requis, 80 caractères max                                        |
| `gender`                                                      | `homme` ou `femme`, informatif, requis                           |
| `idNumber`                                                    | Numéro de pièce d'identité, requis et unique, 60 caractères max  |
| `email`                                                       | Facultatif, valide ou vide                                       |
| `phone`                                                       | Facultatif, 20 caractères max : chiffres, espaces et `+ ( ) . -` |
| `birthDate`, `emergencyContact`, `guarantor` (nom, téléphone) | Facultatifs, utiles surtout pour un locataire                    |
| `notes`                                                       | 10 000 caractères max (une fusion cumule les notes)              |

`gender` et `idNumber` peuvent être vides sur une fiche convertie d'une version précédente. Les rôles ne sont pas enregistrés (`PER-12`).

### Contrat

| Champ                         | Contrainte                                                                   |
| ----------------------------- | ---------------------------------------------------------------------------- |
| `propertyId`                  | Requis                                                                       |
| `tenantIds`                   | Au moins une personne                                                        |
| `startDate`                   | Requise                                                                      |
| `endDate`                     | Facultative ; vide = durée indéterminée                                      |
| `rentAmount`, `chargesAmount` | Montants **mensuels** ≥ 0, quelle que soit la fréquence                      |
| `depositAmount`               | Dépôt de garantie ≥ 0, informatif                                            |
| `paymentDay`                  | Entier de 1 à 31 (5 par défaut)                                              |
| `paymentFrequency`            | `monthly` (défaut), `quarterly`, `semiannual`, `annual`                      |
| `contractFile`                | Pièce jointe facultative                                                     |
| `rentRevisions`               | Historique des révisions                                                     |
| `terminatedAt`                | Jour où l'action « Terminer » a été effectuée (≠ date de sortie)             |
| `status`                      | Copie du statut à la dernière écriture ; l'interface le recalcule (`CTR-01`) |

### Échéance, paiement, facture, relevé

| Entité   | Champs principaux                                                                                                                                                                                                                     |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Échéance | `leaseId`, `propertyId`, `periodStart`, `periodEnd`, `dueDate`, `amountDue` ≥ 0, et son détail `rentPart` + `chargesPart` (absent des anciennes échéances). Le statut n'est pas stocké.                                               |
| Paiement | `rentDueId`, `leaseId`, `propertyId`, `tenantId`, `amount` **> 0**, `date`, `method` (`cash`, `cheque`, `virement`), `reference`, `note`                                                                                              |
| Facture  | `propertyId`, `leaseId`, `category` (`energy`, `water`), `provider` requis, `invoiceNumber`, période, `issueDate`, `dueDate`, `amount` ≥ 0, `status` (`à payer`, `payée`), `paidDate`, `paidBy` (`propriétaire`, `locataire`), `file` |
| Relevé   | `propertyId`, `leaseId`, `type` (`electricity`, `gas`, `water`), `date`, `index` ≥ 0, `unit`, `context` (`entrée`, `sortie`, `périodique`)                                                                                            |

Un paiement ou une facture réparti porte aussi `distribution` : la part et le montant de chaque bénéficiaire.

## 4. Règles transverses

| ID       | Règle                                                                                                                                 | Source                |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------- | --------------------- |
| `GEN-01` | Chaque utilisateur ne voit et ne modifie que ses propres données (filtre sur `userId`).                                               | `lib/data/db-core.ts` |
| `GEN-02` | Une action métier produit un lot d'opérations **atomique** : tout est appliqué, ou rien.                                              | `applyBatch`          |
| `GEN-03` | Les montants sont en euros, arrondis à 2 décimales.                                                                                   | `roundMoney`          |
| `GEN-04` | Les dates métier sont des chaînes `yyyy-MM-dd`, sans heure, affichées `jj/mm/aaaa`. « Aujourd'hui » est la date locale du navigateur. | `lib/format.ts`       |
| `GEN-05` | Les saisies françaises sont acceptées : `1 234,56`, `1234.5`, `1.234,56`.                                                             | `parseFrenchNumber`   |
| `GEN-06` | Les statuts (contrat, bien, échéance, urgence de facture) sont **calculés à l'affichage** selon la date du jour.                      | `lib/business/`       |
| `GEN-07` | Pièces jointes : PDF, PNG, JPEG ou WebP, 2 Mo max, stockées en base64 avec les données.                                               | `attachmentSchema`    |
| `GEN-08` | La recherche dans les tableaux ignore la casse et les accents.                                                                        | `lib/table.ts`        |

## 5. Comptes et sessions

| ID       | Règle                                                                                                                                                     |
| -------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `AUT-01` | Inscription : nom de 2 à 80 caractères, e-mail valide, mot de passe de 8 à 128 caractères avec au moins une lettre et un chiffre, confirmation identique. |
| `AUT-02` | L'e-mail est unique et normalisé en minuscules.                                                                                                           |
| `AUT-03` | Un échec de connexion renvoie toujours « E-mail ou mot de passe incorrect », sans indiquer si le compte existe.                                           |
| `AUT-04` | Mode `file` : mot de passe haché avec bcrypt, session JWT de **7 jours** en cookie `httpOnly`, sans renouvellement automatique.                           |
| `AUT-05` | Mode `local` : mot de passe haché avec PBKDF2 (150 000 itérations), session dans le `localStorage`, sans expiration.                                      |
| `AUT-06` | Une page privée ouverte sans session redirige vers `/connexion?suivant=…`, puis vers la page demandée après connexion (chemins internes uniquement).      |
| `AUT-07` | En production (mode `file`), `AUTH_SECRET` doit faire au moins 32 caractères. En développement, un secret de repli est utilisé.                           |

Il n'existe ni réinitialisation ou changement de mot de passe, ni modification ou suppression de compte, ni rôles.

Sources : `lib/schemas.ts`, `lib/auth/`, `app/api/auth/`, `proxy.ts`, `components/auth/auth-guard.tsx`.

## 6. Biens

| ID       | Règle                                                                                                                                                                                                                                |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `BIE-01` | Un bien est **loué** s'il a un contrat actif aujourd'hui, sinon **vacant**. Un contrat à venir ne suffit pas.                                                                                                                        |
| `BIE-02` | Le loyer affiché est celui du contrat actif (CC), sinon loyer + charges par défaut.                                                                                                                                                  |
| `BIE-03` | Modifier le loyer par défaut ne change pas les contrats existants.                                                                                                                                                                   |
| `BIE-04` | La suppression est **bloquée** si le bien a un contrat actif.                                                                                                                                                                        |
| `BIE-05` | Sinon, la suppression est définitive et entraîne celle des contrats (terminés **et à venir**), échéances, paiements, factures et relevés du bien. Les personnes sont conservées, mais les montants répartis sont retirés des cumuls. |
| `BIE-06` | « Impayés » sur la fiche = somme des soldes des échéances en retard. « Total encaissé » = tous les paiements du bien.                                                                                                                |

Sources : `lib/business/leases.ts`, `deletePropertyOps`, `components/properties/`.

## 7. Locataires

Un locataire est une personne qui figure sur un contrat (`PER-12`).

| ID       | Règle                                                                                                                             |
| -------- | --------------------------------------------------------------------------------------------------------------------------------- |
| `LOC-01` | Situation d'un locataire : **en place** (contrat actif), sinon **à venir** (contrat futur), sinon **ancien** (contrats terminés). |
| `LOC-02` | Solde dû = somme des soldes des échéances **en retard** de tous ses contrats. Les échéances futures n'y figurent pas.             |
| `LOC-03` | En colocation, le solde entier est affiché pour **chaque** colocataire : il n'est pas divisé.                                     |
| `LOC-04` | Les paiements affichés sur la fiche incluent tous ceux de ses contrats, même versés par un colocataire.                           |
| `LOC-05` | La suppression est **bloquée** tant que la personne figure sur un contrat, même terminé (voir aussi `PER-10`).                    |

Sources : `lib/business/persons.ts`, `components/persons/tenant-section.tsx`.

## 8. Contrats

### Statut et durée

| ID       | Règle                                                                                                                                                                                                        |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `CTR-01` | **Terminé** si la date de fin est passée ; **à venir** si le début est futur ; **actif** sinon. Le jour de fin est encore actif.                                                                             |
| `CTR-02` | La date de fin doit être égale ou postérieure au début.                                                                                                                                                      |
| `CTR-03` | Deux contrats d'un même bien ne peuvent pas se chevaucher, **bornes incluses** : si l'un finit le 30, le suivant commence au plus tôt le 31 (ou le 1er). Sans date de fin, un contrat bloque toute la suite. |

### Création et modification

| ID       | Règle                                                                                                                                          |
| -------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| `CTR-04` | À la création, le choix du bien préremplit loyer et charges, ainsi que le dépôt de garantie (un mois de loyer HC) s'il est vide.               |
| `CTR-05` | La création enregistre en une fois le contrat, les relevés d'entrée saisis (datés du début) et l'échéancier.                                   |
| `CTR-06` | Toute modification resynchronise l'échéancier (`ECH-07` à `ECH-10`).                                                                           |
| `CTR-15` | La fréquence de paiement n'est plus modifiable dès qu'une échéance du contrat est soldée : il faut terminer le contrat et en créer un nouveau. |

### Révision du loyer

| ID       | Règle                                                                                                                                                                         |
| -------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `CTR-07` | Une révision a une date d'effet (≥ début du contrat), un nouveau loyer > 0, des charges ≥ 0 et un motif facultatif. L'ancien loyer est conservé dans l'historique.            |
| `CTR-08` | Le montant d'une échéance suit le loyer applicable **au premier jour de sa période**. Une révision au 15 juillet s'applique donc à partir de la période d'août, sans prorata. |
| `CTR-09` | Avant la première révision, l'ancien loyer de celle-ci s'applique.                                                                                                            |
| `CTR-10` | Le loyer courant du contrat (`rentAmount`) prend la nouvelle valeur **dès l'enregistrement**, même si la date d'effet est future.                                             |

### Fin et suppression

| ID       | Règle                                                                                                                                                                                                                                       |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `CTR-11` | « Terminer » fixe la date de sortie (≥ début, aujourd'hui par défaut), supprime les échéances postérieures sans paiement et enregistre les relevés de sortie saisis.                                                                        |
| `CTR-12` | Une date de sortie future est acceptée : le contrat reste actif jusqu'à cette date.                                                                                                                                                         |
| `CTR-13` | L'action n'est plus disponible sur un contrat déjà terminé.                                                                                                                                                                                 |
| `CTR-14` | Supprimer un contrat supprime ses échéances **et ses paiements**, donc aussi leurs montants dans les cumuls des bénéficiaires. Les relevés et factures sont conservés mais détachés. Pour garder l'historique, il faut terminer le contrat. |

Sources : `lib/business/leases.ts`, `lib/data/operations.ts`, `components/leases/`.

## 9. Échéances de loyer

### Génération

| ID       | Règle                                                                                                                                                                                         |
| -------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ECH-01` | Une échéance couvre 1, 3, 6 ou 12 mois selon la fréquence.                                                                                                                                    |
| `ECH-02` | Les périodes partent de la date de **début du contrat**, pas du 1er du mois : un contrat du 15 janvier donne 15/01 → 14/02.                                                                   |
| `ECH-03` | Montant dû = (loyer + charges) × nombre de mois de la période.                                                                                                                                |
| `ECH-04` | Date d'échéance = jour de paiement, dans le mois de **début de période**. Si le mois est plus court, son dernier jour est retenu (31 → 28 ou 29 février). Le loyer est donc payable d'avance. |
| `ECH-05` | Avec date de fin, l'échéancier va jusqu'à cette date. La dernière période est raccourcie, mais son **montant reste entier** (pas de prorata).                                                 |
| `ECH-06` | Sans date de fin, il va jusqu'à **12 mois après aujourd'hui**. Dans tous les cas, 600 périodes au maximum.                                                                                    |

Exemple : loyer 800 €, charges 50 €, fréquence trimestrielle, début au 1er janvier, jour 5 → échéance de 2 550 € pour la période 01/01 → 31/03, due le 05/01.

### Synchronisation

L'échéancier théorique est comparé aux échéances existantes, avec le **début de période** comme clé.

| ID       | Règle                                                                                                                                                                                                                                                                                                            |
| -------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ECH-07` | Période absente : l'échéance est créée.                                                                                                                                                                                                                                                                          |
| `ECH-08` | Période existante, échéance **non soldée** : fin, date d'échéance, montant et détail loyer / charges sont mis à jour. Échéance **soldée** (au moins un paiement et solde ≤ 0) : montant et date d'échéance ne changent plus, seule la fin de période suit le contrat. Retirer le paiement lève cette protection. |
| `ECH-09` | Échéance hors échéancier : supprimée si elle n'a aucun paiement, conservée sinon.                                                                                                                                                                                                                                |
| `ECH-10` | Relancer la synchronisation ne crée jamais de doublon.                                                                                                                                                                                                                                                           |
| `ECH-11` | Elle a lieu à la création, modification, révision ou fin du contrat, au chargement de la démo, et à la demande (« Régénérer » sur un contrat, « Mettre à jour les échéances » dans Loyers). **Aucune tâche automatique** ne l'exécute.                                                                           |

### Statut

Évalué dans cet ordre :

| ID       | Statut        | Condition                                                            |
| -------- | ------------- | -------------------------------------------------------------------- |
| `ECH-12` | **Payé**      | Solde ≤ 0                                                            |
| `ECH-13` | **En retard** | Solde > 0 et date d'échéance dépassée, même avec un paiement partiel |
| `ECH-14` | **Partiel**   | Paiement partiel, date d'échéance non dépassée                       |
| `ECH-15` | **Impayé**    | Aucun paiement, date d'échéance future ou du jour                    |

Une échéance n'est en retard qu'à partir du **lendemain** de sa date.

Sources : `lib/business/dues.ts`, `lib/business/payments.ts`.

## 10. Paiements

| ID       | Règle                                                                                                                                                                  |
| -------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `PAI-01` | Un paiement est rattaché à une échéance, qui peut en recevoir plusieurs.                                                                                               |
| `PAI-02` | Le montant est strictement positif et prérempli avec le solde restant. Valeurs par défaut : date du jour, virement, premier locataire du contrat.                      |
| `PAI-03` | « Payé par » n'est proposé que s'il y a plusieurs locataires.                                                                                                          |
| `PAI-04` | Si le montant dépasse le solde, le report de l'excédent est proposé et coché par défaut.                                                                               |
| `PAI-05` | Avec report, l'excédent solde les échéances **suivantes** du même contrat, par ordre chronologique. Les échéances antérieures, même en retard, ne sont jamais servies. |
| `PAI-06` | Le report crée un paiement distinct par échéance ; les suivants portent la note « Report d'excédent ».                                                                 |
| `PAI-07` | S'il ne reste plus rien à solder, ou sans report, le surplus reste en trop-perçu sur l'échéance choisie.                                                               |
| `PAI-08` | Modifier un paiement ne redistribue jamais l'excédent.                                                                                                                 |
| `PAI-09` | Supprimer un paiement recalcule le solde. Les paiements issus d'un même report sont indépendants : chacun se supprime séparément.                                      |

Exemple : trois échéances de 850 €, paiement de 2 000 € sur la première avec report → 850 € + 850 € + 300 € ; la troisième garde un solde de 550 €.

Sources : `allocatePayment`, `recordPaymentOps`, `components/payments/payment-dialog.tsx`.

## 11. Quittances et reçus

| ID       | Règle                                                                                                                                                                                                                                                               |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `QUI-01` | Échéance soldée → **quittance de loyer**. Sinon → **reçu de paiement partiel**, qui mentionne le reste à payer et ne vaut pas quittance.                                                                                                                            |
| `QUI-02` | L'interface ne propose le document que pour une échéance soldée. Le reçu partiel n'est accessible que par son URL.                                                                                                                                                  |
| `QUI-03` | Le document détaille loyer HC, provisions pour charges, total dû, total reçu et règlements. Loyer et charges sont ceux enregistrés sur l'échéance ; leur somme est toujours égale au total dû. Pour une ancienne échéance sans détail, ils sont déduits du contrat. |
| `QUI-04` | Le bailleur est l'utilisateur connecté (nom et e-mail). Tous les locataires du contrat sont cités.                                                                                                                                                                  |
| `QUI-05` | « Fait le » = date du dernier paiement, ou date du jour s'il n'y en a pas.                                                                                                                                                                                          |
| `QUI-06` | Le document est généré à la volée et n'est pas archivé : il reflète toujours les données actuelles.                                                                                                                                                                 |

Source : `components/payments/receipt.tsx`.

## 12. Factures

| ID       | Règle                                                                                                                                                               |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `FAC-01` | Deux catégories : **énergie** (électricité et gaz sur une même facture) et **eau**.                                                                                 |
| `FAC-02` | La fin de période doit être égale ou postérieure au début.                                                                                                          |
| `FAC-03` | Une facture payée exige une date de paiement ; repasser à « à payer » efface cette date.                                                                            |
| `FAC-04` | Sans contrat déjà rattaché, la facture est liée au contrat du bien actif au **début de la période facturée**.                                                       |
| `FAC-05` | Urgence : **payée** ; **en retard** si la date limite est dépassée ; **à payer bientôt** si elle tombe dans les 7 jours, aujourd'hui compris ; **à payer** au-delà. |
| `FAC-06` | Les factures en retard ou à payer bientôt déclenchent un rappel en haut de la page.                                                                                 |
| `FAC-07` | Date comptable = date de paiement si payée, sinon date d'émission. Elle sert aux filtres de période et au tableau de bord.                                          |
| `FAC-08` | Seules les factures **payées par le propriétaire** comptent comme dépenses.                                                                                         |
| `FAC-09` | « Marquer comme payée » utilise la date du jour.                                                                                                                    |

Les factures ne sont ni refacturées au locataire, ni rapprochées des provisions pour charges.

Sources : `lib/business/bills.ts`, `components/bills/`.

## 13. Relevés de compteurs

| ID       | Règle                                                                                                          |
| -------- | -------------------------------------------------------------------------------------------------------------- |
| `REL-01` | L'unité dépend du compteur : kWh pour l'électricité et le gaz, m³ pour l'eau.                                  |
| `REL-02` | Consommation = index − index du relevé précédent du **même bien et même type**, même si le locataire a changé. |
| `REL-03` | Le premier relevé n'a pas de consommation.                                                                     |
| `REL-04` | Un index inférieur au précédent est accepté (compteur remplacé) ; la consommation n'est alors pas calculée.    |
| `REL-05` | Sans contrat déjà rattaché, le relevé est lié au contrat du bien actif à la **date du relevé**.                |
| `REL-06` | Les totaux de la page additionnent les consommations des relevés affichés après filtrage.                      |

Un seul compteur par type et par bien est pris en charge. Les relevés ne sont pas rapprochés des factures.

Sources : `lib/business/meters.ts`, `components/readings/`.

## 14. Personnes et répartition

| ID       | Règle                                                                                                                                                                                                                                                                                                                                    |
| -------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `PER-01` | Une personne a un prénom, un nom, un sexe (sans effet sur les calculs) et un numéro de pièce d'identité ; coordonnées, date de naissance, garant, contact d'urgence et notes sont facultatifs. Elle existe indépendamment des biens et des contrats.                                                                                     |
| `PER-02` | Un bien a zéro, un ou plusieurs **bénéficiaires**, chacun une seule fois. Sans bénéficiaire, rien n'est réparti.                                                                                                                                                                                                                         |
| `PER-03` | Chaque bénéficiaire a une part **supérieure à 0**, définie bien par bien. Pour exclure une personne, on la retire du bien.                                                                                                                                                                                                               |
| `PER-04` | Une part se saisit en pourcentage (`40`, `40 %`, `33,33 %`, 2 décimales max) ou en fraction d'entiers (`1/3`). Elle est conservée telle que saisie et calculée exactement. Le total est **exactement** 100 % : trois fois `33,33 %` est refusé, trois fois `1/3` est accepté.                                                            |
| `PER-05` | Chaque paiement, charges comprises, est réparti selon les parts en vigueur à son enregistrement. Un report d'excédent répartit chaque paiement créé.                                                                                                                                                                                     |
| `PER-06` | Une facture **payée par le propriétaire** est partagée **à égalité** entre les bénéficiaires du bien, quelles que soient leurs parts. Les autres factures ne sont pas réparties.                                                                                                                                                         |
| `PER-07` | Les montants sont arrondis au centime inférieur ; les centimes restants vont aux plus forts restes puis, à égalité, dans l'ordre des bénéficiaires. La somme est toujours exacte.                                                                                                                                                        |
| `PER-08` | Une répartition est acquise : changer les bénéficiaires ou les parts ne vaut que pour la suite. Corriger un montant garde les personnes et parts d'origine. Supprimer l'opération, ou repasser la facture à « à payer » ou « locataire », retire la répartition. Changer le bien d'une facture la répartit selon le nouveau bien.        |
| `PER-09` | Les cumuls sont calculés **par personne, tous biens confondus** : loyers, charges et net (loyers − charges, parfois négatif), au total, par bien et par période (date de paiement du loyer ou de la facture).                                                                                                                            |
| `PER-10` | Une personne figurant sur un contrat, bénéficiaire d'un bien ou figurant dans une répartition ne peut pas être supprimée.                                                                                                                                                                                                                |
| `PER-11` | Le numéro de pièce d'identité identifie la personne : obligatoire et unique, sans tenir compte des majuscules, espaces et tirets. Deux personnes peuvent avoir les mêmes nom et prénom.                                                                                                                                                  |
| `PER-12` | Une personne est **locataire** si elle figure sur un contrat, **bénéficiaire** si elle a une part dans un bien. Ces rôles sont déduits, jamais saisis, et se cumulent, y compris sur le même bien.                                                                                                                                       |
| `PER-13` | Ce qu'une personne doit comme locataire et ce qui lui revient comme bénéficiaire sont affichés séparément, sans jamais être compensés.                                                                                                                                                                                                   |
| `PER-14` | Saisir sur une fiche le numéro d'une autre propose de les **fusionner**. La fiche qui portait déjà ce numéro est conservée : ses informations priment, celles qui manquent sont reprises de l'autre, les notes sont cumulées. Contrats, paiements, biens et répartitions sont réunis en une seule opération, sans changer aucun montant. |
| `PER-15` | La fusion est refusée si les deux fiches sont bénéficiaires du même bien.                                                                                                                                                                                                                                                                |

**Historique** : les opérations enregistrées avant l'ajout de bénéficiaires ne sont pas réparties, même si on les modifie. La case « Répartir aussi l'historique » du formulaire du bien les répartit selon les parts saisies ; elle est proposée tant qu'il en reste et ne touche jamais une répartition existante.

**Données des versions précédentes** : elles sont converties à la lecture et à l'import, sans changer aucun montant.

- Chaque membre d'une ancienne famille devient une personne, avec ses parts et ses répartitions ; le nom et les notes de la famille passent dans ses notes. Les règles `FAM-01` à `FAM-15` ([spec 002](specs/002-familles/spec.md)) sont supprimées.
- Chaque ancien locataire devient une personne, avec ses contrats et ses paiements. S'il a le même numéro, le même prénom et le même nom qu'une personne existante, les deux fiches sont réunies. Si seul le numéro est identique, elles sont signalées « Numéro en double ».
- Un sexe ou un numéro manquant est signalé « à compléter » et demandé à la prochaine modification.

Sources : `lib/business/shares.ts`, `lib/business/persons.ts`, `lib/business/merge-persons.ts`, `lib/data/migrate.ts`, `lib/data/operations.ts`, `components/persons/`. Décisions : [spec 003](specs/003-personnes/spec.md) et [spec 004](specs/004-personnes-locataires/spec.md).

## 15. Tableau de bord

La période est un mois, un trimestre, une année (avec navigation) ou « tout le temps » : du mois du premier événement connu à la fin du mois en cours. Un filtre par bien s'applique à l'ensemble.

### Indicateurs

| ID       | Indicateur           | Calcul                                                                                          |
| -------- | -------------------- | ----------------------------------------------------------------------------------------------- |
| `TDB-01` | Revenus encaissés    | Paiements dont la **date de paiement** est dans la période                                      |
| `TDB-02` | Dépenses             | Factures payées par le propriétaire, à leur date de paiement                                    |
| `TDB-03` | Revenu net           | Encaissés − dépenses                                                                            |
| `TDB-04` | Revenus attendus     | Montants des échéances dont la **date d'échéance** est dans la période, y compris à venir       |
| `TDB-05` | Impayés              | Soldes des échéances de la période échues, **aujourd'hui compris**                              |
| `TDB-06` | Taux de recouvrement | Payé ÷ dû sur les échéances échues de la période, trop-perçus exclus ; « — » si rien n'est échu |
| `TDB-07` | Taux d'occupation    | Jours loués ÷ jours disponibles, tous biens confondus, jusqu'à aujourd'hui au plus tard         |

Encaissé et attendu reposent sur des dates différentes : un loyer de janvier payé en février est attendu en janvier et encaissé en février.

### Listes et graphiques

| ID       | Règle                                                                                                                                                                       |
| -------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `TDB-08` | Paiements en retard : **toutes périodes confondues**, du plus ancien au plus récent (5 affichés).                                                                           |
| `TDB-09` | Prochaines échéances : non soldées, dans les 45 jours (6 max).                                                                                                              |
| `TDB-10` | Dernières opérations : paiements et factures payées par le propriétaire, jusqu'à aujourd'hui, toutes périodes (8 max).                                                      |
| `TDB-11` | Factures à payer : toutes périodes et **tous payeurs** (5 affichées).                                                                                                       |
| `TDB-12` | Graphiques : 6 derniers mois pour un mois ; par mois pour un trimestre ou une année ; pour « tout », par mois jusqu'à 18 mois, par trimestre jusqu'à 36, par année au-delà. |

Source : `lib/business/dashboard.ts`.

## 16. Import, export et démo

| ID       | Règle                                                                                                                                             |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| `DON-01` | L'export JSON contient toutes les données de l'utilisateur, pièces jointes comprises, mais ni compte ni mot de passe.                             |
| `DON-02` | L'import **remplace** toutes les données. Un fichier invalide est refusé en entier.                                                               |
| `DON-03` | Les données importées sont attribuées à l'utilisateur connecté, quel que soit le `userId` du fichier.                                             |
| `DON-04` | Un identifiant déjà utilisé par un autre compte de la même base fait échouer l'import.                                                            |
| `DON-05` | L'import ne régénère pas les échéances : utiliser « Mettre à jour les échéances ».                                                                |
| `DON-06` | La démo remplace les données actuelles par 2 biens, 4 personnes et 2 contrats, dont un avec historique, aux dates décalées vers le mois en cours. |
| `DON-07` | « Effacer toutes mes données » conserve le compte.                                                                                                |

Sources : `components/settings/settings-page.tsx`, `replaceUserData`, `prepareDemoData`.

## 17. Architecture technique

```text
Écrans (components/)
  └─ hooks/use-data.ts          lecture et écriture via TanStack Query
       ├─ lib/business/*        règles pures : statuts, échéancier, indicateurs
       ├─ lib/data/operations   actions métier → lots d'opérations
       └─ DataStore             interface unique d'accès aux données
            ├─ mode file  : routes API → data/db.json
            └─ mode local : localStorage (GitHub Pages)
                 └─ lib/data/db-core.ts   cœur commun aux deux modes
```

- Les règles métier s'exécutent **dans le navigateur**. Le serveur contrôle la session, le propriétaire, la structure des données et l'atomicité.
- Toutes les données de l'utilisateur sont chargées en une requête ; les écrans en dérivent leurs vues.
- En mode `file`, l'écriture passe par un verrou, un fichier temporaire puis un renommage.

### API (mode `file`)

| Méthode et route                                     | Rôle                                                  |
| ---------------------------------------------------- | ----------------------------------------------------- |
| `POST /api/auth/register`, `login`, `logout`         | Compte et session                                     |
| `GET /api/auth/me`                                   | Utilisateur courant ou `null`                         |
| `GET /api/data`                                      | Toutes les données de l'utilisateur                   |
| `PUT /api/data`                                      | Remplacement complet                                  |
| `POST /api/data/batch`                               | Lot atomique `{ ops: [...] }`, utilisé par les écrans |
| `GET`, `POST /api/data/{collection}`                 | Liste, création                                       |
| `GET`, `PATCH`, `DELETE /api/data/{collection}/{id}` | Lecture, modification, suppression                    |

Collections : `persons`, `properties`, `leases`, `rentDues`, `payments`, `utilityBills`, `meterReadings`.

Erreurs au format `{ error, code }` : `400` requête invalide, `401` session ou identifiants, `404` introuvable, `409` conflit, `422` données invalides. Le code `507` (stockage plein) est propre au mode `local`.

### Où modifier une règle

| Sujet                                   | Fichier                                             | Tests                                           |
| --------------------------------------- | --------------------------------------------------- | ----------------------------------------------- |
| Champs et validations                   | `lib/schemas.ts`                                    | `tests/db-core.test.ts`                         |
| Échéancier                              | `lib/business/dues.ts`                              | `tests/dues.test.ts`, `tests/paid-dues.test.ts` |
| Contrats, occupation, révisions         | `lib/business/leases.ts`                            | `tests/leases-meters.test.ts`                   |
| Consommations                           | `lib/business/meters.ts`                            | `tests/leases-meters.test.ts`                   |
| Statuts et répartition des paiements    | `lib/business/payments.ts`                          | `tests/payments.test.ts`                        |
| Indicateurs                             | `lib/business/dashboard.ts`                         | `tests/dashboard.test.ts`                       |
| Parts, répartition et cumuls            | `lib/business/shares.ts`, `lib/business/persons.ts` | `tests/shares.test.ts`, `tests/persons.test.ts` |
| Fusion de deux personnes                | `lib/business/merge-persons.ts`                     | `tests/merge-persons.test.ts`                   |
| Conversion des anciennes données        | `lib/data/migrate.ts`                               | `tests/migrate.test.ts`                         |
| Suppressions en cascade, actions métier | `lib/data/operations.ts`                            | `tests/demo-data.test.ts` (démo)                |

## 18. Limites connues et points d'attention

Comportements constatés dans le code actuel, dont certains sont probablement involontaires. Ceux marqués ✔ ont été vérifiés par exécution. Les numéros absents correspondent à des limites corrigées (`LIM-02` : [spec 001](specs/001-echeances-payees/spec.md) ; `LIM-13` : [spec 004](specs/004-personnes-locataires/spec.md)).

### Montants et échéances

| ID         | Constat                                                                                                                          | Conséquence                                                                                                 |
| ---------- | -------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| `LIM-01` ✔ | Après une révision, modifier loyer ou charges dans le formulaire du contrat ne change pas les échéances : les révisions priment. | Le récapitulatif et la fiche affichent un montant différent des échéances. Passer par « Réviser le loyer ». |
| `LIM-03` ✔ | Changer la date de début décale les périodes : les anciennes échéances payées restent à côté des nouvelles.                      | Le même mois peut être réclamé deux fois.                                                                   |
| `LIM-04` ✔ | Saisir une révision antérieure à une révision existante fausse l'historique.                                                     | Les loyers d'avant la première révision et le loyer courant deviennent incorrects.                          |
| `LIM-05` ✔ | Aucun prorata en cas d'entrée ou de sortie en cours de mois.                                                                     | Le montant de la dernière période est à corriger hors application.                                          |
| `LIM-06` ✔ | La première date d'échéance peut précéder le début du contrat (début le 15, jour 5).                                             | L'échéance est en retard dès l'entrée dans les lieux.                                                       |
| `LIM-07` ✔ | Changer le bien d'un contrat ne met pas à jour les échéances et paiements existants.                                             | Ils restent comptés sur l'ancien bien, et répartis selon ses parts.                                         |
| `LIM-08`   | L'échéancier d'un contrat sans date de fin ne s'étend pas tout seul (`ECH-11`).                                                  | Sans action pendant 12 mois, les échéances viennent à manquer.                                              |

### Contrôles et intégrité

| ID         | Constat                                                                                                                                                                                                                                                                                                                                                                | Conséquence                                                                    |
| ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| `LIM-09` ✔ | Chevauchement (`CTR-03`), ordre des dates (`CTR-02`, `FAC-02`), date de paiement obligatoire (`FAC-03`), verrouillage de la fréquence (`CTR-15`), total des parts (`PER-04`), numéro de pièce d'identité (`PER-11`) et existence des éléments liés ne sont pas vérifiés par l'API. Les blocages de suppression (`BIE-04`, `LOC-05`, `PER-10`) ne le sont pas non plus. | Un appel direct à l'API ou un import peut créer des données incohérentes.      |
| `LIM-10`   | « Terminer » ne contrôle pas le chevauchement et accepte une date postérieure à la fin prévue.                                                                                                                                                                                                                                                                         | Prolonger ainsi un contrat peut empiéter sur le suivant.                       |
| `LIM-11`   | Changer le bien d'une facture ou d'un relevé conserve l'ancien contrat rattaché.                                                                                                                                                                                                                                                                                       | Le rattachement devient incohérent.                                            |
| `LIM-12` ✔ | À la lecture de la base, les enregistrements invalides sont ignorés sans avertissement, puis perdus à l'écriture suivante.                                                                                                                                                                                                                                             | Sauvegarder `data/db.json` avant de durcir un schéma ou de l'éditer à la main. |

### Périmètre

- Le dépôt de garantie est informatif : ni encaissement ni restitution suivis.
- Pas de régularisation annuelle des charges, ni de calcul automatique de l'IRL.
- Pas d'envoi d'e-mails, de relances ou de notifications.
- Les dépenses se limitent aux factures d'énergie et d'eau : le revenu net ignore crédit, taxe foncière, travaux et assurance.
- Le mode `local` est une démonstration sans sécurité réelle, limitée par le quota du navigateur (environ 5 Mo).
