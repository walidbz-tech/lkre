"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { PlusIcon, Trash2Icon } from "lucide-react"
import { useEffect, useState } from "react"
import { useFieldArray, useForm } from "react-hook-form"
import type { z } from "zod"

import { FormField, FormSection } from "@/components/common/form-field"
import { runMutation } from "@/components/common/mutation"
import { DialogActions, ResponsiveDialog } from "@/components/common/responsive-dialog"
import { SelectField } from "@/components/common/select-field"
import { Spinner } from "@/components/common/spinner"
import { Button } from "@/components/ui/button"
import { FieldError } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { useBatch, useDb } from "@/hooks/use-data"
import { isMemberInUse } from "@/lib/business/families"
import { MEMBER_IN_USE_MESSAGE, saveFamilyOps } from "@/lib/data/operations"
import { capitalize } from "@/lib/format"
import { familyInputSchema, GENDERS, type FamilyInput } from "@/lib/schemas"
import type { Family } from "@/types"

type Values = z.output<typeof familyInputSchema>

function emptyMember() {
  // Le sexe est choisi explicitement : une valeur vide est refusée par le schéma.
  return {
    id: crypto.randomUUID(),
    firstName: "",
    lastName: "",
    gender: "",
  } as unknown as FamilyInput["members"][number]
}

function toValues(family: Family | null | undefined): FamilyInput {
  return family
    ? { name: family.name, members: family.members.map((member) => ({ ...member })), notes: family.notes }
    : { name: "", members: [emptyMember()], notes: "" }
}

export function FamilyFormDialog({
  open,
  onOpenChange,
  family,
}: {
  open: boolean
  onOpenChange(open: boolean): void
  family?: Family | null
}) {
  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={onOpenChange}
      title={family ? "Modifier la famille" : "Nouvelle famille"}
      description="La part de chaque membre se définit ensuite sur chaque bien."
      size="lg"
    >
      <FamilyForm family={family} onClose={() => onOpenChange(false)} />
    </ResponsiveDialog>
  )
}

/** Monté à chaque ouverture : l'état repart des valeurs enregistrées. */
function FamilyForm({ family, onClose }: { family?: Family | null; onClose(): void }) {
  const { data } = useDb()
  const batch = useBatch()
  const [blockedMember, setBlockedMember] = useState<string | null>(null)
  const form = useForm<FamilyInput, unknown, Values>({
    resolver: zodResolver(familyInputSchema),
    defaultValues: toValues(family),
    mode: "onTouched",
  })
  const { control } = form
  const members = useFieldArray({ control, name: "members", keyName: "key" })

  useEffect(() => {
    form.setFocus("name")
  }, [form])

  const onSubmit = form.handleSubmit(async (values) => {
    const ok = await runMutation(
      async () => batch.mutateAsync(saveFamilyOps(data, values, family?.id ?? crypto.randomUUID())),
      family ? "Famille modifiée" : "Famille ajoutée",
      values.name
    )
    if (ok) onClose()
  })

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-8">
      <FormField
        control={control}
        name="name"
        label="Nom de la famille"
        render={({ field, id, invalid }) => <Input {...field} id={id} aria-invalid={invalid} />}
      />

      <FormSection title="Membres">
        <ul className="space-y-3">
          {members.fields.map((member, index) => (
            <li key={member.key} className="rounded-lg border p-3">
              <div className="grid gap-3 sm:grid-cols-[1fr_1fr_8rem_auto] sm:items-start">
                <FormField
                  control={control}
                  name={`members.${index}.firstName`}
                  label="Prénom"
                  render={({ field, id, invalid }) => <Input {...field} id={id} aria-invalid={invalid} />}
                />
                <FormField
                  control={control}
                  name={`members.${index}.lastName`}
                  label="Nom"
                  render={({ field, id, invalid }) => <Input {...field} id={id} aria-invalid={invalid} />}
                />
                <FormField
                  control={control}
                  name={`members.${index}.gender`}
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
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="justify-self-end sm:mt-6"
                  aria-label={`Retirer le membre ${index + 1}`}
                  disabled={members.fields.length === 1}
                  onClick={() => {
                    if (family && isMemberInUse(data, family.id, member.id)) return setBlockedMember(member.id)
                    setBlockedMember(null)
                    members.remove(index)
                  }}
                >
                  <Trash2Icon />
                </Button>
              </div>
              {blockedMember === member.id ? <FieldError className="mt-2">{MEMBER_IN_USE_MESSAGE}</FieldError> : null}
            </li>
          ))}
        </ul>
        <Button type="button" variant="outline" size="sm" onClick={() => members.append(emptyMember())}>
          <PlusIcon /> Ajouter un membre
        </Button>
      </FormSection>

      <FormField
        control={control}
        name="notes"
        label="Notes"
        optional
        render={({ field, id }) => <Textarea {...field} id={id} rows={2} />}
      />

      <DialogActions>
        <Button type="button" variant="outline" onClick={onClose}>
          Annuler
        </Button>
        <Button type="submit" disabled={form.formState.isSubmitting}>
          {form.formState.isSubmitting ? <Spinner /> : null}
          {family ? "Enregistrer" : "Ajouter la famille"}
        </Button>
      </DialogActions>
    </form>
  )
}
