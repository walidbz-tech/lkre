import { describe, expect, it } from "vitest"

import { isPersonInUse, personTotals } from "@/lib/business/persons"
import { applyBatch, getUserData, normalizeDatabase, replaceUserData, safeParseUserData } from "@/lib/data/db-core"
import { COLLECTIONS } from "@/lib/schemas"

import old from "./data/spec-002-db.json"

/**
 * Spec 003 — conversion des familles. `spec-002-db.json` a été produit par la
 * version précédente : famille Benali, un bien aux parts 1/2, 1/2 et 0.
 */

const USER = "u1"
const FAMILY = old.families[0]
const [karim, nadia, yanis] = FAMILY.members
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
    expect(data.persons.map((person) => person.id)).toEqual([karim.id, nadia.id, yanis.id])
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
    expect(reread.persons).toHaveLength(3)
    expect(reread.persons[0].idNumber).toBe("AB1")
  })

  it("003/AC-11 : des notes de famille au maximum autorisé sont conservées", () => {
    const full = clone(old)
    full.families[0].name = "N".repeat(120)
    full.families[0].notes = "x".repeat(2000)
    const persons = getUserData(normalizeDatabase(full), USER).persons
    expect(persons).toHaveLength(3)
    expect(persons[0].notes).toHaveLength(2121)
  })

  it("003/AC-12 : un export avec familles est converti à l'import", () => {
    const imported = getUserData(replaceUserData(normalizeDatabase(null), USER, clone(old)), USER)
    expect(imported.persons).toHaveLength(3)
    expect(amounts(imported.payments)).toEqual(amounts(old.payments))
    expect(imported.properties).toEqual(data.properties)
  })

  it("003/AC-12 : la page Paramètres accepte un export avec familles", () => {
    const parsed = safeParseUserData(clone(old))
    expect(parsed.success).toBe(true)
    expect(parsed.data?.persons).toHaveLength(3)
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
    expect(imported.persons).toEqual([])
    expect(imported.properties).toHaveLength(old.properties.length)
    expect(imported.payments).toHaveLength(old.payments.length)
    expect(imported.properties.every((property) => !property.shares?.length)).toBe(true)
  })
})
