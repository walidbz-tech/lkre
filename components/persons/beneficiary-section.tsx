"use client"

import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react"
import Link from "next/link"
import { useMemo, useState } from "react"

import { SectionCard, Stat } from "@/components/common/detail"
import { Button } from "@/components/ui/button"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { useLookups } from "@/hooks/use-lookups"
import { getPeriodRange, PERIOD_LABELS, periodLabel, type PeriodKind } from "@/lib/business/dashboard"
import { personTotals } from "@/lib/business/persons"
import { formatShare } from "@/lib/business/shares"
import { formatCurrency } from "@/lib/format"
import type { Person } from "@/types"

import { AmountsRow } from "./amounts-row"

const KINDS: PeriodKind[] = ["all", "year", "quarter", "month"]

/** Ce qui revient à une personne comme bénéficiaire, par bien et par période. */
export function BeneficiarySection({ person }: { person: Person }) {
  const { data, properties, today } = useLookups()
  const [kind, setKind] = useState<PeriodKind>("all")
  const [offset, setOffset] = useState(0)
  const totals = useMemo(
    () => personTotals(data, person.id, kind === "all" ? null : getPeriodRange(kind, offset, today)),
    [data, person.id, kind, offset, today]
  )

  return (
    <section aria-labelledby="beneficiary-title" className="mt-8">
      <h2 id="beneficiary-title" className="mb-3 font-heading text-lg font-semibold">
        En tant que bénéficiaire
      </h2>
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
        <Stat label="Part des loyers" value={formatCurrency(totals.rent)} />
        <Stat label="Part des charges" value={formatCurrency(totals.charges)} hint="Non payées par le locataire" />
        <Stat label="Net" value={formatCurrency(totals.net)} hint="Loyers − charges" />
      </div>

      <SectionCard title="Détail par bien">
        {totals.properties.length ? (
          <ul className="-my-2 divide-y">
            {totals.properties.map((row) => {
              const property = properties.get(row.propertyId)
              const share = property?.shares?.find((item) => item.personId === person.id)?.share
              return (
                <li key={row.propertyId} className="py-3">
                  <AmountsRow amounts={row}>
                    <Link href={`/biens/detail?id=${row.propertyId}`} className="font-medium hover:underline">
                      {property?.name ?? "Bien supprimé"}
                    </Link>
                    <p className="text-sm text-muted-foreground">
                      {share ? `Part actuelle : ${formatShare(share)}` : "N'est plus bénéficiaire"}
                    </p>
                  </AmountsRow>
                </li>
              )
            })}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">
            Aucun bien. Ajoutez cette personne aux bénéficiaires d&apos;un{" "}
            <Link href="/biens" className="font-medium text-primary hover:underline">
              bien
            </Link>
            .
          </p>
        )}
      </SectionCard>
    </section>
  )
}
