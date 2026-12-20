"use client"

import Link from "next/link"
import { useWatch, type Control } from "react-hook-form"

import { FormField } from "@/components/common/form-field"
import { SelectField } from "@/components/common/select-field"
import { Input } from "@/components/ui/input"
import { memberName } from "@/lib/business/families"
import { describeShareTotal, isFullTotal, parseShare, shareAsPercent } from "@/lib/business/shares"
import type { PropertyInput, propertyInputSchema } from "@/lib/schemas"
import { cn } from "@/lib/utils"
import type { Family, Property } from "@/types"
import type { z } from "zod"

const NONE = "none"

/** Une part par membre actuel de la famille, en reprenant celles déjà enregistrées. */
export function sharesFor(family: Family | undefined, property: Property | null | undefined) {
  const saved = property?.familyId === family?.id ? property?.shares : undefined
  return (family?.members ?? []).map((member) => ({
    memberId: member.id,
    share: saved?.find((item) => item.memberId === member.id)?.share ?? "",
  }))
}

/** Famille d'un bien et part de chaque membre, avec total en direct. */
export function PropertyShares({
  control,
  families,
  submitted,
  onFamilyChange,
}: {
  control: Control<PropertyInput, unknown, z.output<typeof propertyInputSchema>>
  families: Family[]
  /** Le total n'est signalé en erreur qu'après une tentative d'enregistrement. */
  submitted: boolean
  onFamilyChange(family: Family | undefined): void
}) {
  const [familyId, watchedShares] = useWatch({ control, name: ["familyId", "shares"] })
  const family = families.find((item) => item.id === familyId)
  const shares = (watchedShares ?? []).map((item) => item.share.trim() || "0")
  const total = describeShareTotal(shares)
  const complete = isFullTotal(shares)

  if (families.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        Aucune famille enregistrée.{" "}
        <Link href="/familles" className="font-medium text-primary hover:underline">
          Créer une famille
        </Link>{" "}
        pour répartir les loyers de ce bien entre ses membres.
      </p>
    )
  }

  return (
    <div className="space-y-4">
      <FormField
        control={control}
        name="familyId"
        label="Famille"
        optional
        className="sm:max-w-xs"
        render={({ field, id }) => (
          <SelectField
            id={id}
            value={field.value || NONE}
            onValueChange={(value) => {
              const next = families.find((item) => item.id === value)
              field.onChange(next?.id ?? "")
              onFamilyChange(next)
            }}
            options={[
              { value: NONE, label: "Aucune famille" },
              ...families.map((item) => ({ value: item.id, label: item.name })),
            ]}
          />
        )}
      />
      {family ? (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            {(watchedShares ?? []).map((item, index) => (
              <FormField
                key={item.memberId}
                control={control}
                name={`shares.${index}.share`}
                label={memberName(family.members.find((member) => member.id === item.memberId))}
                description={parseShare(shares[index]) ? shareAsPercent(shares[index]) : " "}
                render={({ field, id, invalid }) => (
                  <Input {...field} id={id} placeholder="0" autoComplete="off" aria-invalid={invalid} />
                )}
              />
            ))}
          </div>
          <p
            role="status"
            className={cn(
              "text-sm",
              complete ? "text-status-paid" : submitted ? "text-destructive" : "text-muted-foreground"
            )}
          >
            {total ?? "Corrigez les parts pour voir le total."} Pourcentage (40 %) ou fraction (1/3).
          </p>
        </>
      ) : null}
    </div>
  )
}
