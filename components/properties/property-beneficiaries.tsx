"use client"

import { PlusIcon, Trash2Icon } from "lucide-react"
import { useState } from "react"
import { useFieldArray, useWatch, type Control } from "react-hook-form"
import type { z } from "zod"

import { FormField } from "@/components/common/form-field"
import { SelectField } from "@/components/common/select-field"
import { PersonFormDialog } from "@/components/persons/person-form"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { personLabel, personName } from "@/lib/business/persons"
import { describeShareTotal, isFullTotal, parseShare, shareAsPercent } from "@/lib/business/shares"
import type { PropertyInput, propertyInputSchema } from "@/lib/schemas"
import { cn } from "@/lib/utils"
import type { Person } from "@/types"

/** Bénéficiaires d'un bien : choix des personnes et part de chacune, avec total en direct. */
export function PropertyBeneficiaries({
  control,
  persons,
  submitted,
}: {
  control: Control<PropertyInput, unknown, z.output<typeof propertyInputSchema>>
  persons: Person[]
  /** Le total n'est signalé en erreur qu'après une tentative d'enregistrement. */
  submitted: boolean
}) {
  const [personDialog, setPersonDialog] = useState(false)
  const { fields, append, remove } = useFieldArray({ control, name: "shares", keyName: "key" })
  const watched = useWatch({ control, name: "shares" }) ?? []
  const shares = watched.map((item) => item.share.trim() || "0")
  const complete = isFullTotal(shares)
  const chosen = new Set(fields.map((item) => item.personId))
  const available = persons
    .filter((person) => !chosen.has(person.id))
    .sort((a, b) => personLabel(a).localeCompare(personLabel(b)))
  // Sans prise de focus : quitter un champ encore vide afficherait aussitôt une erreur.
  const add = (personId: string) => append({ personId, share: "" }, { shouldFocus: false })

  return (
    <div className="space-y-4">
      {fields.length ? (
        <>
          <ul className="space-y-3">
            {fields.map((item, index) => {
              const person = persons.find((candidate) => candidate.id === item.personId)
              const share = shares[index] ?? "0"
              return (
                <li key={item.key} className="flex items-start gap-2 rounded-lg border p-3">
                  <FormField
                    control={control}
                    name={`shares.${index}.share`}
                    label={person ? personLabel(person) : personName(undefined)}
                    description={parseShare(share) ? shareAsPercent(share) : undefined}
                    className="min-w-0 flex-1"
                    render={({ field, id, invalid }) => (
                      <Input
                        {...field}
                        id={id}
                        placeholder="1/3 ou 40 %"
                        autoComplete="off"
                        className="sm:max-w-48"
                        aria-invalid={invalid}
                      />
                    )}
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label={`Retirer ${personName(person)}`}
                    onClick={() => remove(index)}
                  >
                    <Trash2Icon />
                  </Button>
                </li>
              )
            })}
          </ul>
          <p
            role="status"
            className={cn(
              "text-sm",
              complete ? "text-status-paid" : submitted ? "text-destructive" : "text-muted-foreground"
            )}
          >
            {describeShareTotal(shares) ?? "Corrigez les parts pour voir le total."}
          </p>
        </>
      ) : (
        <p className="text-sm text-muted-foreground">Aucun bénéficiaire : les loyers ne sont pas répartis.</p>
      )}

      <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
        {available.length ? (
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            <Label htmlFor="add-beneficiary">Ajouter un bénéficiaire</Label>
            {/* Recréé après chaque ajout, pour réafficher l'invite. */}
            <SelectField
              key={fields.length}
              id="add-beneficiary"
              value=""
              onValueChange={add}
              placeholder="Choisir une personne"
              options={available.map((person) => ({ value: person.id, label: personLabel(person) }))}
            />
          </div>
        ) : null}
        <Button type="button" variant="outline" onClick={() => setPersonDialog(true)}>
          <PlusIcon /> Nouvelle personne
        </Button>
      </div>
      <PersonFormDialog open={personDialog} onOpenChange={setPersonDialog} onSaved={add} />
    </div>
  )
}
