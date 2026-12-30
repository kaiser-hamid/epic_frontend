import { Suspense } from "react"

import { Logo } from "@/components/logo"
import { PageLoader } from "@/components/page-loader"

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <div className="flex min-h-svh flex-col items-center justify-center gap-6 bg-canvas p-6 dark:bg-background">
      <Logo className="h-10" />
      <div className="w-full max-w-sm">
        {/* Auth forms read search params (`next`), which need a Suspense boundary. */}
        <Suspense fallback={<PageLoader className="fixed inset-0 z-50" />}>
          {children}
        </Suspense>
      </div>
    </div>
  )
}
