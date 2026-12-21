import type { Metadata } from "next"
import { Suspense } from "react"

import { PageSkeleton } from "@/components/common/page-skeleton"
import { PersonDetail } from "@/components/persons/person-detail"

export const metadata: Metadata = { title: "Fiche personne" }

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <PersonDetail />
    </Suspense>
  )
}
