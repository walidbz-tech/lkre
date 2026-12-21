import { describe, expect, it } from "vitest"

import demo from "@/data/db.example.json"
import { enrichDues } from "@/lib/business/payments"
import { personRoles, personTotals, tenantBalance, undistributedCount } from "@/lib/business/persons"
import type { DateRange } from "@/lib/business/dashboard"
import { applyBatch, getUserData, normalizeDatabase, replaceUserData } from "@/lib/data/db-core"
import {
  createLeaseOps,
  deletePersonOps,
  prepareDemoData,
  recordPaymentOps,
  saveBillOps,
  savePersonOps,
  savePropertyOps,
  updatePaymentOps,
} from "@/lib/data/operations"
import type { BatchOp, NewEntity } from "@/lib/data/types"
import { personFormSchema, propertyInputSchema, type Database } from "@/lib/schemas"
import type { UserData } from "@/types"

/** Spec 003 — docs/specs/003-personnes/spec.md. Les tests « 002 » couvrent les règles reprises telles quelles. */

const TODAY = "2026-06-15"
const USER = "u1"

const PERSONS = {
  karim: { firstName: "Karim", lastName: "Benali", gender: "homme", idNumber: "AB 123-456", notes: "" },
  nadia: { firstName: "Nadia", lastName: "Benali", gender: "femme", idNumber: "NAD1", notes: "" },
  yanis: { firstName: "Yanis", lastName: "Benali", gender: "homme", idNumber: "YAN1", notes: "" },
} satisfies Record<string, NewEntity<"persons">>
type PersonId = keyof typeof PERSONS
const IDS = Object.keys(PERSONS) as PersonId[]

/** Parts par personne ; une personne absente n'est pas bénéficiaire. */
type Shares = Partial<Record<PersonId, string>>
const HALVES: Shares = { karim: "1/2", nadia: "1/2" }
const THIRDS: Shares = { karim: "1/3", nadia: "1/3", yanis: "1/3" }

function propertyInput(name: string, shares: Shares): NewEntity<"properties"> {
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
    shares: Object.entries(shares).map(([personId, share]) => ({ personId, share })),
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

/** Contexte commun : T2 Canal (Karim et Nadia, 1/2 chacun) et Maison (1/3 chacun), chacun avec un contrat. */
function setup(canalShares: Shares = HALVES) {
  let db: Database = normalizeDatabase(null)
  const data = (): UserData => getUserData(db, USER)
  // Le passage par JSON reproduit l'envoi à l'API, qui ignore les champs `undefined`.
  const run = (ops: BatchOp[]) => {
    db = applyBatch(db, USER, JSON.parse(JSON.stringify(ops)) as BatchOp[]).db
  }
  for (const id of IDS) run(savePersonOps(data(), PERSONS[id], id))
  run(savePropertyOps(data(), propertyInput("T2 Canal", canalShares), "canal", false))
  run(savePropertyOps(data(), propertyInput("Maison", THIRDS), "maison", false))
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
  const totals = (id: string, range: DateRange | null = null) => personTotals(data(), id, range)
  return {
    data,
    run,
    pay,
    totals,
    db: () => db,
    rents: () => IDS.map((id) => totals(id).rent),
    charges: () => IDS.map((id) => totals(id).charges),
    nets: () => IDS.map((id) => totals(id).net),
    addBill: (id: string, overrides: Partial<NewEntity<"utilityBills">> = {}) =>
      run(saveBillOps(data(), billInput(overrides), id)),
    editBill: (id: string, patch: Partial<NewEntity<"utilityBills">>) => {
      const current = data().utilityBills.find((bill) => bill.id === id)!
      run(saveBillOps(data(), { ...current, ...patch }, id))
    },
    setShares: (shares: Shares, history = false) =>
      run(savePropertyOps(data(), propertyInput("T2 Canal", shares), "canal", history)),
    editPayment: (id: string, amount: number) => run(updatePaymentOps(data(), id, { amount })),
  }
}

describe("003 — personnes et bénéficiaires", () => {
  it("003/AC-1 : créer et modifier une personne sans bien", () => {
    const app = setup({})
    expect(app.data().persons.find((person) => person.id === "yanis")).toMatchObject(PERSONS.yanis)
    app.run(savePersonOps(app.data(), { ...PERSONS.yanis, firstName: "Yanis-Ali" }, "yanis"))
    expect(app.data().persons).toHaveLength(3)
    expect(app.data().persons.find((person) => person.id === "yanis")?.firstName).toBe("Yanis-Ali")
  })

  it.each([
    ["firstName", ""],
    ["lastName", " "],
    ["gender", ""],
    ["idNumber", ""],
    ["idNumber", " - "],
  ])("003/AC-1 : « %s » manquant est refusé", (field, value) => {
    const issues = personFormSchema.safeParse({ ...PERSONS.karim, [field]: value }).error?.issues
    expect(issues?.map((issue) => issue.path.join("."))).toEqual([field])
  })

  it("003/AC-2 : seules les personnes choisies sont enregistrées sur le bien", () => {
    const canal = setup()
      .data()
      .properties.find((property) => property.id === "canal")
    expect(canal?.shares).toEqual([
      { personId: "karim", share: "1/2" },
      { personId: "nadia", share: "1/2" },
    ])
  })

  it("003/AC-3 : doublon, part vide ou de 0 et total inexact sont refusés", () => {
    const check = (shares: { personId: string; share: string }[]) =>
      propertyInputSchema
        .safeParse({ ...propertyInput("T2 Canal", {}), shares })
        .error?.issues.map((issue) => [issue.path.join("."), issue.message])
    const karim = { personId: "karim", share: "1/2" }
    expect(check([karim, karim])).toEqual([["shares.1.share", "Cette personne est déjà bénéficiaire de ce bien."]])
    for (const share of ["", "0", "0 %", "0/3"]) {
      expect(
        check([
          { personId: "karim", share: "1" },
          { personId: "nadia", share },
        ])
      ).toContainEqual(["shares.1.share", "Saisissez une part supérieure à 0, ou retirez cette personne."])
    }
    expect(check([karim, { personId: "nadia", share: "1/4" }])).toEqual([
      ["shares", "Le total des parts doit être de 100 %."],
    ])
    expect(check([karim, { personId: "nadia", share: "50 %" }])).toBeUndefined()
    expect(check([])).toBeUndefined()
  })

  it("003/AC-14 : deux homonymes se distinguent par leur pièce d'identité", () => {
    const app = setup()
    app.run(savePersonOps(app.data(), { ...PERSONS.karim, idNumber: "CD789" }, "karim-2"))
    app.pay("canal", "2026-01", 850)
    expect(app.totals("karim").rent).toBe(425)
    expect(app.totals("karim-2").rent).toBe(0)
    expect(() =>
      savePersonOps(app.data(), { ...PERSONS.nadia, firstName: "Léa", idNumber: "ab123456" }, "lea")
    ).toThrow("Ce numéro est déjà celui de Karim Benali.")
    expect(() => savePersonOps(app.data(), { ...PERSONS.nadia, idNumber: "AB123456" }, "nadia")).toThrow(/déjà celui/)
    // Une personne garde son propre numéro.
    expect(savePersonOps(app.data(), { ...PERSONS.karim, idNumber: "ab123456" }, "karim")).toHaveLength(1)
  })
})

describe("003 — répartition et cumuls", () => {
  it("003/AC-5 : seuls les bénéficiaires reçoivent une part", () => {
    const app = setup()
    app.pay("canal", "2026-01", 850)
    app.addBill("b1")
    expect(app.rents()).toEqual([425, 425, 0])
    expect(app.charges()).toEqual([45, 45, 0])
    expect(app.totals("yanis").properties.map((item) => item.propertyId)).toEqual(["maison"])
  })

  it("003/AC-6 : cumuls d'une personne, tous biens confondus", () => {
    const app = setup()
    app.pay("canal", "2026-01", 850)
    app.addBill("b1")
    app.pay("maison", "2026-02", 1000)
    app.addBill("b2", { propertyId: "maison", amount: 100, paidDate: "2027-01-10" })
    expect(app.rents()).toEqual([758.34, 758.33, 333.33])
    expect(app.charges()).toEqual([78.34, 78.33, 33.33])
    expect(app.nets()).toEqual([680, 680, 300])
    expect(app.totals("karim").properties).toEqual([
      { propertyId: "canal", rent: 425, charges: 45, net: 380 },
      { propertyId: "maison", rent: 333.34, charges: 33.34, net: 300 },
    ])
    expect(app.totals("karim", { start: "2026-01-01", end: "2026-12-31" })).toMatchObject({ rent: 758.34, charges: 45 })
    expect(app.totals("karim", { start: "2027-01-01", end: "2027-12-31" })).toMatchObject({
      rent: 0,
      charges: 33.34,
      net: -33.34,
    })
  })

  it("003/AC-7 : changer les bénéficiaires ne vaut que pour la suite", () => {
    const app = setup()
    const [first] = app.pay("canal", "2026-01", 850)
    app.setShares({ karim: "1/2", yanis: "1/2" })
    app.pay("canal", "2026-02", 850)
    expect(app.rents()).toEqual([850, 425, 425])
    app.editPayment(first.id, 800)
    expect(app.data().payments.find((payment) => payment.id === first.id)?.distribution?.parts).toEqual([
      { personId: "karim", share: "1/2", amount: 400 },
      { personId: "nadia", share: "1/2", amount: 400 },
    ])
  })

  it("003/AC-8 : l'historique n'est réparti que sur demande", () => {
    for (const [history, expected] of [
      [false, [0, 0, 0]],
      [true, [425, 425, 0]],
    ] as const) {
      const app = setup({})
      app.pay("canal", "2026-01", 850)
      expect(undistributedCount(app.data(), "canal")).toEqual({ payments: 1, bills: 0 })
      app.setShares(HALVES, history)
      expect(app.rents()).toEqual(expected)
    }
  })

  it("003/AC-8 : une opération antérieure reste non répartie, même modifiée", () => {
    const app = setup({})
    const [payment] = app.pay("canal", "2026-01", 850)
    app.addBill("b1")
    app.setShares(HALVES)
    app.editPayment(payment.id, 800)
    app.editBill("b1", { amount: 120 })
    expect(app.nets()).toEqual([0, 0, 0])
  })

  it("003/AC-9 : un bien sans bénéficiaire", () => {
    const app = setup({})
    const [payment] = app.pay("canal", "2026-01", 850)
    app.addBill("b1")
    expect(payment).toMatchObject({ amount: 850 })
    expect(payment.distribution ?? null).toBeNull()
    expect(app.data().utilityBills[0].distribution ?? null).toBeNull()
  })

  it("003/AC-10 : une personne bénéficiaire ou ayant un historique est protégée", () => {
    const app = setup()
    const blocked = /bénéficie d'un bien ou a un historique/
    expect(() => deletePersonOps(app.data(), "nadia")).toThrow(blocked)
    app.run(savePropertyOps(app.data(), propertyInput("Maison", { karim: "100 %" }), "maison", false))
    app.pay("canal", "2026-01", 850)
    app.setShares({ karim: "1" })
    expect(() => deletePersonOps(app.data(), "nadia")).toThrow(blocked)
    app.run(deletePersonOps(app.data(), "yanis"))
    expect(app.data().persons.map((person) => person.id)).toEqual(["karim", "nadia"])
  })
})

describe("002 — règles reprises (PER-05 à PER-08)", () => {
  it("002/AC-9 : un paiement partiel est réparti", () => {
    const app = setup()
    app.pay("canal", "2026-01", 400)
    expect(app.rents()).toEqual([200, 200, 0])
  })

  it("002/AC-11 : l'excédent reporté est réparti", () => {
    const app = setup()
    expect(app.pay("canal", "2026-01", 1700, true)).toHaveLength(2)
    expect(app.rents()).toEqual([850, 850, 0])
  })

  it("002/AC-12 : supprimer un paiement retire sa répartition", () => {
    const app = setup()
    const [payment] = app.pay("canal", "2026-01", 850)
    app.run([{ op: "remove", collection: "payments", id: payment.id }])
    expect(app.rents()).toEqual([0, 0, 0])
  })

  it("002/AC-13 : une charge est partagée à égalité, quelles que soient les parts", () => {
    const app = setup({ karim: "1/2", nadia: "1/4", yanis: "1/4" })
    app.addBill("b1")
    expect(app.charges()).toEqual([30, 30, 30])
  })

  it("002/AC-14 : une facture n'est répartie qu'une fois payée par le propriétaire", () => {
    const app = setup()
    app.addBill("b1", { paidBy: "locataire" })
    app.addBill("b2", { status: "à payer", paidDate: "" })
    expect(app.charges()).toEqual([0, 0, 0])
    app.editBill("b2", { status: "payée", paidDate: TODAY })
    expect(app.charges()).toEqual([45, 45, 0])
  })

  it("002/AC-17 : modifier une facture répartie", () => {
    const app = setup()
    app.addBill("b1")
    app.setShares({ karim: "1" })
    app.editBill("b1", { amount: 120 })
    expect(app.charges()).toEqual([60, 60, 0])
    app.editBill("b1", { propertyId: "maison" })
    expect(app.charges()).toEqual([40, 40, 40])
    app.editBill("b1", { paidBy: "locataire" })
    expect(app.charges()).toEqual([0, 0, 0])
  })
})

describe("003 — démo et isolation", () => {
  it("003/AC-13 : la démo contient des personnes et un historique réparti", () => {
    const data = prepareDemoData(demo, "2026-09-29")
    expect(JSON.stringify(demo)).not.toMatch(/famil/i)
    expect(data.persons).toHaveLength(4)
    expect(data.persons.some((person) => Object.values(personRoles(data, person.id)).every(Boolean))).toBe(true)
    expect(data.persons.every((person) => person.idNumber)).toBe(true)
    const linked = data.properties.find((property) => property.shares?.length)!
    expect(undistributedCount(data, linked.id)).toEqual({ payments: 0, bills: 0 })
    const totals = data.persons.map((person) => personTotals(data, person.id, null))
    expect(totals.reduce((sum, item) => sum + Math.round(item.rent * 100), 0)).toBe(832000)
    expect(totals.reduce((sum, item) => sum + Math.round(item.charges * 100), 0)).toBe(9680)
  })

  it("003/AC-13 : un utilisateur ne voit pas les personnes d'un autre", () => {
    expect(getUserData(setup().db(), "u2").persons).toEqual([])
  })

  it("003/AC-12 : export puis import à l'identique", () => {
    const app = setup()
    app.pay("canal", "2026-01", 850)
    app.addBill("b1")
    const exported: unknown = JSON.parse(JSON.stringify(app.data()))
    expect(getUserData(replaceUserData(normalizeDatabase(null), USER, exported), USER)).toEqual(app.data())
  })
})

describe("004 — rôles", () => {
  const rent = (app: ReturnType<typeof setup>, tenantId: string) => {
    const lease = app.data().leases.find((item) => item.propertyId === "canal")!
    app.run([{ op: "update", collection: "leases", id: lease.id, patch: { tenantIds: [tenantId] } }])
  }

  it("004/AC-2 : locataire et bénéficiaire du même bien, sans compensation", () => {
    const app = setup({ nadia: "1/2", yanis: "1/2" })
    rent(app, "yanis")
    app.pay("canal", "2026-01", 400)
    const dues = enrichDues(app.data().rentDues, app.data().payments, "2026-01-20")
    expect(tenantBalance("yanis", app.data().leases, dues)).toBe(450)
    expect(app.totals("yanis")).toMatchObject({ rent: 200, net: 200 })
    expect(app.totals("nadia").rent).toBe(200)
  })

  it("004/AC-3 : les rôles viennent des contrats et des biens", () => {
    const app = setup({ nadia: "1/2", yanis: "1/2" })
    app.run(savePropertyOps(app.data(), propertyInput("Maison", { nadia: "1" }), "maison", false))
    app.run(savePersonOps(app.data(), { ...PERSONS.karim, idNumber: "X1" }, "sans-role"))
    rent(app, "yanis")
    const maison = app.data().leases.find((item) => item.propertyId === "maison")!
    app.run([{ op: "update", collection: "leases", id: maison.id, patch: { tenantIds: ["karim"] } }])
    const roles = ["karim", "nadia", "yanis", "sans-role"].map((id) => personRoles(app.data(), id))
    expect(roles).toEqual([
      { tenant: true, beneficiary: false },
      { tenant: false, beneficiary: true },
      { tenant: true, beneficiary: true },
      { tenant: false, beneficiary: false },
    ])
  })

  it("004/AC-5 : une personne sur un contrat, même terminé, est protégée", () => {
    const app = setup({})
    app.run(savePropertyOps(app.data(), propertyInput("Maison", {}), "maison", false))
    rent(app, "yanis")
    const lease = app.data().leases.find((item) => item.propertyId === "canal")!
    app.run([{ op: "update", collection: "leases", id: lease.id, patch: { endDate: "2026-02-28", status: "terminé" } }])
    expect(() => deletePersonOps(app.data(), "yanis")).toThrow(
      "Cette personne figure sur un contrat, bénéficie d'un bien ou a un historique de répartition."
    )
    expect(deletePersonOps(app.data(), "nadia")).toHaveLength(1)
  })
})
