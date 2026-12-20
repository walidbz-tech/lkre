import { describe, expect, it } from "vitest"

import demo from "@/data/db.example.json"
import { familyTotals, undistributedCount } from "@/lib/business/families"
import type { DateRange } from "@/lib/business/dashboard"
import { applyBatch, getUserData, normalizeDatabase, replaceUserData } from "@/lib/data/db-core"
import {
  createLeaseOps,
  deleteFamilyOps,
  prepareDemoData,
  recordPaymentOps,
  saveBillOps,
  saveFamilyOps,
  savePropertyOps,
  updatePaymentOps,
} from "@/lib/data/operations"
import type { BatchOp, NewEntity } from "@/lib/data/types"
import { familyInputSchema, type Database } from "@/lib/schemas"
import type { UserData } from "@/types"

/** Spec 002 — docs/specs/002-familles/spec.md */

const TODAY = "2026-06-15"
const USER = "u1"

const MEMBERS: NewEntity<"families">["members"] = [
  { id: "karim", firstName: "Karim", lastName: "Benali", gender: "homme" },
  { id: "nadia", firstName: "Nadia", lastName: "Benali", gender: "femme" },
  { id: "yanis", firstName: "Yanis", lastName: "Benali", gender: "homme" },
]

const toShares = (shares: string[]) => shares.map((share, i) => ({ memberId: MEMBERS[i].id, share }))

function propertyInput(name: string, shares: string[] | null, familyId = "fam-1"): NewEntity<"properties"> {
  return {
    name,
    type: "appartement",
    address: { street: "1 rue A", complement: "", postalCode: "75010", city: "Paris", country: "France" },
    surface: 40,
    rooms: 2,
    furnished: false,
    defaultRent: 800,
    defaultCharges: 50,
    notes: "",
    familyId: shares ? familyId : "",
    shares: shares ? toShares(shares) : [],
  }
}

function billInput(overrides: Partial<NewEntity<"utilityBills">> = {}): NewEntity<"utilityBills"> {
  return {
    propertyId: "canal",
    leaseId: "",
    category: "water",
    provider: "Eau de Paris",
    invoiceNumber: "",
    periodStart: "2026-01-01",
    periodEnd: "2026-03-31",
    issueDate: "2026-04-01",
    dueDate: "2026-04-30",
    amount: 90,
    status: "payée",
    paidDate: "2026-04-10",
    paidBy: "propriétaire",
    note: "",
    ...overrides,
  }
}

/** Contexte commun : T2 Canal (1/2, 1/4, 1/4) et Maison (1/3 chacun), chacun avec un contrat. */
function setup(canalShares: string[] | null = ["1/2", "1/4", "1/4"]) {
  let db: Database = normalizeDatabase(null)
  const data = (): UserData => getUserData(db, USER)
  // Le passage par JSON reproduit l'envoi à l'API, qui ignore les champs `undefined`.
  const run = (ops: BatchOp[]) => {
    db = applyBatch(db, USER, JSON.parse(JSON.stringify(ops)) as BatchOp[]).db
  }
  run(saveFamilyOps(data(), { name: "Benali", members: MEMBERS, notes: "" }, "fam-1"))
  run(savePropertyOps(data(), propertyInput("T2 Canal", canalShares), "canal", false))
  run(savePropertyOps(data(), propertyInput("Maison", ["1/3", "1/3", "1/3"]), "maison", false))
  for (const [propertyId, rentAmount] of [
    ["canal", 800],
    ["maison", 950],
  ] as const) {
    run(
      createLeaseOps(
        data(),
        {
          propertyId,
          tenantIds: ["tenant-1"],
          startDate: "2026-01-01",
          endDate: "2027-12-31",
          status: "actif",
          rentAmount,
          chargesAmount: 50,
          depositAmount: 0,
          paymentDay: 5,
          paymentFrequency: "monthly",
          notes: "",
          rentRevisions: [],
        },
        [],
        TODAY
      ).ops
    )
  }

  const pay = (propertyId: string, month: string, amount: number, spillOver = false) => {
    const due = data().rentDues.find((item) => item.propertyId === propertyId && item.periodStart === `${month}-01`)!
    const before = new Set(data().payments.map((item) => item.id))
    run(
      recordPaymentOps(
        data(),
        {
          rentDueId: due.id,
          tenantId: "tenant-1",
          amount,
          date: `${month}-05`,
          method: "virement",
          reference: "",
          note: "",
        },
        spillOver,
        TODAY
      )
    )
    return data().payments.filter((item) => !before.has(item.id))
  }
  const totals = (familyId = "fam-1", range: DateRange | null = null) => familyTotals(data(), familyId, range)
  return {
    data,
    run,
    pay,
    totals,
    db: () => db,
    rents: (familyId?: string) => totals(familyId).members.map((member) => member.rent),
    charges: () => totals().members.map((member) => member.charges),
    nets: () => totals().members.map((member) => member.net),
    addBill: (id: string, overrides: Partial<NewEntity<"utilityBills">> = {}) =>
      run(saveBillOps(data(), billInput(overrides), id)),
    editBill: (id: string, patch: Partial<NewEntity<"utilityBills">>) => {
      const current = data().utilityBills.find((bill) => bill.id === id)!
      run(saveBillOps(data(), { ...current, ...patch }, id))
    },
    setShares: (shares: string[] | null, familyId = "fam-1", history = false) =>
      run(savePropertyOps(data(), propertyInput("T2 Canal", shares, familyId), "canal", history)),
    editPayment: (id: string, amount: number) => run(updatePaymentOps(data(), id, { amount })),
  }
}

describe("002 — familles et parts", () => {
  it("002/AC-1 : créer une famille", () => {
    const { data } = setup()
    expect(data().families).toHaveLength(1)
    expect(data().families[0]).toMatchObject({ name: "Benali", members: MEMBERS })
  })

  it("002/AC-2 : un membre incomplet est refusé", () => {
    const issues = (member: object) =>
      familyInputSchema
        .safeParse({ name: "Benali", members: [{ ...MEMBERS[0], ...member }], notes: "" })
        .error?.issues.map((issue) => issue.path.join("."))
    expect(issues({ firstName: "" })).toEqual(["members.0.firstName"])
    expect(issues({ lastName: " " })).toEqual(["members.0.lastName"])
    expect(issues({ gender: "" })).toEqual(["members.0.gender"])
    expect(familyInputSchema.safeParse({ name: "Benali", members: [], notes: "" }).success).toBe(false)
  })

  it("002/AC-7 : des parts différentes selon le bien", () => {
    const app = setup()
    const [canal] = app.pay("canal", "2026-01", 850)
    const [maison] = app.pay("maison", "2026-01", 1000)
    expect(canal.distribution?.parts.map((part) => part.amount)).toEqual([425, 212.5, 212.5])
    expect(maison.distribution?.parts.map((part) => part.amount)).toEqual([333.34, 333.33, 333.33])
    expect(app.rents()).toEqual([758.34, 545.83, 545.83])
  })
})

describe("002 — répartition des loyers", () => {
  it("002/AC-8 : les parts se cumulent", () => {
    const app = setup()
    app.pay("canal", "2026-01", 850)
    app.pay("canal", "2026-02", 850)
    expect(app.rents()).toEqual([850, 425, 425])
  })

  it("002/AC-9 : un paiement partiel est réparti", () => {
    const app = setup()
    app.pay("canal", "2026-01", 400)
    expect(app.rents()).toEqual([200, 100, 100])
  })

  it("002/AC-11 : l'excédent reporté est réparti", () => {
    const app = setup()
    const created = app.pay("canal", "2026-01", 1700, true)
    expect(created).toHaveLength(2)
    expect(created.every((payment) => payment.distribution)).toBe(true)
    expect(app.rents()).toEqual([850, 425, 425])
  })

  it("002/AC-12 : modifier ou supprimer un paiement", () => {
    const app = setup()
    const [payment] = app.pay("canal", "2026-01", 850)
    app.editPayment(payment.id, 800)
    expect(app.rents()).toEqual([400, 200, 200])
    app.run([{ op: "remove", collection: "payments", id: payment.id }])
    expect(app.rents()).toEqual([0, 0, 0])
  })
})

describe("002 — répartition des charges", () => {
  it("002/AC-13 : une charge non payée par le locataire est partagée à égalité", () => {
    const app = setup()
    app.pay("canal", "2026-01", 850)
    app.pay("canal", "2026-02", 850)
    app.addBill("b1")
    expect(app.charges()).toEqual([30, 30, 30])
    expect(app.nets()).toEqual([820, 395, 395])
  })

  it("002/AC-14 : les autres factures ne sont pas réparties", () => {
    const app = setup()
    app.addBill("b1", { paidBy: "locataire" })
    app.addBill("b2", { status: "à payer", paidDate: "" })
    expect(app.charges()).toEqual([0, 0, 0])
    app.editBill("b2", { status: "payée", paidDate: TODAY })
    expect(app.charges()).toEqual([30, 30, 30])
  })

  it("002/AC-15 : une charge non divisible est répartie au centime", () => {
    const app = setup()
    app.addBill("b1", { amount: 100 })
    expect(app.charges()).toEqual([33.34, 33.33, 33.33])
  })

  it("002/AC-16 : un membre sans part dans le bien ne paie pas ses charges", () => {
    const app = setup(["1/2", "1/2", "0"])
    app.addBill("b1")
    expect(app.charges()).toEqual([45, 45, 0])
  })

  it("002/AC-17 : modifier une facture répartie", () => {
    const app = setup()
    for (const patch of [{ status: "à payer", paidDate: "" }, { paidBy: "locataire" }] as const) {
      app.addBill("b1")
      app.editBill("b1", { amount: 120 })
      expect(app.charges()).toEqual([40, 40, 40])
      app.editBill("b1", patch)
      expect(app.charges()).toEqual([0, 0, 0])
      app.run([{ op: "remove", collection: "utilityBills", id: "b1" }])
    }
    app.addBill("b1")
    app.run([{ op: "remove", collection: "utilityBills", id: "b1" }])
    expect(app.charges()).toEqual([0, 0, 0])
  })

  it("002/AC-17 : changer le bien d'une facture la répartit selon ce bien", () => {
    const app = setup(["1/2", "1/2", "0"])
    app.addBill("b1")
    app.editBill("b1", { propertyId: "maison" })
    expect(app.charges()).toEqual([30, 30, 30])
  })
})

describe("002 — changements dans le temps", () => {
  it("002/AC-18 : les nouvelles parts valent pour la suite", () => {
    const app = setup()
    const [first] = app.pay("canal", "2026-01", 850)
    app.pay("canal", "2026-02", 850)
    app.setShares(["2/5", "2/5", "1/5"])
    app.pay("canal", "2026-03", 850)
    expect(app.rents()).toEqual([1190, 765, 595])
    app.editPayment(first.id, 800)
    const edited = app.data().payments.find((payment) => payment.id === first.id)
    expect(edited?.distribution?.parts.map((part) => part.amount)).toEqual([400, 200, 200])
  })

  it("002/AC-18 : une charge répartie garde ses membres d'origine", () => {
    const app = setup()
    app.addBill("b1")
    app.setShares(["1/2", "1/2", "0"])
    app.editBill("b1", { amount: 120 })
    expect(app.charges()).toEqual([40, 40, 40])
  })

  it("002/AC-19 : changer la famille d'un bien", () => {
    const app = setup()
    app.pay("canal", "2026-01", 850)
    app.addBill("b1")
    app.run(saveFamilyOps(app.data(), { name: "Autre", members: [{ ...MEMBERS[0], id: "lea" }], notes: "" }, "fam-2"))
    app.run(
      savePropertyOps(
        app.data(),
        { ...propertyInput("T2 Canal", null), familyId: "fam-2", shares: [{ memberId: "lea", share: "100 %" }] },
        "canal",
        true
      )
    )
    app.pay("canal", "2026-02", 850)
    expect(app.nets()).toEqual([395, 182.5, 182.5])
    expect(app.rents("fam-2")).toEqual([850])
  })

  it("002/AC-20 : relier un bien qui a déjà un historique", () => {
    const build = () => {
      const app = setup(null)
      app.pay("canal", "2026-01", 850)
      app.pay("canal", "2026-02", 850)
      app.addBill("b1")
      app.addBill("b2", { paidBy: "locataire" })
      return app
    }
    const without = build()
    without.setShares(["1/2", "1/4", "1/4"])
    expect(without.nets()).toEqual([0, 0, 0])
    expect(undistributedCount(without.data(), "canal")).toEqual({ payments: 2, bills: 1 })
    // Modifier une opération antérieure au lien ne la répartit pas.
    without.editPayment(without.data().payments[0].id, 800)
    without.editBill("b1", { amount: 120 })
    expect(without.nets()).toEqual([0, 0, 0])

    const withHistory = build()
    withHistory.setShares(["1/2", "1/4", "1/4"], "fam-1", true)
    expect(withHistory.nets()).toEqual([820, 395, 395])
    expect(undistributedCount(withHistory.data(), "canal")).toEqual({ payments: 0, bills: 0 })
  })
})

describe("002 — suppressions", () => {
  const without = (id: string) => ({
    name: "Benali",
    members: MEMBERS.filter((member) => member.id !== id),
    notes: "",
  })

  it("002/AC-21 : un membre ayant une part ou un historique est protégé", () => {
    const app = setup()
    expect(() => saveFamilyOps(app.data(), without("yanis"), "fam-1")).toThrow(/Mettez sa part à 0/)

    app.pay("canal", "2026-01", 850)
    app.setShares(["1/2", "1/2", "0"])
    app.run(savePropertyOps(app.data(), propertyInput("Maison", ["1/2", "1/2", "0"]), "maison", false))
    expect(app.rents()).toEqual([425, 212.5, 212.5])
    expect(() => saveFamilyOps(app.data(), without("yanis"), "fam-1")).toThrow(/Mettez sa part à 0/)
  })

  it("002/AC-21 : un membre sans part ni historique peut être supprimé", () => {
    const app = setup(["1/2", "1/2", "0"])
    app.run(savePropertyOps(app.data(), propertyInput("Maison", ["1/2", "1/2", "0"]), "maison", false))
    app.pay("canal", "2026-01", 850)
    app.run(saveFamilyOps(app.data(), without("yanis"), "fam-1"))
    expect(app.data().families[0].members).toHaveLength(2)
  })

  it("002/AC-22 : une famille reliée ou avec un historique est protégée", () => {
    const app = setup()
    expect(() => deleteFamilyOps(app.data(), "fam-1")).toThrow(/reliée à un bien ou a un historique/)
    app.pay("canal", "2026-01", 850)
    app.setShares(null)
    app.run(savePropertyOps(app.data(), propertyInput("Maison", null), "maison", false))
    expect(() => deleteFamilyOps(app.data(), "fam-1")).toThrow(/reliée à un bien ou a un historique/)

    const free = setup(null)
    free.run(savePropertyOps(free.data(), propertyInput("Maison", null), "maison", false))
    free.run(deleteFamilyOps(free.data(), "fam-1"))
    expect(free.data().families).toEqual([])
  })
})

describe("002 — cumuls et données", () => {
  it("002/AC-23 : cumuls au total, par bien et par période", () => {
    const app = setup()
    app.pay("canal", "2026-01", 850)
    app.pay("maison", "2026-01", 1000)
    app.pay("canal", "2027-01", 850)
    app.addBill("b1")
    app.addBill("b2", { propertyId: "maison", amount: 30, paidDate: "2027-02-01" })

    const all = app.totals()
    expect(all).toMatchObject({ rent: 2700, charges: 120, net: 2580 })
    expect(all.members.reduce((total, member) => total + Math.round(member.net * 100), 0)).toBe(258000)
    const canal = all.properties.find((item) => item.propertyId === "canal")!
    expect(canal.members.map((member) => member.net)).toEqual([820, 395, 395])

    const in2026 = app.totals("fam-1", { start: "2026-01-01", end: "2026-12-31" })
    expect(in2026).toMatchObject({ rent: 1850, charges: 90, net: 1760 })
  })

  it("002/AC-24 : un bien sans famille fonctionne comme avant", () => {
    const app = setup(null)
    const [payment] = app.pay("canal", "2026-01", 850)
    app.addBill("b1")
    expect(payment.amount).toBe(850)
    expect(payment.distribution ?? null).toBeNull()
    expect(app.data().utilityBills[0].distribution ?? null).toBeNull()
  })

  it("002/AC-25 : compatibilité, aller-retour et isolation", () => {
    const old = {
      ...demo,
      families: undefined,
      properties: demo.properties.map(({ id, ...rest }) => ({ id, ...rest })),
    }
    old.properties.forEach((property) => {
      delete (property as Record<string, unknown>).familyId
      delete (property as Record<string, unknown>).shares
    })
    const imported = getUserData(replaceUserData(normalizeDatabase(null), USER, old), USER)
    expect(imported.properties).toHaveLength(demo.properties.length)
    expect(imported.payments).toHaveLength(demo.payments.length)
    expect(imported.families).toEqual([])
    expect(imported.properties.every((property) => !property.familyId)).toBe(true)

    const app = setup()
    app.pay("canal", "2026-01", 850)
    app.addBill("b1")
    const exported = JSON.parse(JSON.stringify(app.data())) as UserData
    expect(getUserData(replaceUserData(normalizeDatabase(null), USER, exported), USER)).toEqual(app.data())
    expect(getUserData(normalizeDatabase(JSON.parse(JSON.stringify(app.db()))), USER)).toEqual(app.data())
    expect(getUserData(app.db(), "u2").families).toEqual([])
  })

  it("la démo contient une famille et un historique réparti", () => {
    const data = prepareDemoData(demo, "2026-09-29")
    expect(data.families).toHaveLength(1)
    const linked = data.properties.find((property) => property.familyId === data.families[0].id)!
    expect(undistributedCount(data, linked.id)).toEqual({ payments: 0, bills: 0 })
    const totals = familyTotals(data, data.families[0].id, null)
    expect(totals).toMatchObject({ rent: 8320, charges: 96.8 })
  })
})
