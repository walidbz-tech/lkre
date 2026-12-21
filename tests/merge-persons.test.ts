import { describe, expect, it } from "vitest"

import { mergePersonFields } from "@/lib/business/merge-persons"
import { personTotals, tenantBalance } from "@/lib/business/persons"
import { enrichDues } from "@/lib/business/payments"
import { applyBatch, getUserData, normalizeDatabase, replaceUserData } from "@/lib/data/db-core"
import { mergePersonsOps, savePersonOps, savePropertyOps } from "@/lib/data/operations"
import type { BatchOp } from "@/lib/data/types"
import type { Person } from "@/types"

import before from "./data/before-spec-004.json"
import old from "./data/spec-003-db.json"

/** Spec 004 — docs/specs/004-personnes-locataires/spec.md */

const USER = "u1"
const TODAY = before.today

function setup() {
  let db = normalizeDatabase(replaceUserData(normalizeDatabase(null), USER, JSON.parse(JSON.stringify(old))))
  const data = () => getUserData(db, USER)
  return {
    data,
    run: (ops: BatchOp[]) => {
      db = applyBatch(db, USER, JSON.parse(JSON.stringify(ops)) as BatchOp[]).db
    },
    person: (id: string) => data().persons.find((person) => person.id === id),
    balance: (id: string) => tenantBalance(id, data().leases, enrichDues(data().rentDues, data().payments, TODAY)),
  }
}

/** Camille est locataire du T2, Nadia en est bénéficiaire. */
const camille = old.tenants[0].id
const nadia = old.persons.find((person) => person.firstName === "Nadia")!.id
const karim = old.persons.find((person) => person.firstName === "Karim")!.id

describe("004 — fusion de deux fiches", () => {
  it("004/AC-9 : contrats, paiements et parts sont réunis, sans changer un montant", () => {
    const app = setup()
    const totals = personTotals(app.data(), nadia, null)
    const paidByCamille = app.data().payments.filter((payment) => payment.tenantId === camille).length
    const count = app.data().persons.length
    expect(totals.rent).toBeGreaterThan(0)
    expect(paidByCamille).toBeGreaterThan(0)

    app.run(mergePersonsOps(app.data(), nadia, camille))

    expect(app.person(camille)).toBeUndefined()
    expect(app.data().persons).toHaveLength(count - 1)
    expect(app.data().leases[0].tenantIds[0]).toBe(nadia)
    expect(app.data().payments.filter((payment) => payment.tenantId === nadia)).toHaveLength(paidByCamille)
    expect(app.balance(nadia)).toBe(570)
    expect(personTotals(app.data(), nadia, null)).toEqual(totals)
    expect(JSON.stringify(app.data())).not.toContain(camille)
  })

  it("004/AC-9 : l'ordre inverse réunit aussi les parts et répartitions", () => {
    const app = setup()
    const totals = personTotals(app.data(), nadia, null)
    app.run(mergePersonsOps(app.data(), camille, nadia))
    expect(personTotals(app.data(), camille, null)).toEqual(totals)
    expect(JSON.stringify(app.data())).not.toContain(nadia)
  })

  it("004/AC-9 : la fiche conservée prime, l'autre complète, les notes sont gardées", () => {
    const base = { id: "a", userId: USER, createdAt: "", updatedAt: "" }
    const kept: Person = {
      ...base,
      firstName: "Yanis",
      lastName: "Benali",
      gender: "homme",
      idNumber: "Y1",
      notes: "A",
    }
    const other: Person = {
      ...base,
      id: "b",
      firstName: "Yannis",
      lastName: "Benali",
      gender: "",
      idNumber: "",
      email: "y@example.com",
      phone: "06",
      guarantor: { name: "Visale", phone: "" },
      notes: "B",
    }
    expect(mergePersonFields(kept, other)).toMatchObject({
      id: "a",
      firstName: "Yanis",
      idNumber: "Y1",
      gender: "homme",
      email: "y@example.com",
      phone: "06",
      guarantor: { name: "Visale", phone: "" },
      notes: "A\nB",
    })
    expect(mergePersonFields({ ...kept, email: "k@example.com" }, { ...other, notes: "A" })).toMatchObject({
      email: "k@example.com",
      notes: "A",
    })
  })

  it("004/AC-9 : deux colocataires fusionnés ne figurent qu'une fois au contrat", () => {
    const app = setup()
    app.run([
      { op: "update", collection: "leases", id: app.data().leases[0].id, patch: { tenantIds: [camille, nadia] } },
    ])
    app.run(mergePersonsOps(app.data(), nadia, camille))
    expect(app.data().leases[0].tenantIds).toEqual([nadia])
  })

  it("004/AC-9 : un paiement réparti entre les deux fiches garde ses montants", () => {
    const app = setup()
    const both = personTotals(app.data(), nadia, null).rent + personTotals(app.data(), karim, null).rent
    const property = app.data().properties.find((item) => item.shares?.length)!
    app.run(savePropertyOps(app.data(), { ...property, shares: [{ personId: karim, share: "1" }] }, property.id, false))
    app.run(mergePersonsOps(app.data(), karim, nadia))
    expect(personTotals(app.data(), karim, null).rent).toBe(both)
  })

  it("004/AC-10 : la fusion de deux bénéficiaires du même bien est refusée", () => {
    const app = setup()
    expect(() => mergePersonsOps(app.data(), karim, nadia)).toThrow(
      "Ces deux fiches bénéficient du même bien (Appartement Canal Saint-Martin). Corrigez d'abord ses bénéficiaires."
    )
  })

  it("004/AC-9 : un numéro déjà pris reste refusé sans fusion", () => {
    const app = setup()
    const { idNumber } = app.person(nadia)!
    expect(() => savePersonOps(app.data(), { ...app.person(camille)!, idNumber }, camille)).toThrow(
      /déjà celui de Nadia/
    )
  })
})
