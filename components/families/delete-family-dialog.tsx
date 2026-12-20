"use client"

import { ConfirmDialog } from "@/components/common/confirm-dialog"
import { runMutation } from "@/components/common/mutation"
import { useBatch, useDb } from "@/hooks/use-data"
import { isFamilyInUse } from "@/lib/business/families"
import { deleteFamilyOps, FAMILY_IN_USE_MESSAGE } from "@/lib/data/operations"
import type { Family } from "@/types"

/** Suppression d'une famille : bloquée si elle est reliée à un bien ou a un historique. */
export function DeleteFamilyDialog({
  family,
  open,
  onOpenChange,
  onDeleted,
}: {
  family: Family | null
  open: boolean
  onOpenChange(open: boolean): void
  onDeleted?(): void
}) {
  const { data } = useDb()
  const batch = useBatch()
  if (!family) return null
  const blocked = isFamilyInUse(data, family.id)

  return (
    <ConfirmDialog
      open={open}
      onOpenChange={onOpenChange}
      title={`Supprimer « ${family.name} » ?`}
      disabled={blocked}
      description={blocked ? FAMILY_IN_USE_MESSAGE : "Cette action est définitive."}
      onConfirm={async () => {
        const ok = await runMutation(
          async () => batch.mutateAsync(deleteFamilyOps(data, family.id)),
          "Famille supprimée",
          family.name
        )
        if (ok) onDeleted?.()
      }}
    />
  )
}
