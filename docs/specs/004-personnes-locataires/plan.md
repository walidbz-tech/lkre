# 004 — Plan technique

|               |                    |
| ------------- | ------------------ |
| **Spec**      | [spec.md](spec.md) |
| **Validé le** | 2026-12-21         |

## 1. Approche

La liste des locataires est absorbée par celle des personnes. Un locataire garde son identifiant interne : contrats (`tenantIds`) et paiements (`tenantId`) désignent alors une personne sans être modifiés. Les rôles sont déduits des contrats et des biens, jamais enregistrés. Une même fonction de fusion sert à la conversion automatique et à la fusion demandée par l'utilisateur.

## 2. Fichiers concernés

| Fichier                                              | Changement                                                                                             |
| ---------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| `lib/schemas.ts`, `types/index.ts`                   | Champs du locataire ajoutés à `Person` ; collection `tenants` supprimée                                |
| `lib/data/migrate.ts`                                | Conversion des locataires, après celle des familles                                                    |
| `lib/business/merge-persons.ts` (nouveau)            | Réunir deux fiches et leurs liens                                                                      |
| `lib/business/persons.ts`                            | Rôles, situation de locataire (reprise de `tenants.ts`), protection étendue aux contrats               |
| `lib/data/operations.ts`                             | Fusion ; enregistrement et suppression communs                                                         |
| `components/persons/`                                | Liste avec rôles, recherche et filtre ; fiche en deux parties ; formulaire complet ; fenêtre de fusion |
| `components/leases/lease-form.tsx`                   | Choix parmi les personnes ; création sans envoyer le contrat                                           |
| `components/tenants/`, `lib/business/tenants.ts`     | Supprimés, contenu repris dans `persons`                                                               |
| `app/(app)/locataires/`                              | Pages réduites à une redirection                                                                       |
| Loyers, quittance, tableau de bord, fiche bien, menu | Lecture des noms dans `persons`, liens vers la fiche personne                                          |
| `data/db.example.json`, `REFERENCE.md`, `README.md`  | Démo avec une personne ayant les deux rôles, et documentation                                          |

## 3. Données

- `Person` reçoit `email`, `phone`, `birthDate`, `emergencyContact` et `guarantor`, facultatifs. Le format enregistré accepte un sexe et un numéro vides ; le formulaire les exige.
- `tenantIds` et `tenantId` gardent leur nom : ils décrivent le rôle de la personne dans le contrat.
- La conversion s'applique à chaque lecture tant que la base contient des locataires ; le nouveau format est écrit au premier enregistrement.
- Réunion automatique, pour un même utilisateur, si le numéro (comparé comme dans `PER-11`), le prénom et le nom sont identiques. L'identifiant du locataire est conservé.

## 4. Décisions

| Décision                                                                              | Alternative écartée                             | Raison                                                                                               |
| ------------------------------------------------------------------------------------- | ----------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| Une seule liste                                                                       | Relier une fiche locataire à une fiche personne | Deux fiches à synchroniser, donc des écarts possibles                                                |
| Déduire les rôles                                                                     | Cocher « locataire » ou « bénéficiaire »        | Un rôle saisi peut contredire les contrats et les parts                                              |
| Exiger aussi le même nom pour réunir automatiquement                                  | Le numéro seul                                  | Le numéro des locataires n'était pas contrôlé : une valeur comme « en cours » réunirait des inconnus |
| Fusionner en un seul lot d'opérations                                                 | Une opération après l'autre                     | Jamais de fusion à moitié faite (`GEN-02`)                                                           |
| Bloquer l'envoi du contrat dans les formulaires ouverts par-dessus (personne et bien) | Corriger la personne seulement                  | La création d'un bien depuis un contrat a le même défaut                                             |
| Redirection dans la page, côté navigateur                                             | Règle de redirection de Next.js                 | Elle ne fonctionne pas avec l'export GitHub Pages                                                    |

## 5. Stratégie de test

| Critère                                                | Type                                                                             | Emplacement                   |
| ------------------------------------------------------ | -------------------------------------------------------------------------------- | ----------------------------- |
| AC-2, AC-3, AC-5                                       | Unitaire, à travers les opérations réelles                                       | `tests/persons.test.ts`       |
| AC-9, AC-10                                            | Unitaire                                                                         | `tests/merge-persons.test.ts` |
| AC-6 à AC-8                                            | Unitaire, sur des bases des trois formats précédents, produites par ces versions | `tests/migrate.test.ts`       |
| AC-1, AC-4, AC-11 et parcours complet, fusion comprise | Navigateur, deux modes de stockage, mobile                                       | `tasks.md`                    |

Pour AC-6 et AC-11, les soldes, les échéances et les chiffres du tableau de bord sont comparés avant et après conversion.

## 6. Risques

| Risque                                                | Parade                                                                                                                    |
| ----------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| Perte d'informations pendant la conversion (`LIM-12`) | Comparaison champ par champ avec l'ancienne base ; limite de longueur des notes adaptée au cumul de deux fiches           |
| Fusion de deux personnes différentes                  | Les deux fiches sont montrées avant confirmation ; rien n'est fusionné sans accord, sauf numéro, prénom et nom identiques |
| Un paiement réparti entre les deux fiches fusionnées  | Les deux lignes sont conservées et comptées pour la même personne : aucun montant ne change                               |
| Dépendance à la spec 003, pas encore fusionnée        | Branche issue de `feat/003-personnes` ; la PR de la 004 sera à fusionner après la #4                                      |
