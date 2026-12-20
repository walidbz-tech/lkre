"use client"

import { EyeIcon, PencilIcon, PlusIcon, Trash2Icon, UsersRoundIcon } from "lucide-react"
import { useRouter } from "next/navigation"
import { useMemo, useState } from "react"
import Link from "next/link"

import { EmptyState } from "@/components/common/empty-state"
import { ErrorState } from "@/components/common/error-state"
import { PageHeader } from "@/components/common/page-header"
import { PageSkeleton } from "@/components/common/page-skeleton"
import { RowActions } from "@/components/common/row-actions"
import { Button } from "@/components/ui/button"
import { useLookups } from "@/hooks/use-lookups"
import { familyTotals, memberName } from "@/lib/business/families"
import { formatCurrency } from "@/lib/format"
import type { Family } from "@/types"

import { DeleteFamilyDialog } from "./delete-family-dialog"
import { FamilyFormDialog } from "./family-form"

export function FamiliesPage() {
  const router = useRouter()
  const { data, isLoading, error, refetch } = useLookups()
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Family | null>(null)
  const [deleting, setDeleting] = useState<Family | null>(null)

  const rows = useMemo(
    () =>
      [...data.families]
        .sort((a, b) => a.name.localeCompare(b.name))
        .map((family) => ({
          family,
          net: familyTotals(data, family.id, null).net,
          properties: data.properties.filter((property) => property.familyId === family.id).map((item) => item.name),
        })),
    [data]
  )

  if (isLoading) return <PageSkeleton />
  if (error) return <ErrorState error={error} onRetry={() => refetch()} />

  const openForm = (family: Family | null) => {
    setEditing(family)
    setFormOpen(true)
  }
  const addButton = (
    <Button onClick={() => openForm(null)}>
      <PlusIcon /> Nouvelle famille
    </Button>
  )

  return (
    <>
      <PageHeader
        title="Familles"
        description="Les membres propriétaires de vos biens et ce qui revient à chacun."
        actions={addButton}
      />
      {rows.length === 0 ? (
        <EmptyState
          icon={UsersRoundIcon}
          title="Aucune famille"
          description="Ajoutez une famille et ses membres, puis reliez-la à un bien pour répartir les loyers."
          action={addButton}
        />
      ) : (
        <ul className="grid gap-3 md:grid-cols-2" aria-label="Liste des familles">
          {rows.map(({ family, net, properties }) => (
            <li key={family.id} className="rounded-xl border bg-card p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <Link
                    href={`/familles/detail?id=${family.id}`}
                    className="font-heading font-semibold hover:underline"
                  >
                    {family.name}
                  </Link>
                  <p className="text-sm text-muted-foreground">
                    {family.members.length} membre{family.members.length > 1 ? "s" : ""} :{" "}
                    {family.members.map(memberName).join(", ")}
                  </p>
                </div>
                <RowActions
                  label={family.name}
                  actions={[
                    {
                      label: "Voir la fiche",
                      icon: EyeIcon,
                      onSelect: () => router.push(`/familles/detail?id=${family.id}`),
                    },
                    { label: "Modifier", icon: PencilIcon, onSelect: () => openForm(family) },
                    {
                      label: "Supprimer",
                      icon: Trash2Icon,
                      destructive: true,
                      separatorBefore: true,
                      onSelect: () => setDeleting(family),
                    },
                  ]}
                />
              </div>
              <div className="mt-3 flex items-end justify-between gap-3 text-sm">
                <span className="min-w-0 text-muted-foreground">
                  {properties.length ? properties.join(", ") : "Aucun bien relié"}
                </span>
                <span className="text-right">
                  <span className="block text-xs text-muted-foreground">Net réparti</span>
                  <span className="tabular font-medium">{formatCurrency(net)}</span>
                </span>
              </div>
            </li>
          ))}
        </ul>
      )}
      <FamilyFormDialog open={formOpen} onOpenChange={setFormOpen} family={editing} />
      <DeleteFamilyDialog family={deleting} open={!!deleting} onOpenChange={(open) => !open && setDeleting(null)} />
    </>
  )
}
