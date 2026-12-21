import { Suspense } from "react"

import { PageSkeleton } from "@/components/common/page-skeleton"
import { RedirectPage } from "@/components/common/redirect-page"

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <RedirectPage to="/personnes?role=locataire" />
    </Suspense>
  )
}
