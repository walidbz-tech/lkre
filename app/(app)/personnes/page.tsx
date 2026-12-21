import type { Metadata } from "next"
import { Suspense } from "react"

import { PageSkeleton } from "@/components/common/page-skeleton"
import { PersonsPage } from "@/components/persons/persons-page"

export const metadata: Metadata = { title: "Personnes" }

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <PersonsPage />
    </Suspense>
  )
}
