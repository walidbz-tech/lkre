import type { Distribution, Payment, Person, Property, PropertyShare, UserData, UtilityBill } from "@/types"

import { roundMoney } from "@/lib/format"

import { billAccountingDate } from "./bills"
import { inRange } from "./dates"
import { splitAmount } from "./shares"

/** Période fermée ; `null` = depuis le début. */
type Range = { start: string; end: string } | null

type SharedProperty = Pick<Property, "shares">

function distribute(parts: PropertyShare[], amount: number): Distribution | null {
  if (!parts.length) return null
  const amounts = splitAmount(
    amount,
    parts.map((part) => part.share)
  )
  return amounts && { parts: parts.map(({ personId, share }, i) => ({ personId, share, amount: amounts[i] })) }
}

/** Répartition d'un loyer encaissé, selon les parts du bien. */
export function distributeRent(property: SharedProperty | undefined, amount: number): Distribution | null {
  return distribute(property?.shares ?? [], amount)
}

/** Répartition d'une charge, à parts égales entre les bénéficiaires du bien. */
export function distributeCharge(property: SharedProperty | undefined, amount: number): Distribution | null {
  const shares = property?.shares ?? []
  return distribute(
    shares.map(({ personId }) => ({ personId, share: `1/${shares.length}` })),
    amount
  )
}

/** Nouveau montant, avec les personnes et les parts d'origine. */
export function redistribute(distribution: Distribution | null | undefined, amount: number): Distribution | null {
  return distribution ? distribute(distribution.parts, amount) : null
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

export interface PersonAmounts {
  rent: number
  charges: number
  /** Loyers − charges ; peut être négatif. */
  net: number
}

export interface PersonTotals extends PersonAmounts {
  /** Biens dont la personne bénéficie, ou figurant dans ses répartitions de la période. */
  properties: ({ propertyId: string } & PersonAmounts)[]
}

/** Cumuls d'une personne, tous biens confondus : somme de ses parts enregistrées. */
export function personTotals(data: UserData, personId: string, range: Range): PersonTotals {
  const byProperty = new Map<string, { rent: number; charges: number }>()
  for (const property of data.properties) {
    if (isBeneficiary(property, personId)) byProperty.set(property.id, { rent: 0, charges: 0 })
  }
  const add = (item: Payment | UtilityBill, kind: "rent" | "charges", date: string) => {
    if (range && !inRange(date, range.start, range.end)) return
    for (const part of item.distribution?.parts ?? []) {
      if (part.personId !== personId) continue
      const entry = byProperty.get(item.propertyId) ?? { rent: 0, charges: 0 }
      entry[kind] = roundMoney(entry[kind] + part.amount)
      byProperty.set(item.propertyId, entry)
    }
  }
  data.payments.forEach((payment) => add(payment, "rent", payment.date))
  data.utilityBills.forEach((bill) => add(bill, "charges", billAccountingDate(bill)))

  const properties = [...byProperty].map(([propertyId, { rent, charges }]) => ({
    propertyId,
    rent,
    charges,
    net: roundMoney(rent - charges),
  }))
  const rent = roundMoney(properties.reduce((total, item) => total + item.rent, 0))
  const charges = roundMoney(properties.reduce((total, item) => total + item.charges, 0))
  return { rent, charges, net: roundMoney(rent - charges), properties }
}

function isBeneficiary(property: SharedProperty, personId: string): boolean {
  return !!property.shares?.some((item) => item.personId === personId)
}

/** Une personne bénéficiaire d'un bien ou ayant un historique ne peut pas être supprimée. */
export function isPersonInUse(data: UserData, personId: string): boolean {
  return (
    data.properties.some((property) => isBeneficiary(property, personId)) ||
    [...data.payments, ...data.utilityBills].some((item) =>
      item.distribution?.parts.some((part) => part.personId === personId)
    )
  )
}

/** Numéro de pièce d'identité comparable : sans casse, espaces ni ponctuation. */
function normalizeIdNumber(value: string): string {
  return value.toUpperCase().replace(/[^\p{L}\p{N}]/gu, "")
}

/** Autre personne portant déjà ce numéro de pièce d'identité. */
export function findIdNumberOwner(persons: Person[], idNumber: string, exceptId: string): Person | undefined {
  const wanted = normalizeIdNumber(idNumber)
  return wanted
    ? persons.find((person) => person.id !== exceptId && normalizeIdNumber(person.idNumber) === wanted)
    : undefined
}

export function personName(person: Pick<Person, "firstName" | "lastName"> | undefined): string {
  return person ? `${person.firstName} ${person.lastName}` : "Personne supprimée"
}

export const ID_NUMBER_MISSING = "Pièce d'identité à compléter"

/** Nom et numéro, pour distinguer les homonymes dans une liste de choix. */
export function personLabel(person: Person): string {
  return `${personName(person)} · ${person.idNumber || ID_NUMBER_MISSING}`
}
