"use client"

import { EyeIcon, PencilIcon, PlusIcon, Trash2Icon, UsersRoundIcon } from "lucide-react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { useMemo, useState } from "react"

import { DataTable, MobileCard } from "@/components/common/data-table"
import { EmptyState } from "@/components/common/empty-state"
import { ErrorState } from "@/components/common/error-state"
import { PageHeader } from "@/components/common/page-header"
import { PageSkeleton } from "@/components/common/page-skeleton"
import { RowActions } from "@/components/common/row-actions"
import { SearchInput, Toolbar } from "@/components/common/search-input"
import { FilterSelect } from "@/components/common/select-field"
import { Pill } from "@/components/common/status-badge"
import { Button } from "@/components/ui/button"
import { useLookups } from "@/hooks/use-lookups"
import {
  personLabel,
  personName,
  personRoles,
  personTotals,
  personWarning,
  tenantBalance,
} from "@/lib/business/persons"
import { formatCurrency } from "@/lib/format"
import { columnHelper } from "@/lib/table"
import type { Person } from "@/types"

import { DeletePersonDialog } from "./delete-person-dialog"
import { PersonFormDialog } from "./person-form"
import { RolePills, tenantSituation, type Situation } from "./role-pills"

interface PersonRow {
  person: Person
  name: string
  idNumber: string
  warning: string | null
  contact: string
  roles: ReturnType<typeof personRoles>
  roleText: string
  situation: Situation | null
  balance: number
  net: number
}

const helper = columnHelper<PersonRow>()

export function PersonsPage() {
  const router = useRouter()
  const { data, isLoading, error, refetch, leases, dues } = useLookups()
  const [search, setSearch] = useState("")
  const [role, setRole] = useState(useSearchParams().get("role") ?? "all")
  const [situation, setSituation] = useState("all")
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Person | null>(null)
  const [deleting, setDeleting] = useState<Person | null>(null)

  const rows = useMemo<PersonRow[]>(() => {
    const allLeases = [...leases.values()]
    return data.persons.map((person) => {
      const roles = personRoles(data, person.id)
      const personSituation = tenantSituation(allLeases.filter((lease) => lease.tenantIds.includes(person.id)))
      return {
        person,
        name: `${person.lastName} ${person.firstName}`,
        idNumber: person.idNumber,
        warning: personWarning(data.persons, person),
        contact: [person.phone, person.email].filter(Boolean).join(" · "),
        roles,
        roleText: [roles.tenant && `Locataire ${personSituation}`, roles.beneficiary && "Bénéficiaire"]
          .filter(Boolean)
          .join(" "),
        situation: personSituation,
        balance: tenantBalance(person.id, allLeases, dues),
        net: personTotals(data, person.id, null).net,
      }
    })
  }, [data, leases, dues])

  const filtered = useMemo(
    () =>
      rows.filter(
        (row) =>
          (role === "all" || (role === "locataire" ? row.roles.tenant : row.roles.beneficiary)) &&
          (situation === "all" || row.situation === situation)
      ),
    [rows, role, situation]
  )

  const openDetail = (person: Person) => router.push(`/personnes/detail?id=${person.id}`)
  const openForm = (person: Person | null) => {
    setEditing(person)
    setFormOpen(true)
  }

  const columns = useMemo(
    () =>
      helper.columns([
        helper.accessor("name", {
          header: "Personne",
          cell: (info) => {
            const { person } = info.row.original
            return (
              <Link
                href={`/personnes/detail?id=${person.id}`}
                onClick={(event) => event.stopPropagation()}
                className="font-medium hover:underline"
              >
                {personName(person)}
              </Link>
            )
          },
        }),
        helper.accessor("idNumber", {
          header: "Pièce d'identité",
          cell: (info) => (
            <span className="flex flex-wrap items-center gap-1.5">
              {info.getValue()}
              {info.row.original.warning ? <Pill tone="late">{info.row.original.warning}</Pill> : null}
            </span>
          ),
        }),
        helper.accessor("contact", {
          header: "Contact",
          cell: (info) => <span className="whitespace-normal text-muted-foreground">{info.getValue() || "—"}</span>,
        }),
        helper.accessor("roleText", {
          header: "Rôles",
          cell: (info) => <RolePills roles={info.row.original.roles} situation={info.row.original.situation} />,
        }),
        helper.accessor("balance", {
          header: "Solde dû",
          meta: { align: "right" },
          cell: (info) =>
            !info.row.original.roles.tenant ? (
              "—"
            ) : info.getValue() > 0 ? (
              <span className="font-medium text-status-late">{formatCurrency(info.getValue())}</span>
            ) : (
              formatCurrency(0)
            ),
        }),
        helper.accessor("net", {
          header: "Net à recevoir",
          meta: { align: "right" },
          cell: (info) =>
            info.row.original.roles.beneficiary || info.getValue() !== 0 ? formatCurrency(info.getValue()) : "—",
        }),
        helper.display({
          id: "actions",
          header: () => <span className="sr-only">Actions</span>,
          meta: { className: "w-12" },
          cell: (info) => {
            const { person } = info.row.original
            return (
              <RowActions
                label={personLabel(person)}
                actions={[
                  { label: "Voir la fiche", icon: EyeIcon, onSelect: () => openDetail(person) },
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
            )
          },
        }),
      ]),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  )

  if (isLoading) return <PageSkeleton />
  if (error) return <ErrorState error={error} onRetry={() => refetch()} />

  const addButton = (
    <Button onClick={() => openForm(null)}>
      <PlusIcon /> Nouvelle personne
    </Button>
  )

  return (
    <>
      <PageHeader
        title="Personnes"
        description="Vos locataires et les bénéficiaires de vos biens. Une même personne peut être les deux."
        actions={addButton}
      />
      {data.persons.length === 0 ? (
        <EmptyState
          icon={UsersRoundIcon}
          title="Aucune personne"
          description="Ajoutez une personne, puis choisissez-la comme locataire d'un contrat ou bénéficiaire d'un bien."
          action={addButton}
        />
      ) : (
        <>
          <Toolbar>
            <SearchInput value={search} onChange={setSearch} placeholder="Rechercher un nom, un numéro…" />
            <FilterSelect
              ariaLabel="Filtrer par rôle"
              value={role}
              onValueChange={(value) => {
                setRole(value)
                if (value !== "locataire") setSituation("all")
              }}
              allLabel="Toutes les personnes"
              options={[
                { value: "locataire", label: "Locataires" },
                { value: "beneficiaire", label: "Bénéficiaires" },
              ]}
            />
            {role === "locataire" ? (
              <FilterSelect
                ariaLabel="Filtrer par situation"
                value={situation}
                onValueChange={setSituation}
                allLabel="Toutes les situations"
                options={[
                  { value: "en place", label: "En place" },
                  { value: "à venir", label: "À venir" },
                  { value: "ancien", label: "Ancien" },
                ]}
              />
            ) : null}
          </Toolbar>
          <DataTable
            caption="Liste des personnes"
            columns={columns}
            data={filtered}
            search={search}
            getRowId={(row) => row.person.id}
            initialSorting={[{ id: "name", desc: false }]}
            onRowClick={(row) => openDetail(row.person)}
            empty={
              <EmptyState
                compact
                icon={UsersRoundIcon}
                title="Aucun résultat"
                description="Modifiez la recherche ou le filtre."
              />
            }
            renderCard={(row) => (
              <MobileCard onClick={() => openDetail(row.person)}>
                <p className="font-medium break-words">{personName(row.person)}</p>
                {row.idNumber ? (
                  <p className="text-xs text-muted-foreground">Pièce d&apos;identité {row.idNumber}</p>
                ) : null}
                <div className="mt-2 flex flex-wrap gap-1.5">
                  <RolePills roles={row.roles} situation={row.situation} />
                  {row.warning ? <Pill tone="late">{row.warning}</Pill> : null}
                </div>
                {row.balance > 0 || row.net !== 0 ? (
                  <div className="mt-3 flex flex-wrap justify-between gap-x-4 text-sm">
                    {row.balance > 0 ? (
                      <span className="tabular font-medium text-status-late">Doit {formatCurrency(row.balance)}</span>
                    ) : null}
                    {row.net !== 0 ? (
                      <span className="tabular font-medium">Net à recevoir {formatCurrency(row.net)}</span>
                    ) : null}
                  </div>
                ) : null}
              </MobileCard>
            )}
          />
        </>
      )}
      <PersonFormDialog open={formOpen} onOpenChange={setFormOpen} person={editing} />
      <DeletePersonDialog person={deleting} open={!!deleting} onOpenChange={(open) => !open && setDeleting(null)} />
    </>
  )
}
