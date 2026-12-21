"use client"

import { EyeIcon, PencilIcon, PlusIcon, Trash2Icon, UsersRoundIcon } from "lucide-react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useMemo, useState } from "react"

import { EmptyState } from "@/components/common/empty-state"
import { ErrorState } from "@/components/common/error-state"
import { PageHeader } from "@/components/common/page-header"
import { PageSkeleton } from "@/components/common/page-skeleton"
import { RowActions } from "@/components/common/row-actions"
import { Pill } from "@/components/common/status-badge"
import { Button } from "@/components/ui/button"
import { useLookups } from "@/hooks/use-lookups"
import { ID_NUMBER_MISSING, personLabel, personName, personTotals } from "@/lib/business/persons"
import type { Person } from "@/types"

import { AmountsRow } from "./amounts-row"
import { DeletePersonDialog } from "./delete-person-dialog"
import { PersonFormDialog } from "./person-form"

export function PersonsPage() {
  const router = useRouter()
  const { data, isLoading, error, refetch } = useLookups()
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Person | null>(null)
  const [deleting, setDeleting] = useState<Person | null>(null)

  const rows = useMemo(
    () =>
      [...data.persons]
        .sort((a, b) => a.lastName.localeCompare(b.lastName) || a.firstName.localeCompare(b.firstName))
        .map((person) => ({
          person,
          totals: personTotals(data, person.id, null),
          properties: data.properties
            .filter((property) => property.shares?.some((item) => item.personId === person.id))
            .map((property) => property.name),
        })),
    [data]
  )

  if (isLoading) return <PageSkeleton />
  if (error) return <ErrorState error={error} onRetry={() => refetch()} />

  const openForm = (person: Person | null) => {
    setEditing(person)
    setFormOpen(true)
  }
  const addButton = (
    <Button onClick={() => openForm(null)}>
      <PlusIcon /> Nouvelle personne
    </Button>
  )

  return (
    <>
      <PageHeader
        title="Personnes"
        description="Les bénéficiaires de vos biens et ce qui revient à chacun."
        actions={addButton}
      />
      {rows.length === 0 ? (
        <EmptyState
          icon={UsersRoundIcon}
          title="Aucune personne"
          description="Ajoutez une personne, puis choisissez-la comme bénéficiaire d'un bien pour lui attribuer sa part des loyers."
          action={addButton}
        />
      ) : (
        <ul className="space-y-3" aria-label="Liste des personnes">
          {rows.map(({ person, totals, properties }) => (
            <li key={person.id} className="flex items-start gap-2 rounded-xl border bg-card p-4">
              <div className="min-w-0 flex-1">
                <AmountsRow amounts={totals}>
                  <Link
                    href={`/personnes/detail?id=${person.id}`}
                    className="font-heading font-semibold hover:underline"
                  >
                    {personName(person)}
                  </Link>
                  <div className="mt-0.5 text-sm break-words text-muted-foreground">
                    {person.idNumber ? (
                      `Pièce d'identité ${person.idNumber}`
                    ) : (
                      <Pill tone="late">{ID_NUMBER_MISSING}</Pill>
                    )}
                  </div>
                  <p className="mt-0.5 text-sm text-muted-foreground">
                    {properties.length ? properties.join(", ") : "Aucun bien"}
                  </p>
                </AmountsRow>
              </div>
              <RowActions
                label={personLabel(person)}
                actions={[
                  {
                    label: "Voir la fiche",
                    icon: EyeIcon,
                    onSelect: () => router.push(`/personnes/detail?id=${person.id}`),
                  },
                  { label: "Modifier", icon: PencilIcon, onSelect: () => openForm(person) },
                  {
                    label: "Supprimer",
                    icon: Trash2Icon,
                    destructive: true,
                    separatorBefore: true,
                    onSelect: () => setDeleting(person),
                  },
                ]}
              />
            </li>
          ))}
        </ul>
      )}
      <PersonFormDialog open={formOpen} onOpenChange={setFormOpen} person={editing} />
      <DeletePersonDialog person={deleting} open={!!deleting} onOpenChange={(open) => !open && setDeleting(null)} />
    </>
  )
}
