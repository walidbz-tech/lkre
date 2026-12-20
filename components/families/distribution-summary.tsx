"use client"

import { useDb } from "@/hooks/use-data"
import { memberName } from "@/lib/business/families"
import { formatCurrency } from "@/lib/format"
import type { Distribution } from "@/types"

/** Montant de chaque membre pour un paiement ou une facture ; rien si non réparti. */
export function DistributionSummary({ distribution }: { distribution: Distribution | null | undefined }) {
  const { data } = useDb()
  if (!distribution) return null
  const family = data.families.find((item) => item.id === distribution.familyId)
  return (
    <ul
      aria-label="Répartition entre les membres"
      className="flex flex-wrap gap-x-3 gap-y-0.5 text-xs whitespace-normal text-muted-foreground"
    >
      {distribution.parts.map((part) => (
        <li key={part.memberId}>
          {memberName(family?.members.find((member) => member.id === part.memberId))}{" "}
          <span className="tabular font-medium">{formatCurrency(part.amount)}</span>
        </li>
      ))}
    </ul>
  )
}
