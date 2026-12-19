import { describe, expect, it } from "vitest"

import { dueBreakdown } from "@/lib/business/dues"
import { enrichDues } from "@/lib/business/payments"
import { applyBatch, getUserData, normalizeDatabase, replaceUserData } from "@/lib/data/db-core"
import {
  createLeaseOps,
  recordPaymentOps,
  reviseRentOps,
  syncAllDuesOps,
  syncLeaseDuesOps,
  terminateLeaseOps,
  updateLeaseOps,
} from "@/lib/data/operations"
import type { BatchOp, NewEntity } from "@/lib/data/types"
import type { Database } from "@/lib/schemas"
import type { Lease, UserData } from "@/types"

/** Spec 001 — docs/specs/001-echeances-payees/spec.md */

const TODAY = "2026-06-15"
const USER = "u1"

/** Contrat du contexte commun, manipulé par les opérations réelles de l'application. */
function setup(overrides: Partial<NewEntity<"leases">> = {}) {
  const input: NewEntity<"leases"> = {
    propertyId: "prop-1",
    tenantIds: ["tenant-1"],
    startDate: "2026-01-01",
    endDate: "2026-12-31",
    status: "actif",
    rentAmount: 800,
    chargesAmount: 50,
    depositAmount: 800,
    paymentDay: 5,
    paymentFrequency: "monthly",
    notes: "",
    rentRevisions: [],
    ...overrides,
  }
  let db: Database = normalizeDatabase(null)
  const data = (): UserData => getUserData(db, USER)
  const run = (ops: BatchOp[]) => {
    db = applyBatch(db, USER, ops).db
  }
  const { ops, leaseId } = createLeaseOps(data(), input, [], TODAY)
  run(ops)

  const due = (month: string) => {
    const found = enrichDues(data().rentDues, data().payments, TODAY).find((item) => item.periodStart === `${month}-01`)
    if (!found) throw new Error(`Échéance ${month} absente`)
    return found
  }
  const lease = (): Lease => data().leases[0]

  return {
    data,
    due,
    lease,
    update: (patch: Partial<NewEntity<"leases">>) => run(updateLeaseOps(data(), leaseId, patch, TODAY)),
    revise: (date: string, newRent: number) => run(reviseRentOps(data(), leaseId, { date, newRent }, TODAY)),
    terminate: (date: string) => run(terminateLeaseOps(data(), leaseId, date, [], TODAY)),
    syncOps: () => syncLeaseDuesOps(data(), lease(), TODAY),
    syncAllOps: () => syncAllDuesOps(data(), TODAY),
    run,
    pay: (month: string, amount: number) =>
      run(
        recordPaymentOps(
          data(),
          {
            rentDueId: due(month).id,
            tenantId: "tenant-1",
            amount,
            date: `${month}-05`,
            method: "virement",
            reference: "",
            note: "",
          },
          false,
          TODAY
        )
      ),
    unpay: (month: string) =>
      run(due(month).payments.map<BatchOp>((p) => ({ op: "remove", collection: "payments", id: p.id }))),
    /** Simule une base antérieure à la spec : échéances sans détail loyer / charges. */
    makeLegacy: () => {
      const old = data()
      const rentDues = old.rentDues.map((item) => {
        const copy = { ...item }
        delete copy.rentPart
        delete copy.chargesPart
        return copy
      })
      db = replaceUserData(normalizeDatabase(null), USER, { ...old, rentDues })
    },
  }
}

/** Contexte commun : janvier soldé par un paiement de 850 €. */
function setupPaidJanuary() {
  const app = setup()
  app.pay("2026-01", 850)
  return app
}

describe("001 — échéances soldées", () => {
  it("001/AC-1 : une échéance soldée garde son montant", () => {
    const app = setupPaidJanuary()
    app.update({ rentAmount: 900 })
    expect(app.due("2026-01")).toMatchObject({ amountDue: 850, balance: 0, status: "payé" })
  })

  it("001/AC-2 : une échéance sans paiement est recalculée", () => {
    const app = setupPaidJanuary()
    app.update({ rentAmount: 900 })
    expect(app.due("2026-07").amountDue).toBe(950)
  })

  it("001/AC-3 : une échéance partiellement payée est recalculée", () => {
    const app = setupPaidJanuary()
    app.pay("2026-07", 400)
    app.update({ rentAmount: 900 })
    expect(app.due("2026-07")).toMatchObject({ amountDue: 950, balance: 550 })
  })

  it("001/AC-4 : une révision rétroactive n'affecte pas les échéances soldées", () => {
    const app = setupPaidJanuary()
    app.pay("2026-03", 850)
    app.revise("2026-02-01", 820)
    expect(["2026-02", "2026-03", "2026-04"].map((month) => app.due(month).amountDue)).toEqual([870, 850, 870])
  })

  it("001/AC-5 : la date d'une échéance soldée est conservée", () => {
    const app = setupPaidJanuary()
    app.update({ paymentDay: 10 })
    expect(app.due("2026-01").dueDate).toBe("2026-01-05")
    expect(app.due("2026-07").dueDate).toBe("2026-07-10")
  })

  it("001/AC-6 : une baisse de loyer ne crée pas de trop-perçu", () => {
    const app = setupPaidJanuary()
    app.update({ rentAmount: 700 })
    expect(app.due("2026-01")).toMatchObject({ amountDue: 850, balance: 0 })
    expect(app.due("2026-07").amountDue).toBe(750)
  })

  it("001/AC-7 : un trop-perçu existant est conservé", () => {
    const app = setup()
    app.pay("2026-01", 900)
    app.update({ rentAmount: 900 })
    expect(app.due("2026-01")).toMatchObject({ amountDue: 850, balance: -50 })
  })

  it("001/AC-8 : le détail de la quittance reste identique", () => {
    const app = setupPaidJanuary()
    app.update({ rentAmount: 900, chargesAmount: 60 })
    expect(dueBreakdown(app.due("2026-01"), app.lease())).toEqual({ rent: 800, charges: 50 })
    expect(dueBreakdown(app.due("2026-07"), app.lease())).toEqual({ rent: 900, charges: 60 })
  })

  it("001/AC-9 : la régénération respecte la même règle et reste idempotente", () => {
    const app = setupPaidJanuary()
    app.update({ rentAmount: 900 })
    app.run(app.syncOps())
    expect(app.due("2026-01").amountDue).toBe(850)
    expect(app.syncAllOps()).toEqual([])
  })

  it("001/AC-10 : retirer le paiement lève la protection", () => {
    const app = setupPaidJanuary()
    app.update({ rentAmount: 900 })
    app.unpay("2026-01")
    app.run(app.syncOps())
    expect(app.due("2026-01").amountDue).toBe(950)
    expect(dueBreakdown(app.due("2026-01"), app.lease())).toEqual({ rent: 900, charges: 50 })
  })

  it("001/AC-11 : une échéance à 0 € sans paiement n'est pas protégée", () => {
    const app = setup({ rentAmount: 0, chargesAmount: 0 })
    expect(app.due("2026-01").status).toBe("payé")
    app.update({ rentAmount: 800 })
    expect(app.data().rentDues.every((due) => due.amountDue === 800)).toBe(true)
  })

  it("001/AC-12 : une base antérieure reste utilisable, avec un détail cohérent", () => {
    const app = setupPaidJanuary()
    app.makeLegacy()
    expect(app.data().rentDues).toHaveLength(12)
    expect(app.syncAllOps()).toEqual([])
    expect(dueBreakdown(app.due("2026-01"), app.lease())).toEqual({ rent: 800, charges: 50 })

    // Le détail d'origine est enregistré avant d'être perdu par la modification.
    app.update({ rentAmount: 900, chargesAmount: 60 })
    expect(app.due("2026-01").amountDue).toBe(850)
    expect(dueBreakdown(app.due("2026-01"), app.lease())).toEqual({ rent: 800, charges: 50 })
  })

  it("001/AC-12 : sans détail exploitable, les lignes totalisent toujours le montant dû", () => {
    const app = setup({ rentAmount: 900, chargesAmount: 60 })
    expect(dueBreakdown({ periodStart: "2026-01-01", amountDue: 850 }, app.lease())).toEqual({ rent: 790, charges: 60 })
    expect(dueBreakdown({ periodStart: "2026-01-01", amountDue: 40 }, app.lease())).toEqual({ rent: 0, charges: 40 })
  })

  it("001/AC-13 : la fréquence est verrouillée dès qu'une échéance est soldée", () => {
    const app = setupPaidJanuary()
    const before = app.data()
    expect(() => app.update({ paymentFrequency: "quarterly" })).toThrow(/déjà soldées/)
    expect(app.data()).toEqual(before)
    // Une modification qui conserve la fréquence reste acceptée.
    expect(() => app.update({ paymentFrequency: "monthly", notes: "ok" })).not.toThrow()
  })

  it("001/AC-13 : la fréquence reste modifiable si aucune échéance n'est soldée", () => {
    const app = setup()
    app.pay("2026-01", 400)
    app.update({ paymentFrequency: "quarterly" })
    expect(app.due("2026-01")).toMatchObject({ periodEnd: "2026-03-31", amountDue: 2550 })
  })

  it("001/AC-14 : la fin du contrat raccourcit la période soldée, pas son montant", () => {
    const app = setupPaidJanuary()
    app.pay("2026-06", 850)
    app.terminate("2026-06-10")
    expect(app.due("2026-06")).toMatchObject({
      periodEnd: "2026-06-10",
      dueDate: "2026-06-05",
      amountDue: 850,
      balance: 0,
    })
  })
})
