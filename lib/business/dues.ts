import type { Lease, RentDue } from "@/types"

import { roundMoney } from "@/lib/format"

import { addDaysISO, addMonthsISO, dayInMonth } from "./dates"
import { FREQUENCY_MONTHS, rentAt } from "./leases"

export interface DueSpec {
  periodStart: string
  periodEnd: string
  dueDate: string
  amountDue: number
  rentPart: number
  chargesPart: number
}

/** Horizon de génération pour un contrat sans date de fin : 12 mois glissants. */
export const OPEN_ENDED_HORIZON_MONTHS = 12
const MAX_PERIODS = 600

type ScheduleLease = Pick<
  Lease,
  "startDate" | "endDate" | "paymentDay" | "paymentFrequency" | "rentAmount" | "chargesAmount" | "rentRevisions"
>

/**
 * Génère l'échéancier théorique d'un contrat.
 *
 * - Les périodes sont calculées depuis `startDate` (k × n mois) pour éviter la
 *   dérive des fins de mois (31 janvier → 28/29 février → 31 mars).
 * - La date d'échéance est le `paymentDay` du mois de début de période, ou le
 *   dernier jour du mois si celui-ci est plus court.
 * - Le montant dû = (loyer + charges applicables au début de période) × n mois.
 * - Sans date de fin, on génère jusqu'à 12 mois après `today`.
 */
export function generateDueSchedule(lease: ScheduleLease, today: string): DueSpec[] {
  const months = FREQUENCY_MONTHS[lease.paymentFrequency]
  const horizon = lease.endDate ? lease.endDate : addMonthsISO(today, OPEN_ENDED_HORIZON_MONTHS)
  const specs: DueSpec[] = []

  for (let k = 0; k < MAX_PERIODS; k++) {
    const periodStart = addMonthsISO(lease.startDate, k * months)
    if (periodStart > horizon) break
    let periodEnd = addDaysISO(addMonthsISO(lease.startDate, (k + 1) * months), -1)
    if (lease.endDate && periodEnd > lease.endDate) periodEnd = lease.endDate
    const { rent, charges } = rentAt(lease, periodStart)
    specs.push({
      periodStart,
      periodEnd,
      dueDate: dayInMonth(periodStart, lease.paymentDay),
      amountDue: roundMoney((rent + charges) * months),
      rentPart: roundMoney(rent * months),
      chargesPart: roundMoney(charges * months),
    })
  }
  return specs
}

/** Une échéance est soldée si elle a au moins un paiement et un solde ≤ 0. */
export function isSettled(amountDue: number, paid: number | undefined): boolean {
  return paid !== undefined && roundMoney(amountDue - paid) <= 0
}

/**
 * Part de loyer et part de charges d'une échéance ; leur somme est toujours
 * égale au montant dû. Sans détail enregistré, on reprend celui du contrat
 * ou, si le total diffère, on conserve les charges et on ajuste le loyer.
 */
export function dueBreakdown(
  due: Pick<RentDue, "periodStart" | "amountDue" | "rentPart" | "chargesPart">,
  lease: Pick<Lease, "paymentFrequency" | "rentAmount" | "chargesAmount" | "rentRevisions">
): { rent: number; charges: number } {
  if (due.rentPart !== undefined && due.chargesPart !== undefined) {
    return { rent: due.rentPart, charges: due.chargesPart }
  }
  const months = FREQUENCY_MONTHS[lease.paymentFrequency]
  const current = rentAt(lease, due.periodStart)
  const charges = Math.min(roundMoney(current.charges * months), due.amountDue)
  return { rent: roundMoney(due.amountDue - charges), charges }
}

export interface DueSyncPlan {
  create: DueSpec[]
  update: { id: string; patch: Partial<DueSpec> }[]
  remove: string[]
}

/**
 * Compare l'échéancier théorique aux échéances existantes et retourne les
 * opérations nécessaires, sans jamais dupliquer (clé : début de période).
 * Les échéances devenues inutiles ne sont supprimées que si aucun paiement
 * n'y est rattaché. Une échéance soldée garde son montant et sa date : seule
 * sa fin de période suit le contrat.
 *
 * `paidByDue` : total payé par échéance ayant au moins un paiement.
 * `previous` : contrat avant modification, pour conserver le détail d'origine
 * des échéances soldées qui n'en ont pas d'enregistré.
 */
export function planDueSync(
  lease: ScheduleLease,
  existing: Pick<RentDue, "id" | "periodStart" | "periodEnd" | "dueDate" | "amountDue" | "rentPart" | "chargesPart">[],
  paidByDue: ReadonlyMap<string, number>,
  today: string,
  previous: ScheduleLease = lease
): DueSyncPlan {
  const expected = generateDueSchedule(lease, today)
  const byStart = new Map(existing.map((due) => [due.periodStart, due]))
  const plan: DueSyncPlan = { create: [], update: [], remove: [] }
  const kept = new Set<string>()

  for (const spec of expected) {
    const current = byStart.get(spec.periodStart)
    if (!current) {
      plan.create.push(spec)
      continue
    }
    kept.add(current.id)
    const patch: Partial<DueSpec> = {}
    if (current.periodEnd !== spec.periodEnd) patch.periodEnd = spec.periodEnd
    const hasBreakdown = current.rentPart !== undefined && current.chargesPart !== undefined
    if (isSettled(current.amountDue, paidByDue.get(current.id))) {
      const before = dueBreakdown(current, previous)
      if (!hasBreakdown && before.charges !== dueBreakdown(current, lease).charges) {
        patch.rentPart = before.rent
        patch.chargesPart = before.charges
      }
    } else {
      if (current.dueDate !== spec.dueDate) patch.dueDate = spec.dueDate
      if (current.amountDue !== spec.amountDue) patch.amountDue = spec.amountDue
      const breakdownChanged = current.rentPart !== spec.rentPart || current.chargesPart !== spec.chargesPart
      if (patch.amountDue !== undefined || (hasBreakdown && breakdownChanged)) {
        patch.rentPart = spec.rentPart
        patch.chargesPart = spec.chargesPart
      }
    }
    if (Object.keys(patch).length > 0) plan.update.push({ id: current.id, patch })
  }

  // Doublons éventuels (même début de période) ou périodes hors échéancier.
  for (const due of existing) {
    if (!kept.has(due.id) && !paidByDue.has(due.id)) plan.remove.push(due.id)
  }
  return plan
}
