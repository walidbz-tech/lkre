import type { Metadata } from "next"

import { FamiliesPage } from "@/components/families/families-page"

export const metadata: Metadata = { title: "Familles" }

export default function Page() {
  return <FamiliesPage />
}
