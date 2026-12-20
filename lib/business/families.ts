import type { Distribution, Family, Payment, Property, UserData, UtilityBill } from "@/types"

import { roundMoney } from "@/lib/format"

import { billAccountingDate } from "./bills"
import { inRange } from "./dates"
import { isPositiveShare, splitAmount } from "./shares"

/** Période fermée ; `null` = depuis le début. */
type Range = { start: string; end: string } | null

type SharedProperty = Pick<Property, "familyId" | "shares">

function distribute(
  familyId: string,
  parts: { memberId: string; share: string }[],
  amount: number
): Distribution | null {
  const amounts = splitAmount(
    amount,
    parts.map((part) => part.share)
  )
  if (!amounts) return null
  return { familyId, parts: parts.map(({ memberId, share }, i) => ({ memberId, share, amount: amounts[i] })) }
}

/** Membres ayant une part supérieure à 0 dans un bien. */
function holders(property: SharedProperty): { memberId: string; share: string }[] {
  return (property.shares ?? []).filter((item) => isPositiveShare(item.share))
}

/** Répartition d'un loyer encaissé, selon les parts du bien. */
export function distributeRent(property: SharedProperty | undefined, amount: number): Distribution | null {
  if (!property?.familyId) return null
  return distribute(property.familyId, holders(property), amount)
}

/** Répartition d'une charge, à parts égales entre les membres ayant une part dans le bien. */
export function distributeCharge(property: SharedProperty | undefined, amount: number): Distribution | null {
  if (!property?.familyId) return null
  const members = holders(property)
  return distribute(
    property.familyId,
    members.map(({ memberId }) => ({ memberId, share: `1/${members.length}` })),
    amount
  )
}

/** Nouveau montant, avec les membres et les parts d'origine. */
export function redistribute(distribution: Distribution | null | undefined, amount: number): Distribution | null {
  return distribution ? distribute(distribution.familyId, distribution.parts, amount) : null
}

/** Charge non payée par le locataire : facture réglée par le propriétaire. */
export function isOwnerCharge(bill: Pick<UtilityBill, "status" | "paidBy">): boolean {
  return bill.status === "payée" && bill.paidBy === "propriétaire"
}

/** Opérations d'un bien qui pourraient être réparties mais ne le sont pas. */
export function undistributed(data: UserData, propertyId: string): { payments: Payment[]; bills: UtilityBill[] } {
  return {
    payments: data.payments.filter((item) => item.propertyId === propertyId && !item.distribution),
    bills: data.utilityBills.filter(
      (item) => item.propertyId === propertyId && isOwnerCharge(item) && !item.distribution
    ),
  }
}

export function undistributedCount(data: UserData, propertyId: string): { payments: number; bills: number } {
  const { payments, bills } = undistributed(data, propertyId)
  return { payments: payments.length, bills: bills.length }
}

export interface FamilyAmounts {
  rent: number
  charges: number
  /** Loyers − charges ; peut être négatif. */
  net: number
}

export interface MemberTotals extends FamilyAmounts {
  memberId: string
}

export interface FamilyTotals extends FamilyAmounts {
  members: MemberTotals[]
  /** Biens reliés à la famille, ou figurant dans une répartition de la période. */
  properties: { propertyId: string; members: MemberTotals[] }[]
}

/** Cumuls d'une famille : somme des répartitions enregistrées. */
export function familyTotals(data: UserData, familyId: string, range: Range): FamilyTotals {
  const memberIds = data.families.find((family) => family.id === familyId)?.members.map((member) => member.id) ?? []
  const amounts = new Map<string, { rent: number; charges: number }>()
  const propertyIds = new Set(
    data.properties.filter((property) => property.familyId === familyId).map((property) => property.id)
  )

  const add = (item: Payment | UtilityBill, kind: "rent" | "charges", date: string) => {
    if (item.distribution?.familyId !== familyId) return
    if (range && !inRange(date, range.start, range.end)) return
    propertyIds.add(item.propertyId)
    for (const part of item.distribution.parts) {
      const key = `${item.propertyId}::${part.memberId}`
      const entry = amounts.get(key) ?? { rent: 0, charges: 0 }
      entry[kind] = roundMoney(entry[kind] + part.amount)
      amounts.set(key, entry)
    }
  }
  data.payments.forEach((payment) => add(payment, "rent", payment.date))
  data.utilityBills.forEach((bill) => add(bill, "charges", billAccountingDate(bill)))

  const sum = (items: { rent: number; charges: number }[]): FamilyAmounts => {
    const rent = roundMoney(items.reduce((total, item) => total + item.rent, 0))
    const charges = roundMoney(items.reduce((total, item) => total + item.charges, 0))
    return { rent, charges, net: roundMoney(rent - charges) }
  }
  const properties = [...propertyIds].map((propertyId) => ({
    propertyId,
    members: memberIds.map((memberId) => {
      const entry = amounts.get(`${propertyId}::${memberId}`)
      return { memberId, ...sum(entry ? [entry] : []) }
    }),
  }))
  const members = memberIds.map((memberId) => ({
    memberId,
    ...sum(properties.flatMap((property) => property.members.filter((member) => member.memberId === memberId))),
  }))
  return { ...sum(members), members, properties }
}

function distributions(data: UserData, familyId: string): Distribution[] {
  return [...data.payments, ...data.utilityBills].flatMap((item) =>
    item.distribution?.familyId === familyId ? [item.distribution] : []
  )
}

/** Un membre ayant une part ou un historique ne peut pas être supprimé. */
export function isMemberInUse(data: UserData, familyId: string, memberId: string): boolean {
  return (
    data.properties.some(
      (property) => property.familyId === familyId && holders(property).some((item) => item.memberId === memberId)
    ) || distributions(data, familyId).some((item) => item.parts.some((part) => part.memberId === memberId))
  )
}

/** Une famille reliée à un bien ou ayant un historique ne peut pas être supprimée. */
export function isFamilyInUse(data: UserData, familyId: string): boolean {
  return data.properties.some((property) => property.familyId === familyId) || distributions(data, familyId).length > 0
}

export function memberName(member: Family["members"][number] | undefined): string {
  return member ? `${member.firstName} ${member.lastName}` : "Membre supprimé"
}
