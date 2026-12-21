"use client"

import Link from "next/link"
import { useMemo } from "react"

import { RowList, SectionCard, Stat } from "@/components/common/detail"
import { DueStatusBadge, LeaseStatusBadge } from "@/components/common/status-badge"
import { useLookups } from "@/hooks/use-lookups"
import { tenantBalance } from "@/lib/business/persons"
import { formatCurrency, formatDate, formatPeriod, METHOD_LABELS, roundMoney } from "@/lib/format"
import type { Person } from "@/types"

/** Situation d'une personne comme locataire : contrats, solde dû et paiements. */
export function TenantSection({ person }: { person: Person }) {
  const { data, leases, dues, propertyName } = useLookups()

  const view = useMemo(() => {
    const own = [...leases.values()]
      .filter((lease) => lease.tenantIds.includes(person.id))
      .sort((a, b) => b.startDate.localeCompare(a.startDate))
    const leaseIds = new Set(own.map((lease) => lease.id))
    const payments = data.payments
      .filter((payment) => payment.tenantId === person.id || leaseIds.has(payment.leaseId))
      .sort((a, b) => b.date.localeCompare(a.date))
    const overdue = dues
      .filter((due) => leaseIds.has(due.leaseId) && due.status === "en retard")
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
    return {
      own,
      payments,
      overdue,
      balance: tenantBalance(person.id, own, dues),
      paidTotal: roundMoney(payments.reduce((total, payment) => total + payment.amount, 0)),
    }
  }, [person.id, leases, data.payments, dues])

  const current = view.own.find((lease) => lease.computedStatus === "actif")

  return (
    <section aria-labelledby="tenant-title" className="mt-8">
      <h2 id="tenant-title" className="mb-3 font-heading text-lg font-semibold">
        En tant que locataire
      </h2>
      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat
          label="Solde dû"
          value={formatCurrency(view.balance)}
          tone={view.balance > 0 ? "late" : undefined}
          hint={view.overdue.length ? `${view.overdue.length} échéance(s) en retard` : "À jour"}
        />
        <Stat label="Total payé" value={formatCurrency(view.paidTotal)} hint={`${view.payments.length} paiement(s)`} />
        <Stat label="Contrats" value={view.own.length} />
        <Stat label="Loyer actuel" value={current ? formatCurrency(current.rentAmount + current.chargesAmount) : "—"} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <SectionCard title="Contrats">
          <RowList empty="Aucun contrat.">
            {view.own.map((lease) => (
              <li key={lease.id} className="flex items-center justify-between gap-3 py-2.5">
                <div className="min-w-0">
                  <Link href={`/contrats/detail?id=${lease.id}`} className="font-medium hover:underline">
                    {propertyName(lease.propertyId)}
                  </Link>
                  <p className="text-xs text-muted-foreground">
                    {formatDate(lease.startDate)} → {lease.endDate ? formatDate(lease.endDate) : "indéterminée"} ·{" "}
                    {formatCurrency(lease.rentAmount + lease.chargesAmount)}
                  </p>
                </div>
                <LeaseStatusBadge status={lease.computedStatus} />
              </li>
            ))}
          </RowList>
        </SectionCard>

        <SectionCard title="Échéances en retard">
          <RowList empty="Aucune échéance en retard.">
            {view.overdue.map((due) => (
              <li key={due.id} className="flex items-center justify-between gap-3 py-2.5">
                <div>
                  <p className="text-sm font-medium">{formatPeriod(due.periodStart, due.periodEnd)}</p>
                  <p className="text-xs text-muted-foreground">Échue le {formatDate(due.dueDate)}</p>
                </div>
                <div className="flex flex-col items-end gap-1">
                  <span className="tabular font-medium text-status-late">{formatCurrency(due.balance)}</span>
                  <DueStatusBadge status={due.status} />
                </div>
              </li>
            ))}
          </RowList>
        </SectionCard>

        <SectionCard title="Historique des paiements" className="lg:col-span-2">
          <RowList empty="Aucun paiement.">
            {view.payments.slice(0, 12).map((payment) => (
              <li key={payment.id} className="flex items-center justify-between gap-3 py-2.5">
                <div>
                  <p className="text-sm">{formatDate(payment.date)}</p>
                  <p className="text-xs text-muted-foreground">
                    {propertyName(payment.propertyId)} · {METHOD_LABELS[payment.method]}
                  </p>
                </div>
                <span className="tabular font-medium">{formatCurrency(payment.amount)}</span>
              </li>
            ))}
          </RowList>
        </SectionCard>
      </div>
    </section>
  )
}
