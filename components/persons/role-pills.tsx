import { Pill } from "@/components/common/status-badge"
import type { personRoles } from "@/lib/business/persons"

export type Situation = "en place" | "à venir" | "ancien"

const SITUATION_TONE = { "en place": "paid", "à venir": "brand", ancien: "neutral" } as const

/** Rôles d'une personne, avec sa situation si elle est locataire. */
export function RolePills({
  roles,
  situation,
}: {
  roles: ReturnType<typeof personRoles>
  situation: Situation | null
}) {
  if (!roles.tenant && !roles.beneficiary) return <span className="text-sm text-muted-foreground">Aucun rôle</span>
  return (
    <span className="flex flex-wrap gap-1.5">
      {roles.tenant && situation ? <Pill tone={SITUATION_TONE[situation]}>{`Locataire · ${situation}`}</Pill> : null}
      {roles.beneficiary ? <Pill tone="neutral">Bénéficiaire</Pill> : null}
    </span>
  )
}

/** Situation d'un locataire d'après ses contrats (`LOC-01`) ; `null` sans contrat. */
export function tenantSituation(leases: { computedStatus: string }[]): Situation | null {
  if (leases.some((lease) => lease.computedStatus === "actif")) return "en place"
  if (leases.some((lease) => lease.computedStatus === "à venir")) return "à venir"
  return leases.length ? "ancien" : null
}
