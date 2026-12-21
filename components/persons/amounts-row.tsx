import type { ReactNode } from "react"

import type { PersonAmounts } from "@/lib/business/persons"
import { formatCurrency } from "@/lib/format"
import { cn } from "@/lib/utils"

/** Libellé à gauche ; loyers, charges et net à droite (dessous sur mobile). */
export function AmountsRow({ amounts, children }: { amounts: PersonAmounts; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">{children}</div>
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
