"use client"

import { keepPreviousData, useMutation, useQuery } from "@tanstack/react-query"
import { createContext, useContext } from "react"

import {
  getHealthPackageCollectionItems,
  quoteHealthPackage,
  type HealthPackageQuoteInput,
} from "@/modules/shared/billing/health-packages/api"
import { healthPackageKeys } from "@/modules/shared/billing/health-packages/queries"
import type { HealthPackageQuote } from "@/modules/shared/billing/health-packages/types"
import type { CollectionItem } from "@/modules/shared/billing/invoices/api"

/**
 * Where a package-shaped form (a health package, a corporate checkup exam group) gets its live
 * totals and its Add Vacuette items. `key` prefixes the quote's query key, so each kind caches its
 * own. The package form's items and price panel read it, so the same components serve both.
 */
export type PackageEndpoints = {
  key: readonly unknown[]
  quote: (input: HealthPackageQuoteInput) => Promise<HealthPackageQuote>
  collectionItems: (examIds: readonly number[]) => Promise<CollectionItem[]>
}

export const healthPackageEndpoints: PackageEndpoints = {
  key: healthPackageKeys.all,
  quote: quoteHealthPackage,
  collectionItems: getHealthPackageCollectionItems,
}

const PackageEndpointsContext = createContext<PackageEndpoints>(
  healthPackageEndpoints
)

/** Points the package form inside it at other endpoints (the health package ones otherwise). */
export function PackageEndpointsProvider({
  endpoints,
  children,
}: {
  endpoints: PackageEndpoints
  children: React.ReactNode
}) {
  return (
    <PackageEndpointsContext value={endpoints}>
      {children}
    </PackageEndpointsContext>
  )
}

/** The form's live totals; `input` null (no item yet) runs no request. */
export function usePackageQuote(input: HealthPackageQuoteInput | null) {
  const endpoints = useContext(PackageEndpointsContext)
  return useQuery({
    queryKey: [
      ...endpoints.key,
      "quote",
      input ?? { items: [], package_price: null },
    ],
    queryFn: () => endpoints.quote(input as HealthPackageQuoteInput),
    enabled: input !== null,
    placeholderData: keepPreviousData,
  })
}

/** Add Vacuette on the package form. */
export function usePackageCollectionItems() {
  const endpoints = useContext(PackageEndpointsContext)
  return useMutation({ mutationFn: endpoints.collectionItems })
}
