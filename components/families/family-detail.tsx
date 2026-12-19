"use client"

import { ChevronLeftIcon, ChevronRightIcon, PencilIcon, Trash2Icon } from "lucide-react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { useMemo, useState } from "react"

import { BackLink, NotFoundState, SectionCard, Stat } from "@/components/common/detail"
import { ErrorState } from "@/components/common/error-state"
import { PageHeader } from "@/components/common/page-header"
import { PageSkeleton } from "@/components/common/page-skeleton"
import { Pill } from "@/components/common/status-badge"
import { Button } from "@/components/ui/button"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { useLookups } from "@/hooks/use-lookups"
import { getPeriodRange, PERIOD_LABELS, periodLabel, type PeriodKind } from "@/lib/business/dashboard"
import { familyTotals, memberName, type FamilyAmounts } from "@/lib/business/families"
import { formatShare } from "@/lib/business/shares"
import { capitalize, formatCurrency } from "@/lib/format"
import { cn } from "@/lib/utils"

import { DeleteFamilyDialog } from "./delete-family-dialog"
import { FamilyFormDialog } from "./family-form"

const KINDS: PeriodKind[] = ["all", "year", "quarter", "month"]

export function FamilyDetail() {
  const id = useSearchParams().get("id")
  const router = useRouter()
  const { data, isLoading, error, refetch, properties, today } = useLookups()
  const [kind, setKind] = useState<PeriodKind>("all")
  const [offset, setOffset] = useState(0)
  const [editOpen, setEditOpen] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const family = data.families.find((item) => item.id === id)

  const totals = useMemo(
    () => familyTotals(data, id ?? "", kind === "all" ? null : getPeriodRange(kind, offset, today)),
    [data, id, kind, offset, today]
  )

  if (isLoading) return <PageSkeleton />
  if (error) return <ErrorState error={error} onRetry={() => refetch()} />
  if (!family) return <NotFoundState what="Famille" href="/familles" label="Retour aux familles" />

  const members = new Map(family.members.map((member) => [member.id, member]))

  return (
    <>
      <BackLink href="/familles">Familles</BackLink>
      <PageHeader
        title={family.name}
        description={family.notes || `${family.members.length} membre${family.members.length > 1 ? "s" : ""}`}
        actions={
          <>
            <Button variant="outline" onClick={() => setEditOpen(true)}>
              <PencilIcon /> Modifier
            </Button>
            <Button variant="outline" onClick={() => setDeleteOpen(true)} aria-label="Supprimer la famille">
              <Trash2Icon />
            </Button>
          </>
        }
      />

      <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
        <ToggleGroup
          type="single"
          variant="outline"
          value={kind}
          onValueChange={(value) => {
            if (!value) return
            setKind(value as PeriodKind)
            setOffset(0)
          }}
          aria-label="Période"
          className="grid w-full grid-cols-2 sm:flex sm:w-auto"
        >
          {KINDS.map((value) => (
            <ToggleGroupItem key={value} value={value} className="flex-1 px-2.5 text-xs sm:flex-none sm:text-sm">
              {PERIOD_LABELS[value]}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        {kind !== "all" ? (
          <div className="flex w-fit items-center rounded-lg border bg-card">
            <Button
              variant="ghost"
              size="icon"
              aria-label="Période précédente"
              onClick={() => setOffset((value) => value - 1)}
            >
              <ChevronLeftIcon />
            </Button>
            <span className="tabular min-w-28 text-center text-sm font-medium" aria-live="polite">
              {periodLabel(kind, offset, today)}
            </span>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Période suivante"
              onClick={() => setOffset((value) => value + 1)}
            >
              <ChevronRightIcon />
            </Button>
          </div>
        ) : null}
      </div>

      <div className="mb-6 grid gap-3 sm:grid-cols-3">
        <Stat label="Loyers répartis" value={formatCurrency(totals.rent)} />
        <Stat label="Charges réparties" value={formatCurrency(totals.charges)} hint="Non payées par le locataire" />
        <Stat label="Net à partager" value={formatCurrency(totals.net)} hint="Loyers − charges" />
      </div>

      <SectionCard title="Part cumulée par membre">
        <ul className="-my-2 divide-y">
          {totals.members.map((item) => {
            const member = members.get(item.memberId)
            return (
              <li key={item.memberId} className="py-3">
                <AmountsRow amounts={item}>
                  <span className="font-medium">{memberName(member)}</span>
                  {member ? <Pill tone="neutral">{capitalize(member.gender)}</Pill> : null}
                </AmountsRow>
              </li>
            )
          })}
        </ul>
      </SectionCard>

      <h2 className="mt-8 mb-3 font-heading text-lg font-semibold">Détail par bien</h2>
      {totals.properties.length ? (
        <div className="grid gap-4 xl:grid-cols-2">
          {totals.properties.map(({ propertyId, members: rows }) => {
            const property = properties.get(propertyId)
            const linked = property?.familyId === family.id
            return (
              <SectionCard
                key={propertyId}
                title={
                  <Link href={`/biens/detail?id=${propertyId}`} className="hover:underline">
                    {property?.name ?? "Bien supprimé"}
                  </Link>
                }
                action={linked ? null : <Pill tone="neutral">N&apos;est plus relié</Pill>}
              >
                <ul className="-my-2 divide-y">
                  {rows.map((row) => {
                    const share = property?.shares?.find((item) => item.memberId === row.memberId)?.share ?? "0"
                    return (
                      <li key={row.memberId} className="py-3">
                        <AmountsRow amounts={row}>
                          <span className="text-sm font-medium">{memberName(members.get(row.memberId))}</span>
                          {linked ? <span className="text-xs text-muted-foreground">{formatShare(share)}</span> : null}
                        </AmountsRow>
                      </li>
                    )
                  })}
                </ul>
              </SectionCard>
            )
          })}
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">
          Aucun bien relié. Choisissez cette famille dans le formulaire d&apos;un{" "}
          <Link href="/biens" className="font-medium text-primary hover:underline">
            bien
          </Link>
          .
        </p>
      )}

      <FamilyFormDialog open={editOpen} onOpenChange={setEditOpen} family={family} />
      <DeleteFamilyDialog
        family={family}
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        onDeleted={() => router.replace("/familles")}
      />
    </>
  )
}

/** Nom à gauche ; loyers, charges et net à droite (dessous sur mobile). */
function AmountsRow({ amounts, children }: { amounts: FamilyAmounts; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex flex-wrap items-center gap-2">{children}</div>
      <dl className="grid grid-cols-3 gap-3 text-sm sm:w-80 sm:shrink-0 sm:text-right">
        <div>
          <dt className="text-xs text-muted-foreground">Loyers</dt>
          <dd className="tabular">{formatCurrency(amounts.rent)}</dd>
        </div>
        <div>
          <dt className="text-xs text-muted-foreground">Charges</dt>
          <dd className="tabular">{formatCurrency(amounts.charges > 0 ? -amounts.charges : 0)}</dd>
        </div>
        <div>
          <dt className="text-xs text-muted-foreground">Net</dt>
          <dd className={cn("tabular font-semibold", amounts.net < 0 && "text-status-late")}>
            {formatCurrency(amounts.net)}
          </dd>
        </div>
      </dl>
    </div>
  )
}
