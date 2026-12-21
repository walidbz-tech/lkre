"use client"

import { useDb } from "@/hooks/use-data"
import { personName } from "@/lib/business/persons"
import { formatCurrency } from "@/lib/format"
import type { Distribution } from "@/types"

/** Montant de chaque personne pour un paiement ou une facture ; rien si non réparti. */
export function DistributionSummary({ distribution }: { distribution: Distribution | null | undefined }) {
  const { data } = useDb()
  if (!distribution) return null
  return (
    <ul
      aria-label="Répartition entre les bénéficiaires"
      className="flex flex-wrap gap-x-3 gap-y-0.5 text-xs whitespace-normal text-muted-foreground"
    >
      {distribution.parts.map((part) => (
        <li key={part.personId}>
          {personName(data.persons.find((person) => person.id === part.personId))}{" "}
          <span className="tabular font-medium">{formatCurrency(part.amount)}</span>
        </li>
      ))}
    </ul>
  )
}
