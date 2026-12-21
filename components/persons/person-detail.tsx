"use client"

import { FileSignatureIcon, MailIcon, PencilIcon, PhoneIcon, Trash2Icon } from "lucide-react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { useState } from "react"

import { BackLink, InfoList, NotFoundState, SectionCard } from "@/components/common/detail"
import { ErrorState } from "@/components/common/error-state"
import { PageHeader } from "@/components/common/page-header"
import { PageSkeleton } from "@/components/common/page-skeleton"
import { Pill } from "@/components/common/status-badge"
import { Button } from "@/components/ui/button"
import { useLookups } from "@/hooks/use-lookups"
import { personName, personRoles, personTotals, personWarning } from "@/lib/business/persons"
import { capitalize, formatDate } from "@/lib/format"

import { BeneficiarySection } from "./beneficiary-section"
import { DeletePersonDialog } from "./delete-person-dialog"
import { PersonFormDialog } from "./person-form"
import { RolePills, tenantSituation } from "./role-pills"
import { TenantSection } from "./tenant-section"

export function PersonDetail() {
  const id = useSearchParams().get("id")
  const router = useRouter()
  const { data, isLoading, error, refetch, leases } = useLookups()
  const [editOpen, setEditOpen] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const person = data.persons.find((item) => item.id === id)

  if (isLoading) return <PageSkeleton />
  if (error) return <ErrorState error={error} onRetry={() => refetch()} />
  if (!person) return <NotFoundState what="Personne" href="/personnes" label="Retour aux personnes" />

  const roles = personRoles(data, person.id)
  const own = [...leases.values()].filter((lease) => lease.tenantIds.includes(person.id))
  const warning = personWarning(data.persons, person)
  // Une personne retirée d'un bien garde ce qui lui est déjà revenu.
  const hasShares = roles.beneficiary || personTotals(data, person.id, null).properties.length > 0

  return (
    <>
      <BackLink href="/personnes">Personnes</BackLink>
      <PageHeader
        title={personName(person)}
        description={person.idNumber ? `Pièce d'identité ${person.idNumber}` : undefined}
        actions={
          <>
            <Button variant="outline" onClick={() => setEditOpen(true)}>
              <PencilIcon /> Modifier
            </Button>
            <Button variant="outline" onClick={() => setDeleteOpen(true)} aria-label="Supprimer la personne">
              <Trash2Icon />
            </Button>
            <Button asChild>
              <Link href={`/contrats/nouveau?locataire=${person.id}`}>
                <FileSignatureIcon /> Nouveau contrat
              </Link>
            </Button>
          </>
        }
      />
      <div className="mb-4 flex flex-wrap items-center gap-1.5">
        <RolePills roles={roles} situation={tenantSituation(own)} />
        {warning ? <Pill tone="late">{warning}</Pill> : null}
      </div>

      <SectionCard title="Identité et coordonnées">
        {person.phone || person.email ? (
          <div className="mb-4 flex flex-wrap gap-2">
            {person.phone ? (
              <Button asChild variant="outline" size="sm">
                <a href={`tel:${person.phone.replace(/\s/g, "")}`}>
                  <PhoneIcon /> {person.phone}
                </a>
              </Button>
            ) : null}
            {person.email ? (
              <Button asChild variant="outline" size="sm">
                <a href={`mailto:${person.email}`}>
                  <MailIcon /> {person.email}
                </a>
              </Button>
            ) : null}
          </div>
        ) : null}
        <InfoList
          columns={3}
          items={[
            { label: "Sexe", value: person.gender ? capitalize(person.gender) : "—" },
            { label: "Date de naissance", value: formatDate(person.birthDate) },
            {
              label: "Garant",
              value: [person.guarantor?.name, person.guarantor?.phone].filter(Boolean).join(" · ") || "—",
            },
            { label: "Contact d'urgence", value: person.emergencyContact || "—" },
            { label: "Notes", value: <span className="whitespace-pre-line">{person.notes || "—"}</span> },
          ]}
        />
      </SectionCard>

      {roles.tenant ? <TenantSection person={person} /> : null}
      {hasShares ? <BeneficiarySection key={person.id} person={person} /> : null}
      {!roles.tenant && !hasShares ? (
        <p className="mt-6 text-sm text-muted-foreground">
          Cette personne n&apos;a pas encore de rôle. Créez-lui un contrat, ou ajoutez-la aux bénéficiaires d&apos;un{" "}
          <Link href="/biens" className="font-medium text-primary hover:underline">
            bien
          </Link>
          .
        </p>
      ) : null}

      <PersonFormDialog
        open={editOpen}
        onOpenChange={setEditOpen}
        person={person}
        onMerged={(keptId) => router.replace(`/personnes/detail?id=${keptId}`)}
      />
      <DeletePersonDialog
        person={person}
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        onDeleted={() => router.replace("/personnes")}
      />
    </>
  )
}
