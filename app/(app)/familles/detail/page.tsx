import type { Metadata } from "next"
import { Suspense } from "react"

import { PageSkeleton } from "@/components/common/page-skeleton"
import { FamilyDetail } from "@/components/families/family-detail"

export const metadata: Metadata = { title: "Fiche famille" }

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <FamilyDetail />
    </Suspense>
  )
}
