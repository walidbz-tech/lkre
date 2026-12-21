"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { useEffect, useState } from "react"
import { useForm } from "react-hook-form"
import type { z } from "zod"

import { DateInput } from "@/components/common/date-input"
import { FormField, FormSection } from "@/components/common/form-field"
import { runMutation } from "@/components/common/mutation"
import { DialogActions, ResponsiveDialog } from "@/components/common/responsive-dialog"
import { SelectField } from "@/components/common/select-field"
import { Spinner } from "@/components/common/spinner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { useBatch, useDb } from "@/hooks/use-data"
import { findIdNumberOwner, personName } from "@/lib/business/persons"
import { idNumberConflict, savePersonOps } from "@/lib/data/operations"
import { capitalize } from "@/lib/format"
import { GENDERS, personFormSchema, type PersonFormInput } from "@/lib/schemas"
import type { Person } from "@/types"

import { MergePersonsDialog } from "./merge-persons-dialog"

type Values = z.output<typeof personFormSchema>

// Un sexe vide (nouvelle fiche ou fiche convertie) est refusé par le schéma.
function toValues(person: Person | null | undefined): PersonFormInput {
  return {
    firstName: person?.firstName ?? "",
    lastName: person?.lastName ?? "",
    gender: person?.gender ?? "",
    idNumber: person?.idNumber ?? "",
    email: person?.email ?? "",
    phone: person?.phone ?? "",
    birthDate: person?.birthDate ?? "",
    emergencyContact: person?.emergencyContact ?? "",
    guarantor: { name: person?.guarantor?.name ?? "", phone: person?.guarantor?.phone ?? "" },
    notes: person?.notes ?? "",
  } as PersonFormInput
}

interface PersonFormProps {
  person?: Person | null
  onSaved?(id: string): void
  /** La fiche modifiée a été réunie à une autre, dont voici l'identifiant. */
  onMerged?(keptId: string): void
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
      description="Elle peut être locataire, bénéficiaire d'un bien, ou les deux."
      size="lg"
    >
      <PersonForm {...props} onClose={() => onOpenChange(false)} />
    </ResponsiveDialog>
  )
}

/** Monté à chaque ouverture : l'état repart des valeurs enregistrées. */
function PersonForm({ person, onSaved, onMerged, onClose }: PersonFormProps & { onClose(): void }) {
  const { data } = useDb()
  const batch = useBatch()
  const form = useForm<PersonFormInput, unknown, Values>({
    resolver: zodResolver(personFormSchema),
    defaultValues: toValues(person),
    mode: "onTouched",
  })
  const { control } = form
  const [merge, setMerge] = useState<{ kept: Person; values: Values } | null>(null)
  const [confirmOpen, setConfirmOpen] = useState(false)

  useEffect(() => {
    form.setFocus("firstName")
  }, [form])

  /** Relit la saisie : elle a pu être corrigée depuis le refus du numéro. */
  const openMerge = form.handleSubmit((values) => {
    const owner = person && findIdNumberOwner(data.persons, values.idNumber, person.id)
    setMerge(owner ? { kept: owner, values } : null)
    setConfirmOpen(!!owner)
  })

  const onSubmit = form.handleSubmit(async (values) => {
    const id = person?.id ?? crypto.randomUUID()
    const conflict = idNumberConflict(data, values.idNumber, id)
    const owner = findIdNumberOwner(data.persons, values.idNumber, id)
    setMerge(person && owner ? { kept: owner, values } : null)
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
      <FormSection title="Identité">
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
        {merge ? (
          <div className="flex flex-col gap-2 rounded-lg border bg-muted/50 p-3 text-sm sm:flex-row sm:items-center sm:justify-between">
            <span>S&apos;il s&apos;agit de la même personne, vous pouvez fusionner les deux fiches.</span>
            <Button type="button" variant="outline" size="sm" onClick={() => openMerge()}>
              Voir et fusionner
            </Button>
          </div>
        ) : null}
      </FormSection>
      <FormSection title="Coordonnées et garant" description="Facultatif, utile surtout pour un locataire.">
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField
            control={control}
            name="email"
            label="E-mail"
            optional
            render={({ field, id, invalid }) => (
              <Input {...field} id={id} type="email" autoComplete="off" aria-invalid={invalid} />
            )}
          />
          <FormField
            control={control}
            name="phone"
            label="Téléphone"
            optional
            render={({ field, id, invalid }) => (
              <Input {...field} id={id} type="tel" autoComplete="off" aria-invalid={invalid} />
            )}
          />
          <FormField
            control={control}
            name="birthDate"
            label="Date de naissance"
            optional
            render={({ field, id, invalid }) => (
              <DateInput
                id={id}
                value={field.value}
                onValueChange={field.onChange}
                onBlur={field.onBlur}
                aria-invalid={invalid}
              />
            )}
          />
          <FormField
            control={control}
            name="emergencyContact"
            label="Contact d'urgence"
            optional
            render={({ field, id }) => (
              <Input {...field} id={id} value={field.value ?? ""} placeholder="Nom et téléphone" />
            )}
          />
          <FormField
            control={control}
            name="guarantor.name"
            label="Garant"
            optional
            render={({ field, id }) => (
              <Input {...field} id={id} value={field.value ?? ""} placeholder="Nom ou organisme (Visale…)" />
            )}
          />
          <FormField
            control={control}
            name="guarantor.phone"
            label="Téléphone du garant"
            optional
            render={({ field, id, invalid }) => (
              <Input {...field} id={id} value={field.value ?? ""} type="tel" aria-invalid={invalid} />
            )}
          />
        </div>
      </FormSection>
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
      {person && merge ? (
        <MergePersonsDialog
          kept={merge.kept}
          other={person}
          otherValues={merge.values}
          open={confirmOpen}
          onOpenChange={setConfirmOpen}
          onMerged={() => {
            onClose()
            onMerged?.(merge.kept.id)
          }}
        />
      ) : null}
    </form>
  )
}
