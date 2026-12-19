import { afterEach, describe, expect, it, vi } from "vitest"

import demo from "@/data/db.example.json"
import { applyBatch, getUserData, normalizeDatabase, replaceUserData } from "@/lib/data/db-core"
import { createHttpStore } from "@/lib/data/http-store"
import { prepareDemoData, savePropertyOps, saveBillOps, updateLeaseOps } from "@/lib/data/operations"
import type { BatchOp } from "@/lib/data/types"
import { leaseInputSchema, utilityBillInputSchema } from "@/lib/schemas"

const USER = "u1"
const TODAY = "2026-06-15"
const FILE = {
  name: "a.pdf",
  mimeType: "application/pdf" as const,
  size: 12,
  dataUrl: "data:application/pdf;base64,AA==",
}

/** Base de démo avec pièces jointes ; `viaHttp` passe par le vrai client et son JSON. */
function setup(viaHttp: boolean) {
  const demoData = prepareDemoData(demo, TODAY)
  demoData.utilityBills[0].file = FILE
  demoData.leases[0].contractFile = FILE
  demoData.properties[0].purchasePrice = 100000
  let db = replaceUserData(normalizeDatabase(null), USER, demoData)
  const apply = (ops: BatchOp[]) => {
    const applied = applyBatch(db, USER, ops)
    db = applied.db
    return applied.result
  }
  vi.stubGlobal("fetch", async (_url: string, init: RequestInit) =>
    Response.json(apply((JSON.parse(init.body as string) as { ops: BatchOp[] }).ops))
  )
  return {
    data: () => getUserData(db, USER),
    run: async (ops: BatchOp[]) => (viaHttp ? createHttpStore().batch(ops) : apply(ops)),
  }
}

afterEach(() => vi.unstubAllGlobals())

describe.each([
  ["file", true],
  ["local", false],
])("champs facultatifs vidés, mode %s", (_mode, viaHttp) => {
  it("retirer le justificatif d'une facture", async () => {
    const app = setup(viaHttp)
    const bill = app.data().utilityBills[0]
    const values = utilityBillInputSchema.parse({ ...bill, file: null })
    await app.run(saveBillOps(app.data(), values, bill.id))
    expect(app.data().utilityBills[0].file).toBeUndefined()
    expect(app.data().utilityBills[0].provider).toBe(bill.provider)
  })

  it("retirer le fichier d'un contrat", async () => {
    const app = setup(viaHttp)
    const lease = app.data().leases[0]
    const values = leaseInputSchema.parse({ ...lease, contractFile: null })
    await app.run(updateLeaseOps(app.data(), lease.id, values, TODAY))
    expect(app.data().leases[0].contractFile).toBeUndefined()
  })

  it("effacer le prix d'achat d'un bien", async () => {
    const app = setup(viaHttp)
    const property = app.data().properties[0]
    await app.run(savePropertyOps(app.data(), { ...property, purchasePrice: undefined }, property.id, false))
    expect(app.data().properties[0].purchasePrice).toBeUndefined()
  })

  it("un champ absent de la modification est conservé", async () => {
    const app = setup(viaHttp)
    const lease = app.data().leases[0]
    await app.run(updateLeaseOps(app.data(), lease.id, { notes: "ok" }, TODAY))
    expect(app.data().leases[0]).toMatchObject({ notes: "ok", contractFile: FILE })
  })
})
