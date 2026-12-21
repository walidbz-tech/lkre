import {
  mergePersonFields,
  relinkDistribution,
  relinkLease,
  relinkPayment,
  relinkProperty,
} from "@/lib/business/merge-persons"
import { normalizeIdNumber } from "@/lib/business/persons"
import { isPositiveShare } from "@/lib/business/shares"
import type { Lease, Payment, Person, Property, UtilityBill } from "@/types"

/**
 * Conversion des données des versions précédentes, à la lecture et à l'import.
 * Sans effet sur des données déjà converties.
 */
export function migrateLegacyData(source: Record<string, unknown>): Record<string, unknown> {
  return migrateTenants(migrateFamilies(source))
}

/*
 * Spec 002 : chaque membre de famille devient une
 * personne et garde son identifiant, donc ses parts et ses montants répartis.
 */

type Row = Record<string, unknown>

function rows(value: unknown): Row[] {
  return Array.isArray(value) ? value.filter((item): item is Row => !!item && typeof item === "object") : []
}

function toPersonId({ memberId, ...rest }: Row): Row {
  return memberId === undefined ? rest : { personId: memberId, ...rest }
}

function toPersons(family: Row): Row[] {
  const notes = [family.name, family.notes].filter(Boolean).join("\n")
  const { userId, createdAt, updatedAt } = family
  return rows(family.members).map((member) => ({ ...member, idNumber: "", notes, userId, createdAt, updatedAt }))
}

function convertProperty({ familyId, ...property }: Row): Row {
  if (familyId === undefined) return property
  const shares = rows(property.shares).filter((item) => typeof item.share === "string" && isPositiveShare(item.share))
  return { ...property, shares: familyId ? shares.map(toPersonId) : [] }
}

function convertOperation(item: Row): Row {
  const distribution = item.distribution as Row | null | undefined
  if (!distribution || distribution.familyId === undefined) return item
  return { ...item, distribution: { parts: rows(distribution.parts).map(toPersonId) } }
}

function migrateFamilies(source: Row): Row {
  const { families, ...rest } = source
  const out: Row = { ...rest }
  const existing = rows(rest.persons)
  const ids = new Set(existing.map((person) => person.id))
  const converted = rows(families)
    .flatMap(toPersons)
    .filter((person) => !ids.has(person.id))
  if (converted.length) out.persons = [...existing, ...converted]
  if (Array.isArray(rest.properties)) out.properties = mapRows(rest.properties, convertProperty)
  if (Array.isArray(rest.payments)) out.payments = mapRows(rest.payments, convertOperation)
  if (Array.isArray(rest.utilityBills)) out.utilityBills = mapRows(rest.utilityBills, convertOperation)
  return out
}

/** Laisse les éléments invalides tels quels : la validation qui suit les signale. */
function mapRows(items: unknown[], convert: (item: Row) => Row): unknown[] {
  return items.map((item) => (item && typeof item === "object" ? convert(item as Row) : item))
}

/*
 * Spec 003 : chaque locataire devient une personne et garde son identifiant,
 * donc ses contrats et ses paiements. S'il porte le même numéro de pièce
 * d'identité et le même nom qu'une personne existante, les fiches sont réunies.
 */
function migrateTenants(source: Row): Row {
  const { tenants, ...rest } = source
  const out: Row = { ...rest }
  let persons = rows(rest.persons)
  const known = new Set(persons.map((person) => person.id))
  const converted = rows(tenants).filter((tenant) => !known.has(tenant.id))
  if (!converted.length) return out

  for (const tenant of converted) {
    let person: Row = { ...tenant, gender: "", idNumber: tenant.idNumber ?? "" }
    const twin = persons.find((candidate) => isSamePerson(candidate, person))
    if (twin) {
      person = mergePersonFields(person as Person, twin as Person)
      relinkAll(out, String(twin.id), String(person.id))
      persons = persons.map((candidate) => (candidate === twin ? person : candidate))
    } else persons = [...persons, person]
  }
  out.persons = persons
  return out
}

/** Le numéro seul ne suffit pas : il n'était pas contrôlé pour les locataires. */
function isSamePerson(a: Row, b: Row): boolean {
  const number = normalizeIdNumber(String(a.idNumber ?? ""))
  return (
    a.userId === b.userId &&
    number !== "" &&
    number === normalizeIdNumber(String(b.idNumber ?? "")) &&
    comparable(a.firstName) === comparable(b.firstName) &&
    comparable(a.lastName) === comparable(b.lastName)
  )
}

function comparable(value: unknown): string {
  return String(value ?? "")
    .trim()
    .toLocaleLowerCase("fr")
}

function relinkAll(data: Row, from: string, to: string) {
  const relink = (key: string, patch: (item: Row) => object | null) => {
    const items = data[key]
    if (Array.isArray(items)) data[key] = mapRows(items, (item) => ({ ...item, ...patch(item) }))
  }
  relink("properties", (item) => relinkProperty(item as Property, from, to))
  relink("leases", (item) => relinkLease(item as Lease, from, to))
  relink("payments", (item) => relinkPayment(item as Payment, from, to))
  relink("utilityBills", (item) => relinkDistribution(item as UtilityBill, from, to))
}
