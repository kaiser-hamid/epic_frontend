"use client"

import { useRouter, useSearchParams } from "next/navigation"
import { useEffect } from "react"

import { PageLoader } from "@/components/page-loader"
import { useMe } from "@/modules/shared/auth/queries"
import { postLoginPath } from "@/modules/shared/auth/safe-next-path"

/**
 * The reverse of AuthGate: renders the login page only for a logged-out user and
 * sends a logged-in one to the app. proxy.ts can't do this, because Laravel gives
 * guests a session cookie too. If the session can't be checked, the page is shown.
 */
export function GuestGate({ children }: { children: React.ReactNode }) {
  const router = useRouter()
  const next = useSearchParams().get("next")
  const { data: me, isPending } = useMe()

  useEffect(() => {
    if (me) {
      router.replace(postLoginPath(me, next))
    }
  }, [me, next, router])

  if (isPending || me) {
    // Covers the auth layout's own logo while the session is checked.
    return <PageLoader className="fixed inset-0 z-50" />
  }

  return children
}
