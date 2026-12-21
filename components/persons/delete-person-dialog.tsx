"use client"

import { ConfirmDialog } from "@/components/common/confirm-dialog"
import { runMutation } from "@/components/common/mutation"
import { useBatch, useDb } from "@/hooks/use-data"
import { isPersonInUse, personName } from "@/lib/business/persons"
import { deletePersonOps, PERSON_IN_USE_MESSAGE } from "@/lib/data/operations"
import type { Person } from "@/types"

/** Suppression d'une personne : bloquée si elle bénéficie d'un bien ou a un historique. */
export function DeletePersonDialog({
  person,
  open,
  onOpenChange,
  onDeleted,
}: {
  person: Person | null
  open: boolean
  onOpenChange(open: boolean): void
  onDeleted?(): void
}) {
  const { data } = useDb()
  const batch = useBatch()
  if (!person) return null
  const blocked = isPersonInUse(data, person.id)

  return (
    <ConfirmDialog
      open={open}
      onOpenChange={onOpenChange}
      title={`Supprimer « ${personName(person)} » ?`}
      disabled={blocked}
      description={blocked ? PERSON_IN_USE_MESSAGE : "Cette action est définitive."}
      onConfirm={async () => {
        const ok = await runMutation(
          async () => batch.mutateAsync(deletePersonOps(data, person.id)),
          "Personne supprimée",
          personName(person)
        )
        if (ok) onDeleted?.()
      }}
    />
  )
}
