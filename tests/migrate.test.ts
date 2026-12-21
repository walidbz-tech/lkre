import { describe, expect, it } from "vitest"

import { computeDashboard } from "@/lib/business/dashboard"
import { enrichDues } from "@/lib/business/payments"
import { findDuplicateNumber, isPersonInUse, personTotals, tenantBalance } from "@/lib/business/persons"
import { applyBatch, getUserData, normalizeDatabase, replaceUserData, safeParseUserData } from "@/lib/data/db-core"
import { COLLECTIONS } from "@/lib/schemas"

import before from "./data/before-spec-004.json"
import oldest from "./data/spec-001-export.json"
import old from "./data/spec-002-db.json"
import previous from "./data/spec-003-db.json"

/**
 * Spec 003 — conversion des familles. `spec-002-db.json` a été produit par la
 * version précédente : famille Benali, un bien aux parts 1/2, 1/2 et 0.
 */

const USER = "u1"
const FAMILY = old.families[0]
const [karim, nadia, yanis] = FAMILY.members
/** Depuis la spec 004, les locataires de cette base deviennent aussi des personnes. */
const PERSON_COUNT = FAMILY.members.length + old.tenants.length
const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T

/** Montants répartis par opération, dans le format d'origine comme dans le nouveau. */
function amounts(items: { id: string; distribution?: { parts: { amount: number }[] } | null }[]) {
  return items
    .filter((item) => item.distribution)
    .map((item) => [item.id, item.distribution!.parts.map((part) => part.amount)])
}

describe("003 — reprise des données", () => {
  const data = getUserData(normalizeDatabase(clone(old)), USER)

  it("003/AC-11 : les membres deviennent des personnes", () => {
    expect(data.persons.slice(0, 3).map((person) => person.id)).toEqual([karim.id, nadia.id, yanis.id])
    expect(data.persons[0]).toMatchObject({
      firstName: "Karim",
      lastName: "Benali",
      gender: "homme",
      idNumber: "",
      notes: "Famille Benali\nSuccession de 2020",
    })
  })

  it("003/AC-11 : le bien garde ses bénéficiaires, sans les parts de 0", () => {
    const property = data.properties.find((item) => item.id === old.properties[0].id)!
    expect(property.shares).toEqual([
      { personId: karim.id, share: "1/2" },
      { personId: nadia.id, share: "1/2" },
    ])
    expect(isPersonInUse(data, yanis.id)).toBe(false)
  })

  it("003/AC-11 : rien n'est perdu et les montants sont identiques", () => {
    for (const collection of COLLECTIONS) {
      if (collection !== "persons") expect(data[collection]).toHaveLength(old[collection].length)
    }
    expect(amounts(old.payments).length).toBeGreaterThan(0)
    expect(amounts(data.payments)).toEqual(amounts(old.payments))
    expect(amounts(data.utilityBills)).toEqual(amounts(old.utilityBills))
    expect(personTotals(data, karim.id, null)).toMatchObject({ rent: 4160, charges: 48.4 })
    expect(JSON.stringify(data)).not.toMatch(/familyId|memberId/)
  })

  it("003/AC-11 : relire ou réenregistrer la base ne crée pas de doublon", () => {
    const first = normalizeDatabase(clone(old))
    expect(normalizeDatabase(clone(first))).toEqual(first)
    const saved = applyBatch(first, USER, [
      { op: "update", collection: "persons", id: karim.id, patch: { idNumber: "AB1" } },
    ]).db
    // Même si les anciennes familles étaient encore présentes, la version à jour l'emporte.
    const reread = getUserData(normalizeDatabase({ ...clone(saved), families: clone(old.families) }), USER)
    expect(reread.persons).toHaveLength(PERSON_COUNT)
    expect(reread.persons[0].idNumber).toBe("AB1")
  })

  it("003/AC-11 : des notes de famille au maximum autorisé sont conservées", () => {
    const full = clone(old)
    full.families[0].name = "N".repeat(120)
    full.families[0].notes = "x".repeat(2000)
    const persons = getUserData(normalizeDatabase(full), USER).persons
    expect(persons).toHaveLength(PERSON_COUNT)
    expect(persons[0].notes).toHaveLength(2121)
  })

  it("003/AC-12 : un export avec familles est converti à l'import", () => {
    const imported = getUserData(replaceUserData(normalizeDatabase(null), USER, clone(old)), USER)
    expect(imported.persons).toHaveLength(PERSON_COUNT)
    expect(amounts(imported.payments)).toEqual(amounts(old.payments))
    expect(imported.properties).toEqual(data.properties)
  })

  it("003/AC-12 : la page Paramètres accepte un export avec familles", () => {
    const parsed = safeParseUserData(clone(old))
    expect(parsed.success).toBe(true)
    expect(parsed.data?.persons).toHaveLength(PERSON_COUNT)
    expect(amounts(parsed.data!.payments)).toEqual(amounts(old.payments))
    expect(safeParseUserData("texte").success).toBe(false)
  })

  it("003/AC-12 : un export antérieur aux familles est importé sans bénéficiaire", () => {
    const { families, ...older } = clone(old)
    expect(families).toHaveLength(1)
    for (const item of [...older.properties, ...older.payments, ...older.utilityBills] as Record<string, unknown>[]) {
      delete item.familyId
      delete item.shares
      delete item.distribution
    }
    const imported = getUserData(replaceUserData(normalizeDatabase(null), USER, older), USER)
    expect(imported.persons).toHaveLength(old.tenants.length)
    expect(imported.properties).toHaveLength(old.properties.length)
    expect(imported.payments).toHaveLength(old.payments.length)
    expect(imported.properties.every((property) => !property.shares?.length)).toBe(true)
  })
})

/** `before-spec-004.json` : soldes et tableau de bord calculés par la version précédente sur les mêmes bases. */
describe("004 — reprise des locataires", () => {
  const load = (raw: unknown) => getUserData(replaceUserData(normalizeDatabase(null), USER, clone(raw)), USER)
  const data = getUserData(normalizeDatabase(clone(previous)), USER)
  const person = (id: string) => data.persons.find((item) => item.id === id)!
  const [camille, yanisTenant, sameNumber, sameName] = previous.tenants
  const yanisPerson = previous.persons.find((item) => item.firstName === "Yanis")!

  it("004/AC-6 : un locataire devient une personne avec toutes ses informations", () => {
    expect(person(camille.id)).toEqual({ ...camille, gender: "" })
    expect(data.leases).toEqual(previous.leases)
    expect(JSON.stringify(data)).not.toContain('"tenants"')
  })

  it("004/AC-6 : relire la base ne crée pas de doublon", () => {
    const first = normalizeDatabase(clone(previous))
    expect(normalizeDatabase(clone(first))).toEqual(first)
    const again = getUserData(normalizeDatabase({ ...clone(first), tenants: clone(previous.tenants) }), USER)
    expect(again.persons).toHaveLength(data.persons.length)
  })

  it.each([
    ["spec001", oldest],
    ["spec002", old],
    ["spec003", previous],
  ] as const)("004/AC-6, AC-8, AC-11 : soldes et tableau de bord identiques (%s)", (key, raw) => {
    const loaded = load(raw)
    const { balances, dashboard } = before[key]
    const dues = enrichDues(loaded.rentDues, loaded.payments, before.today)
    for (const [id, balance] of Object.entries(balances)) {
      expect(loaded.persons.some((item) => item.id === id)).toBe(true)
      expect(tenantBalance(id, loaded.leases, dues)).toBe(balance)
    }
    const now = computeDashboard(loaded, { kind: "all", offset: 0, propertyId: null, today: before.today })
    // Seul l'identifiant de Yanis change : ses deux fiches sont réunies (AC-7).
    const expected = JSON.stringify(dashboard).replaceAll(yanisPerson.id, yanisTenant.id)
    expect(clone(now)).toEqual(JSON.parse(expected))
    expect(load(loaded)).toEqual(loaded)
  })

  it("004/AC-7 : même numéro et même nom donnent une seule fiche", () => {
    expect(data.persons.some((item) => item.id === yanisPerson.id)).toBe(false)
    expect(person(yanisTenant.id)).toMatchObject({
      gender: "homme",
      phone: yanisTenant.phone,
      email: yanisTenant.email,
      guarantor: yanisTenant.guarantor,
    })
    const totals = personTotals(data, yanisTenant.id, null)
    const expected = previous.payments
      .flatMap((payment) => payment.distribution?.parts ?? [])
      .filter((part) => part.personId === yanisPerson.id)
      .reduce((sum, part) => sum + part.amount, 0)
    expect(totals.rent).toBe(expected)
    expect(totals.rent).toBeGreaterThan(0)
  })

  it("004/AC-7 : seul le nom, ou seul le numéro : les fiches restent séparées", () => {
    expect(data.persons).toHaveLength(previous.persons.length + previous.tenants.length - 1)
    expect(person(sameName.id).firstName).toBe("Nadia")
    expect(findDuplicateNumber(data.persons, person(sameName.id))).toBeUndefined()
    expect(findDuplicateNumber(data.persons, person(sameNumber.id))?.firstName).toBe("Karim")
  })

  it("004/AC-7 : deux utilisateurs différents ne sont jamais réunis", () => {
    const raw = clone(previous)
    raw.tenants.forEach((tenant) => (tenant.userId = "u2"))
    expect(normalizeDatabase(raw).persons).toHaveLength(previous.persons.length + previous.tenants.length)
  })

  it("004/AC-6 : une base abîmée reste lisible", () => {
    const raw = {
      ...clone(previous),
      leases: [null, { tenantIds: "x" }],
      payments: [{ distribution: { parts: [null] } }],
    }
    expect(getUserData(normalizeDatabase(raw), USER).persons).toHaveLength(data.persons.length)
  })
})
