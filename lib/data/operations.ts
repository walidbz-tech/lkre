import { isSettled, planDueSync } from "@/lib/business/dues"
import {
  mergePersonFields,
  relinkDistribution,
  relinkLease,
  relinkPayment,
  relinkProperty,
  sharedProperty,
} from "@/lib/business/merge-persons"
import {
  distributeCharge,
  distributeRent,
  findIdNumberOwner,
  isOwnerCharge,
  isPersonInUse,
  personName,
  redistribute,
  undistributed,
} from "@/lib/business/persons"
import { computeLeaseStatus } from "@/lib/business/leases"
import { allocatePayment, enrichDues, paymentsByDue, sumAmounts } from "@/lib/business/payments"
import { addMonthsISO } from "@/lib/business/dates"
import { COLLECTIONS, emptyUserData, type CollectionName, type UserData } from "@/lib/schemas"
import type { Lease, MeterReading, Property, RentRevision } from "@/types"

import { newId } from "./db-core"
import { DataError, type BatchOp, type NewEntity } from "./types"

/**
 * Constructeurs d'opérations métier. Fonctions pures : elles lisent un
 * instantané `UserData` et retournent la liste d'opérations à appliquer
 * atomiquement via `DataStore.batch()`.
 */

type LeaseForSync = Pick<
  Lease,
  | "id"
  | "propertyId"
  | "startDate"
  | "endDate"
  | "paymentDay"
  | "paymentFrequency"
  | "rentAmount"
  | "chargesAmount"
  | "rentRevisions"
>

/** Total payé par échéance d'un contrat (échéances ayant au moins un paiement). */
function paidByDue(data: UserData, leaseId: string): Map<string, number> {
  const grouped = paymentsByDue(data.payments.filter((payment) => payment.leaseId === leaseId))
  return new Map([...grouped].map(([dueId, payments]) => [dueId, sumAmounts(payments)]))
}

/** Le contrat a-t-il au moins une échéance soldée ? (verrouille la fréquence de paiement) */
export function hasSettledDues(data: UserData, leaseId: string): boolean {
  const paid = paidByDue(data, leaseId)
  return data.rentDues.some((due) => due.leaseId === leaseId && isSettled(due.amountDue, paid.get(due.id)))
}

export const FREQUENCY_LOCKED_MESSAGE =
  "Des échéances de ce contrat sont déjà soldées. Pour changer de fréquence, terminez-le puis créez un nouveau contrat."

/**
 * Synchronise les échéances d'un contrat avec son échéancier théorique.
 * `previous` : contrat avant modification, s'il vient d'être modifié.
 */
export function syncLeaseDuesOps(
  data: UserData,
  lease: LeaseForSync,
  today: string,
  previous: LeaseForSync = lease
): BatchOp[] {
  const existing = data.rentDues.filter((due) => due.leaseId === lease.id)
  const plan = planDueSync(lease, existing, paidByDue(data, lease.id), today, previous)
  return [
    ...plan.remove.map<BatchOp>((id) => ({ op: "remove", collection: "rentDues", id })),
    ...plan.update.map<BatchOp>(({ id, patch }) => ({ op: "update", collection: "rentDues", id, patch })),
    ...plan.create.map<BatchOp>((spec) => ({
      op: "create",
      collection: "rentDues",
      data: { ...spec, leaseId: lease.id, propertyId: lease.propertyId },
    })),
  ]
}

export function syncAllDuesOps(data: UserData, today: string): BatchOp[] {
  return data.leases.flatMap((lease) => syncLeaseDuesOps(data, lease, today))
}

export type InitialReading = Pick<MeterReading, "type" | "index" | "unit"> & { note?: string }

function readingOps(
  readings: InitialReading[],
  lease: Pick<Lease, "id" | "propertyId">,
  date: string,
  context: MeterReading["context"]
): BatchOp[] {
  return readings.map((reading) => ({
    op: "create",
    collection: "meterReadings",
    data: {
      leaseId: lease.id,
      propertyId: lease.propertyId,
      type: reading.type,
      index: reading.index,
      unit: reading.unit,
      date,
      context,
      note: reading.note ?? "",
    },
  }))
}

export function createLeaseOps(
  data: UserData,
  input: NewEntity<"leases">,
  initialReadings: InitialReading[],
  today: string
): { ops: BatchOp[]; leaseId: string } {
  const leaseId = newId()
  const lease = { ...input, id: leaseId, status: computeLeaseStatus(input, today) }
  return {
    leaseId,
    ops: [
      { op: "create", collection: "leases", id: leaseId, data: { ...input, status: lease.status } },
      ...readingOps(initialReadings, lease, input.startDate, "entrée"),
      ...syncLeaseDuesOps(data, lease, today),
    ],
  }
}

export function updateLeaseOps(
  data: UserData,
  leaseId: string,
  patch: Partial<NewEntity<"leases">>,
  today: string
): BatchOp[] {
  const current = data.leases.find((lease) => lease.id === leaseId)
  if (!current) return []
  const merged = { ...current, ...patch }
  if (merged.paymentFrequency !== current.paymentFrequency && hasSettledDues(data, leaseId)) {
    throw new DataError(FREQUENCY_LOCKED_MESSAGE, 409, "frequency_locked")
  }
  const status = computeLeaseStatus(merged, today)
  return [
    { op: "update", collection: "leases", id: leaseId, patch: { ...patch, status } },
    ...syncLeaseDuesOps(data, merged, today, current),
  ]
}

export function terminateLeaseOps(
  data: UserData,
  leaseId: string,
  endDate: string,
  exitReadings: InitialReading[],
  today: string
): BatchOp[] {
  const current = data.leases.find((lease) => lease.id === leaseId)
  if (!current) return []
  return [
    ...updateLeaseOps(data, leaseId, { endDate, terminatedAt: today }, today),
    ...readingOps(exitReadings, current, endDate, "sortie"),
  ]
}

export function reviseRentOps(
  data: UserData,
  leaseId: string,
  revision: Omit<RentRevision, "oldRent" | "oldCharges">,
  today: string
): BatchOp[] {
  const current = data.leases.find((lease) => lease.id === leaseId)
  if (!current) return []
  const entry: RentRevision = {
    ...revision,
    oldRent: current.rentAmount,
    oldCharges: current.chargesAmount,
    newCharges: revision.newCharges ?? current.chargesAmount,
  }
  return updateLeaseOps(
    data,
    leaseId,
    {
      rentAmount: revision.newRent,
      chargesAmount: entry.newCharges,
      rentRevisions: [...(current.rentRevisions ?? []), entry],
    },
    today
  )
}

/** Suppression d'un contrat : échéances et paiements supprimés, relevés et factures détachés. */
export function deleteLeaseOps(data: UserData, leaseId: string): BatchOp[] {
  return [
    ...data.payments
      .filter((p) => p.leaseId === leaseId)
      .map<BatchOp>((p) => ({ op: "remove", collection: "payments", id: p.id })),
    ...data.rentDues
      .filter((d) => d.leaseId === leaseId)
      .map<BatchOp>((d) => ({ op: "remove", collection: "rentDues", id: d.id })),
    ...data.meterReadings
      .filter((r) => r.leaseId === leaseId)
      .map<BatchOp>((r) => ({ op: "update", collection: "meterReadings", id: r.id, patch: { leaseId: "" } })),
    ...data.utilityBills
      .filter((b) => b.leaseId === leaseId)
      .map<BatchOp>((b) => ({ op: "update", collection: "utilityBills", id: b.id, patch: { leaseId: "" } })),
    { op: "remove", collection: "leases", id: leaseId },
  ]
}

/** Suppression d'un bien et de tout ce qui s'y rattache. */
export function deletePropertyOps(data: UserData, propertyId: string): BatchOp[] {
  const leaseIds = new Set(data.leases.filter((l) => l.propertyId === propertyId).map((l) => l.id))
  const remove = (collection: CollectionName, ids: string[]): BatchOp[] =>
    ids.map((id) => ({ op: "remove", collection, id }))
  return [
    ...remove(
      "payments",
      data.payments.filter((p) => p.propertyId === propertyId || leaseIds.has(p.leaseId)).map((p) => p.id)
    ),
    ...remove(
      "rentDues",
      data.rentDues.filter((d) => d.propertyId === propertyId || leaseIds.has(d.leaseId)).map((d) => d.id)
    ),
    ...remove(
      "meterReadings",
      data.meterReadings.filter((r) => r.propertyId === propertyId).map((r) => r.id)
    ),
    ...remove(
      "utilityBills",
      data.utilityBills.filter((b) => b.propertyId === propertyId).map((b) => b.id)
    ),
    ...remove("leases", [...leaseIds]),
    { op: "remove", collection: "properties", id: propertyId },
  ]
}

export interface PaymentDraft {
  rentDueId: string
  tenantId: string
  amount: number
  date: string
  method: NewEntity<"payments">["method"]
  reference: string
  note: string
}

/** Enregistre un paiement, en reportant éventuellement l'excédent sur les échéances suivantes. */
export function recordPaymentOps(data: UserData, draft: PaymentDraft, spillOver: boolean, today: string): BatchOp[] {
  const due = data.rentDues.find((item) => item.id === draft.rentDueId)
  if (!due) return []
  const leaseDues = enrichDues(
    data.rentDues.filter((item) => item.leaseId === due.leaseId),
    data.payments,
    today
  )
  const { allocations } = allocatePayment(draft.amount, leaseDues, due.id, spillOver)
  const property = data.properties.find((item) => item.id === due.propertyId)
  return allocations.map((allocation, index) => ({
    op: "create",
    collection: "payments",
    data: {
      rentDueId: allocation.rentDueId,
      leaseId: due.leaseId,
      propertyId: due.propertyId,
      tenantId: draft.tenantId,
      amount: allocation.amount,
      date: draft.date,
      method: draft.method,
      reference: draft.reference,
      note: index === 0 ? draft.note : [draft.note, "Report d'excédent"].filter(Boolean).join(" — "),
      distribution: distributeRent(property, allocation.amount),
    },
  }))
}

/** Modifie un paiement ; sa répartition garde les personnes et les parts d'origine. */
export function updatePaymentOps(data: UserData, paymentId: string, patch: Partial<NewEntity<"payments">>): BatchOp[] {
  const current = data.payments.find((payment) => payment.id === paymentId)
  if (!current) return []
  const distribution = redistribute(current.distribution, patch.amount ?? current.amount)
  return [{ op: "update", collection: "payments", id: paymentId, patch: { ...patch, distribution } }]
}

/* ------------------------------------------------------------------ */
/* Factures                                                            */
/* ------------------------------------------------------------------ */

/**
 * Crée ou modifie une facture et sa répartition. Une facture est répartie
 * quand elle devient une charge du propriétaire ou change de bien ; ensuite,
 * elle garde ses personnes d'origine. Une charge antérieure à l'ajout de
 * bénéficiaires reste non répartie (voir `distributeHistoryOps`).
 */
export function saveBillOps(data: UserData, input: NewEntity<"utilityBills">, billId: string): BatchOp[] {
  const current = data.utilityBills.find((bill) => bill.id === billId)
  const alreadyCharged = !!current && isOwnerCharge(current) && current.propertyId === input.propertyId
  const distribution = !isOwnerCharge(input)
    ? null
    : alreadyCharged
      ? redistribute(current.distribution, input.amount)
      : distributeCharge(
          data.properties.find((property) => property.id === input.propertyId),
          input.amount
        )
  const payload = { ...input, distribution }
  return [
    current
      ? { op: "update", collection: "utilityBills", id: billId, patch: payload }
      : { op: "create", collection: "utilityBills", id: billId, data: payload },
  ]
}

/* ------------------------------------------------------------------ */
/* Biens et personnes                                                  */
/* ------------------------------------------------------------------ */

/** Répartit les opérations d'un bien qui ne le sont pas encore, sans toucher aux autres. */
function distributeHistoryOps(data: UserData, propertyId: string, property: Pick<Property, "shares">): BatchOp[] {
  const { payments, bills } = undistributed(data, propertyId)
  return [
    ...payments.map<BatchOp>((payment) => ({
      op: "update",
      collection: "payments",
      id: payment.id,
      patch: { distribution: distributeRent(property, payment.amount) },
    })),
    ...bills.map<BatchOp>((bill) => ({
      op: "update",
      collection: "utilityBills",
      id: bill.id,
      patch: { distribution: distributeCharge(property, bill.amount) },
    })),
  ]
}

/** Crée ou modifie un bien ; `withHistory` répartit aussi ses opérations passées non réparties. */
export function savePropertyOps(
  data: UserData,
  input: NewEntity<"properties">,
  propertyId: string,
  withHistory: boolean
): BatchOp[] {
  const exists = data.properties.some((property) => property.id === propertyId)
  const payload = { ...input, shares: input.shares ?? [] }
  return [
    exists
      ? { op: "update", collection: "properties", id: propertyId, patch: payload }
      : { op: "create", collection: "properties", id: propertyId, data: payload },
    ...(withHistory && payload.shares.length ? distributeHistoryOps(data, propertyId, payload) : []),
  ]
}

export const PERSON_IN_USE_MESSAGE =
  "Cette personne figure sur un contrat, bénéficie d'un bien ou a un historique de répartition."

/** Message si le numéro appartient déjà à une autre personne (`PER-11`). */
export function idNumberConflict(data: UserData, idNumber: string, personId: string): string | null {
  const owner = findIdNumberOwner(data.persons, idNumber, personId)
  return owner ? `Ce numéro est déjà celui de ${personName(owner)}.` : null
}

export function savePersonOps(data: UserData, input: NewEntity<"persons">, personId: string): BatchOp[] {
  const conflict = idNumberConflict(data, input.idNumber, personId)
  if (conflict) throw new DataError(conflict, 409, "id_number_taken")
  return [
    data.persons.some((person) => person.id === personId)
      ? { op: "update", collection: "persons", id: personId, patch: input }
      : { op: "create", collection: "persons", id: personId, data: input },
  ]
}

/**
 * Réunit la fiche `otherId` dans la fiche `keptId`, en un seul lot. `otherValues` :
 * saisie en cours sur la fiche absorbée, pour ne pas la perdre.
 */
export function mergePersonsOps(
  data: UserData,
  keptId: string,
  otherId: string,
  otherValues?: NewEntity<"persons">
): BatchOp[] {
  const kept = data.persons.find((person) => person.id === keptId)
  const other = data.persons.find((person) => person.id === otherId)
  if (!kept || !other || keptId === otherId) throw new DataError("Personne introuvable.", 404, "not_found")
  const property = sharedProperty(data, keptId, otherId)
  if (property) {
    throw new DataError(
      `Ces deux fiches bénéficient du même bien (${property.name}). Corrigez d'abord ses bénéficiaires.`,
      409,
      "shared_property"
    )
  }
  const ops: BatchOp[] = [
    { op: "update", collection: "persons", id: keptId, patch: mergePersonFields(kept, { ...other, ...otherValues }) },
  ]
  for (const item of data.properties) {
    const patch = relinkProperty(item, otherId, keptId)
    if (patch) ops.push({ op: "update", collection: "properties", id: item.id, patch })
  }
  for (const item of data.leases) {
    const patch = relinkLease(item, otherId, keptId)
    if (patch) ops.push({ op: "update", collection: "leases", id: item.id, patch })
  }
  for (const item of data.payments) {
    const patch = relinkPayment(item, otherId, keptId)
    if (patch) ops.push({ op: "update", collection: "payments", id: item.id, patch })
  }
  for (const item of data.utilityBills) {
    const patch = relinkDistribution(item, otherId, keptId)
    if (patch) ops.push({ op: "update", collection: "utilityBills", id: item.id, patch })
  }
  return [...ops, { op: "remove", collection: "persons", id: otherId }]
}

export function deletePersonOps(data: UserData, personId: string): BatchOp[] {
  if (isPersonInUse(data, personId)) throw new DataError(PERSON_IN_USE_MESSAGE, 409, "person_in_use")
  return [{ op: "remove", collection: "persons", id: personId }]
}

/* ------------------------------------------------------------------ */
/* Données de démonstration                                            */
/* ------------------------------------------------------------------ */

const DATE_KEYS = new Set([
  "startDate",
  "endDate",
  "terminatedAt",
  "date",
  "periodStart",
  "periodEnd",
  "dueDate",
  "issueDate",
  "paidDate",
])
const ID_KEYS = new Set(["id", "propertyId", "leaseId", "tenantId", "rentDueId", "personId"])

function monthsBetween(from: string, to: string): number {
  return (Number(to.slice(0, 4)) - Number(from.slice(0, 4))) * 12 + Number(to.slice(5, 7)) - Number(from.slice(5, 7))
}

/**
 * Prépare le jeu de démonstration : nouveaux identifiants (pas de collision
 * entre comptes) et dates décalées pour que `referenceDate` tombe ce mois-ci.
 */
export function prepareDemoData(
  example: { referenceDate: string } & Partial<Record<CollectionName, unknown[]>>,
  today: string
): UserData {
  const shift = monthsBetween(example.referenceDate, today)
  const idMap = new Map<string, string>()
  const mapId = (id: string) => {
    if (!id) return id
    if (!idMap.has(id)) idMap.set(id, newId())
    return idMap.get(id)!
  }
  const transform = (value: unknown, key?: string): unknown => {
    if (Array.isArray(value)) return value.map((item) => (key === "tenantIds" ? mapId(String(item)) : transform(item)))
    if (value && typeof value === "object") {
      return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, transform(v, k)]))
    }
    if (typeof value === "string" && key && ID_KEYS.has(key)) return mapId(value)
    if (
      typeof value === "string" &&
      key &&
      (DATE_KEYS.has(key) || key === "date") &&
      /^\d{4}-\d{2}-\d{2}$/.test(value)
    ) {
      return shiftDate(value, shift)
    }
    return value
  }
  const data = emptyUserData()
  for (const collection of COLLECTIONS) {
    ;(data[collection] as unknown[]) = ((example[collection] ?? []) as unknown[]).map((item) => transform(item))
  }
  // L'historique des biens ayant des bénéficiaires est réparti, comme dans l'application.
  for (const property of data.properties) {
    for (const payment of data.payments) {
      if (payment.propertyId === property.id) payment.distribution = distributeRent(property, payment.amount)
    }
    for (const bill of data.utilityBills) {
      if (bill.propertyId === property.id && isOwnerCharge(bill)) {
        bill.distribution = distributeCharge(property, bill.amount)
      }
    }
  }
  return data
}

function shiftDate(value: string, months: number): string {
  // Conserve « fin de mois » : un 31 reste le dernier jour du mois.
  return addMonthsISO(value, months)
}
