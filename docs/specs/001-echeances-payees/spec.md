# 001 — Protéger les échéances payées

|                       |                                                                     |
| --------------------- | ------------------------------------------------------------------- |
| **Statut**            | Livrée                                                              |
| **Créée le**          | 2026-12-19                                                          |
| **Validée le**        | 2026-12-19                                                          |
| **Règles concernées** | `ECH-08`, `QUI-03`, `LIM-02` ; liées : `CTR-06`, `CTR-08`, `ECH-11` |

## 1. Problème

Quand le propriétaire modifie un contrat, toutes ses échéances sont recalculées, **y compris celles déjà payées**. L'écran de modification annonce pourtant : « Les échéances non payées seront recalculées ».

Exemple : le loyer passe de 800 € à 900 € en juin. L'échéance de janvier, réglée en entier (850 €), passe à 950 € dus. Conséquences :

- elle redevient « En retard » avec un solde de 100 € ;
- le locataire apparaît débiteur, et les impayés du tableau de bord augmentent ;
- la quittance déjà remise n'est plus disponible, ou ses montants changent.

## 2. Objectif

Une échéance soldée est acquise : aucune modification ultérieure du contrat ne change ce qui était dû, ni sa quittance.

## 3. Périmètre

**Inclus**

- Toutes les synchronisations de l'échéancier : modification, révision, fin de contrat, régénération d'un contrat ou de tous.
- La cohérence des lignes loyer et charges de la quittance avec le total dû.

**Exclu**

- La réparation des échéances déjà modifiées à tort : leur montant d'origine n'est pas conservé.
- Le changement de date de début (`LIM-03`) et de bien (`LIM-07`).
- Le prorata (`LIM-05`).
- La priorité des révisions sur le formulaire (`LIM-01`).

## 4. Règles de gestion

**Définition** — une échéance est **soldée** si elle a au moins un paiement et un solde ≤ 0.

| ID                  | Aujourd'hui                                                                    | Après                                                                                                                      |
| ------------------- | ------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------- |
| `ECH-08`            | Fin, date d'échéance et montant sont mis à jour, même si l'échéance est payée. | Ils sont mis à jour si l'échéance n'est **pas soldée**. Si elle l'est, son montant et sa date d'échéance ne changent plus. |
| `QUI-03`            | Loyer et charges sont recalculés depuis le contrat à chaque affichage.         | Loyer et charges sont ceux retenus pour l'échéance ; leur somme est toujours égale au total dû.                            |
| `LIM-02`            | Limite connue.                                                                 | Supprimée.                                                                                                                 |
| `CTR-15` (nouvelle) | La fréquence est modifiable à tout moment.                                     | La fréquence n'est plus modifiable dès qu'une échéance du contrat est soldée.                                              |

## 5. Critères d'acceptation

**Contexte commun** — nous sommes le 15/06/2026. Contrat mensuel du 01/01/2026 au 31/12/2026, loyer 800 €, charges 50 €, jour 5. Janvier est soldé par un paiement de 850 €. Les autres échéances n'ont aucun paiement, sauf mention contraire.

### AC-1 — Une échéance soldée garde son montant

- **Étant donné** le contexte commun
- **Quand** je passe le loyer à 900 € dans le formulaire du contrat
- **Alors** janvier reste à 850 € dus, solde 0 €, statut « Payé »

### AC-2 — Une échéance sans paiement est recalculée

- **Étant donné** le contexte commun
- **Quand** je passe le loyer à 900 €
- **Alors** juillet passe à 950 €

### AC-3 — Une échéance partiellement payée est recalculée

- **Étant donné** que juillet a reçu 400 €
- **Quand** je passe le loyer à 900 €
- **Alors** juillet passe à 950 € dus, avec un solde de 550 €

### AC-4 — Une révision rétroactive n'affecte pas les échéances soldées

- **Étant donné** que mars est aussi soldé
- **Quand** j'enregistre une révision à 820 € avec effet au 01/02/2026
- **Alors** mars reste à 850 €, et février et avril passent à 870 €

### AC-5 — La date d'une échéance soldée est conservée

- **Étant donné** le contexte commun
- **Quand** je passe le jour d'échéance de 5 à 10
- **Alors** janvier reste dû le 05/01/2026, et juillet devient dû le 10/07/2026

### AC-6 — Une baisse de loyer ne crée pas de trop-perçu

- **Étant donné** le contexte commun
- **Quand** je passe le loyer à 700 €
- **Alors** janvier reste à 850 €, solde 0 €, et juillet passe à 750 €

### AC-7 — Un trop-perçu existant est conservé

- **Étant donné** que janvier a reçu 900 €, soit 50 € de trop-perçu
- **Quand** je passe le loyer à 900 €
- **Alors** janvier reste à 850 € dus, avec un solde de −50 €

### AC-8 — La quittance reste identique et cohérente

- **Étant donné** la quittance de janvier : loyer 800 €, charges 50 €, total dû 850 €
- **Quand** je passe le loyer à 900 € et les charges à 60 €
- **Alors** la quittance de janvier affiche toujours 800 €, 50 € et 850 €

### AC-9 — La régénération respecte la même règle

- **Étant donné** le loyer passé à 900 € et janvier resté à 850 €
- **Quand** je lance « Régénérer », puis « Mettre à jour les échéances » dans Loyers
- **Alors** janvier reste à 850 €, et la seconde exécution ne modifie rien

### AC-10 — Retirer le paiement lève la protection

- **Étant donné** le loyer passé à 900 € et janvier resté à 850 €
- **Quand** je supprime le paiement de janvier, puis régénère les échéances
- **Alors** janvier passe à 950 €

### AC-11 — Une échéance à 0 € sans paiement n'est pas protégée

- **Étant donné** un contrat créé par erreur avec un loyer et des charges à 0 €, donc des échéances « Payé » sans paiement
- **Quand** je passe le loyer à 800 €
- **Alors** toutes ses échéances passent à 800 €

### AC-12 — Les données existantes restent utilisables

- **Étant donné** une base ou un export créé avant ce changement
- **Quand** je l'ouvre ou l'importe
- **Alors** aucune échéance n'est perdue, et chaque quittance affiche des lignes dont la somme est égale au total dû

### AC-13 — La fréquence est verrouillée dès qu'une échéance est soldée

- **Étant donné** le contexte commun
- **Quand** je passe la fréquence de mensuelle à trimestrielle
- **Alors** la modification est refusée avec un message sur le champ, et rien n'est enregistré
- **Et** si aucune échéance n'est soldée, le changement reste possible

### AC-14 — La fin du contrat raccourcit la période soldée, pas son montant

- **Étant donné** que juin est aussi soldé
- **Quand** je termine le contrat au 10/06/2026
- **Alors** la période de juin devient 01/06 → 10/06, toujours due le 05/06 pour 850 €, solde 0 €

## 6. Interface et messages

| Écran                                | Aujourd'hui                                                                     | Après                                                                                                                    |
| ------------------------------------ | ------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| Modifier le contrat                  | « Les échéances non payées seront recalculées selon les nouvelles conditions. » | « Les échéances non soldées seront recalculées selon les nouvelles conditions. Les échéances soldées ne changent pas. »  |
| Réviser le loyer                     | « Les échéances à partir de la date d'effet seront recalculées. »               | « Les échéances non soldées à partir de la date d'effet seront recalculées. »                                            |
| Modifier le contrat, champ fréquence | Aucun contrôle.                                                                 | « Des échéances de ce contrat sont déjà soldées. Pour changer de fréquence, terminez-le puis créez un nouveau contrat. » |

## 7. Données et compatibilité

- Pour AC-8, la part de loyer et la part de charges doivent être connues pour chaque échéance. Aujourd'hui, seul le total est enregistré.
- Les échéances existantes n'ont pas ce détail : le plan précisera comment le déduire (AC-12).
- Le comportement est identique dans les modes `file` et `local`.

## 8. Questions ouvertes

| N°  | Question                                                                                                                                                                                                                    | Recommandation                                                                                                                  | Décision                       |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- | ------------------------------ |
| Q1  | Une échéance **partiellement** payée doit-elle être recalculée ?                                                                                                                                                            | Oui : elle n'est pas soldée, et c'est le comportement actuel (AC-3).                                                            | Oui, le 2026-12-19             |
| Q2  | Que faire si la **fréquence** change alors que des échéances sont soldées ? Aujourd'hui, en passant au trimestre, janvier soldé (850 €) devient une échéance de 2 550 €. Le figer laisserait février et mars sans échéance. | Refuser le changement de fréquence dès qu'une échéance est soldée, et inviter à terminer le contrat puis à en créer un nouveau. | Refuser (AC-13), le 2026-12-19 |
| Q3  | Si le contrat se termine pendant une période soldée, la **fin de période** doit-elle être raccourcie, y compris sur la quittance ?                                                                                          | Oui, comme aujourd'hui : seuls le montant et la date d'échéance sont figés.                                                     | Oui (AC-14), le 2026-12-19     |
| Q4  | Comment corriger une échéance soldée dont le montant était **erroné** ?                                                                                                                                                     | Supprimer le paiement, régénérer, puis le ressaisir (AC-10). Pas de nouvel écran.                                               | Procédure AC-10, le 2026-12-19 |
