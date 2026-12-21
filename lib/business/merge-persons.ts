import type { Lease, Payment, Person, Property, UserData, UtilityBill } from "@/types"

/**
 * Réunit deux fiches d'une même personne : utilisé par la fusion demandée par
 * l'utilisateur et par la conversion des anciens locataires.
 */

type Distributed = Pick<Payment | UtilityBill, "distribution">

const unique = <T>(items: T[]) => [...new Set(items)]

/** Informations de la fiche conservée, complétées par celles de l'autre. */
export function mergePersonFields(kept: Person, other: Person): Person {
  const guarantor = [kept.guarantor, other.guarantor].find((item) => item?.name || item?.phone)
  return {
    ...kept,
    gender: kept.gender || other.gender,
    idNumber: kept.idNumber || other.idNumber,
    email: kept.email || other.email,
    phone: kept.phone || other.phone,
    birthDate: kept.birthDate || other.birthDate,
    emergencyContact: kept.emergencyContact || other.emergencyContact,
    ...(guarantor ? { guarantor } : {}),
    notes: unique([kept.notes, other.notes].filter(Boolean)).join("\n"),
  }
}

/* Chaque fonction retourne les champs à modifier, ou `null` si l'élément ne cite pas `from`. */

export function relinkLease({ tenantIds }: Pick<Lease, "tenantIds">, from: string, to: string): Partial<Lease> | null {
  if (!Array.isArray(tenantIds) || !tenantIds.includes(from)) return null
  return { tenantIds: unique(tenantIds.map((id) => (id === from ? to : id))) }
}

export function relinkProperty({ shares }: Pick<Property, "shares">, from: string, to: string) {
  if (!Array.isArray(shares) || !shares.some((item) => item?.personId === from)) return null
  return { shares: shares.map((item) => (item?.personId === from ? { ...item, personId: to } : item)) }
}

/** Les deux lignes d'une répartition commune sont conservées : aucun montant ne change. */
export function relinkDistribution({ distribution }: Distributed, from: string, to: string): Distributed | null {
  const parts = distribution?.parts
  if (!Array.isArray(parts) || !parts.some((part) => part?.personId === from)) return null
  return { distribution: { parts: parts.map((part) => (part?.personId === from ? { ...part, personId: to } : part)) } }
}

export function relinkPayment(
  payment: Pick<Payment, "tenantId" | "distribution">,
  from: string,
  to: string
): Partial<Payment> | null {
  const distribution = relinkDistribution(payment, from, to)
  if (payment.tenantId !== from) return distribution
  return { ...distribution, tenantId: to }
}

/** Bien dont les deux fiches sont bénéficiaires : la fusion est alors impossible (`PER-15`). */
export function sharedProperty(data: UserData, a: string, b: string): Property | undefined {
  const has = (property: Property, id: string) => property.shares?.some((item) => item.personId === id)
  return data.properties.find((property) => has(property, a) && has(property, b))
}
