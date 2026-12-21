"use client"

import { useRouter, useSearchParams } from "next/navigation"
import { useEffect } from "react"

import { PageSkeleton } from "@/components/common/page-skeleton"

/** Ancienne adresse : redirection côté navigateur, compatible avec l'export statique. */
export function RedirectPage({ to }: { to: string }) {
  const router = useRouter()
  const id = useSearchParams().get("id")
  useEffect(() => {
    router.replace(id ? `${to}?id=${encodeURIComponent(id)}` : to)
  }, [router, to, id])
  return <PageSkeleton />
}
