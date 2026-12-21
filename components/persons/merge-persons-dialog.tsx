"use client"

import { ConfirmDialog } from "@/components/common/confirm-dialog"
import { runMutation } from "@/components/common/mutation"
import { useBatch } from "@/hooks/use-data"
import { useLookups } from "@/hooks/use-lookups"
import { sharedProperty } from "@/lib/business/merge-persons"
import { personName } from "@/lib/business/persons"
import { mergePersonsOps } from "@/lib/data/operations"
import type { NewEntity } from "@/lib/data/types"
import { formatDate } from "@/lib/format"
import type { Person } from "@/types"

/** Montre les deux fiches, puis réunit `other` dans `kept` après confirmation. */
export function MergePersonsDialog({
  kept,
  other,
  otherValues,
  open,
  onOpenChange,
  onMerged,
}: {
  kept: Person
  other: Person
  otherValues: NewEntity<"persons">
  open: boolean
  onOpenChange(open: boolean): void
  onMerged(): void
}) {
  const { data } = useLookups()
  const batch = useBatch()
  const shared = sharedProperty(data, kept.id, other.id)

  return (
    <ConfirmDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Fusionner ces deux fiches ?"
      confirmLabel="Fusionner"
      disabled={!!shared}
      description={
        shared
          ? `Ces deux fiches bénéficient du même bien (${shared.name}). Corrigez d'abord ses bénéficiaires.`
          : "Les contrats, paiements et parts seront réunis sur une seule fiche. Cette action est définitive."
      }
      onConfirm={async () => {
        const ok = await runMutation(
          async () => batch.mutateAsync(mergePersonsOps(data, kept.id, other.id, otherValues)),
          "Fiches fusionnées",
          personName(kept)
        )
        if (ok) onMerged()
      }}
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <PersonSummary title="Fiche conservée" person={kept} />
        <PersonSummary title="Fiche réunie à celle-ci" person={{ ...other, ...otherValues }} />
      </div>
    </ConfirmDialog>
  )
}

function PersonSummary({ title, person }: { title: string; person: Person }) {
  const { data, propertyName } = useLookups()
  const leases = data.leases.filter((lease) => lease.tenantIds.includes(person.id))
  const properties = data.properties.filter((item) => item.shares?.some((share) => share.personId === person.id))
  const lines = [
    person.birthDate ? `Né(e) le ${formatDate(person.birthDate)}` : null,
    [person.phone, person.email].filter(Boolean).join(" · ") || null,
    leases.length ? `Locataire : ${leases.map((lease) => propertyName(lease.propertyId)).join(", ")}` : null,
    properties.length ? `Bénéficiaire : ${properties.map((property) => property.name).join(", ")}` : null,
  ].filter((line) => line !== null)
  return (
    <div className="min-w-0 rounded-lg border p-3 text-left text-sm break-words">
      <p className="text-xs text-muted-foreground">{title}</p>
      <p className="font-medium">{personName(person)}</p>
      {lines.map((line) => (
        <p key={line} className="text-muted-foreground">
          {line}
        </p>
      ))}
    </div>
  )
}
