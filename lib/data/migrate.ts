import { isPositiveShare } from "@/lib/business/shares"

/**
 * Conversion des données de la spec 002 : chaque membre de famille devient une
 * personne et garde son identifiant, donc ses parts et ses montants répartis.
 * Sans effet sur des données déjà converties, ou antérieures aux familles.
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

export function migrateFamilies(source: Row): Row {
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
