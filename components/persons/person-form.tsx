"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { useEffect } from "react"
import { useForm } from "react-hook-form"
import type { z } from "zod"

import { FormField } from "@/components/common/form-field"
import { runMutation } from "@/components/common/mutation"
import { DialogActions, ResponsiveDialog } from "@/components/common/responsive-dialog"
import { SelectField } from "@/components/common/select-field"
import { Spinner } from "@/components/common/spinner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { useBatch, useDb } from "@/hooks/use-data"
import { personName } from "@/lib/business/persons"
import { idNumberConflict, savePersonOps } from "@/lib/data/operations"
import { capitalize } from "@/lib/format"
import { GENDERS, personFormSchema, type PersonFormInput } from "@/lib/schemas"
import type { Person } from "@/types"

type Values = z.output<typeof personFormSchema>

// Le sexe est choisi explicitement : une valeur vide est refusée par le schéma.
const EMPTY = { firstName: "", lastName: "", gender: "", idNumber: "", notes: "" } as unknown as PersonFormInput

function toValues(person: Person | null | undefined): PersonFormInput {
  if (!person) return EMPTY
  const { firstName, lastName, gender, idNumber, notes } = person
  return { firstName, lastName, gender, idNumber, notes }
}

interface PersonFormProps {
  person?: Person | null
  onSaved?(id: string): void
}

export function PersonFormDialog({
  open,
  onOpenChange,
  ...props
}: PersonFormProps & { open: boolean; onOpenChange(open: boolean): void }) {
  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={onOpenChange}
      title={props.person ? "Modifier la personne" : "Nouvelle personne"}
      description="Sa part se définit ensuite sur chaque bien dont elle bénéficie."
      size="lg"
    >
      <PersonForm {...props} onClose={() => onOpenChange(false)} />
    </ResponsiveDialog>
  )
}

/** Monté à chaque ouverture : l'état repart des valeurs enregistrées. */
function PersonForm({ person, onSaved, onClose }: PersonFormProps & { onClose(): void }) {
  const { data } = useDb()
  const batch = useBatch()
  const form = useForm<PersonFormInput, unknown, Values>({
    resolver: zodResolver(personFormSchema),
    defaultValues: toValues(person),
    mode: "onTouched",
  })
  const { control } = form

  useEffect(() => {
    form.setFocus("firstName")
  }, [form])

  const onSubmit = form.handleSubmit(async (values) => {
    const id = person?.id ?? crypto.randomUUID()
    const conflict = idNumberConflict(data, values.idNumber, id)
    if (conflict) {
      form.setError("idNumber", { message: conflict }, { shouldFocus: true })
      return
    }
    const ok = await runMutation(
      async () => batch.mutateAsync(savePersonOps(data, values, id)),
      person ? "Personne modifiée" : "Personne ajoutée",
      personName(values)
    )
    if (ok) {
      onClose()
      onSaved?.(id)
    }
  })

  return (
    <form
      onSubmit={(event) => {
        // Ouvert depuis le formulaire d'un bien, il ne doit pas l'envoyer aussi.
        event.stopPropagation()
        return onSubmit(event)
      }}
      noValidate
      className="space-y-6"
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField
          control={control}
          name="firstName"
          label="Prénom"
          render={({ field, id, invalid }) => <Input {...field} id={id} autoComplete="off" aria-invalid={invalid} />}
        />
        <FormField
          control={control}
          name="lastName"
          label="Nom"
          render={({ field, id, invalid }) => <Input {...field} id={id} autoComplete="off" aria-invalid={invalid} />}
        />
        <FormField
          control={control}
          name="gender"
          label="Sexe"
          render={({ field, id, invalid }) => (
            <SelectField
              id={id}
              value={field.value}
              onValueChange={field.onChange}
              invalid={invalid}
              options={GENDERS.map((value) => ({ value, label: capitalize(value) }))}
            />
          )}
        />
        <FormField
          control={control}
          name="idNumber"
          label="Numéro de pièce d'identité"
          description="Identifie la personne, même si une autre porte le même nom."
          render={({ field, id, invalid }) => <Input {...field} id={id} autoComplete="off" aria-invalid={invalid} />}
        />
      </div>
      <FormField
        control={control}
        name="notes"
        label="Notes"
        optional
        render={({ field, id }) => <Textarea {...field} id={id} rows={3} />}
      />

      <DialogActions>
        <Button type="button" variant="outline" onClick={onClose}>
          Annuler
        </Button>
        <Button type="submit" disabled={form.formState.isSubmitting}>
          {form.formState.isSubmitting ? <Spinner /> : null}
          {person ? "Enregistrer" : "Ajouter la personne"}
        </Button>
      </DialogActions>
    </form>
  )
}
