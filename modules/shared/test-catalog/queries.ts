"use client"

import { useQuery } from "@tanstack/react-query"

import { lookupTestItems } from "@/modules/shared/test-catalog/api"
import type {
  TestItemKind,
  TestType,
} from "@/modules/shared/test-catalog/enums"

/** Backend limits: longer terms and more `exclude_ids` fail validation. */
const MAX_SEARCH_LENGTH = 100
const MAX_EXCLUDE_IDS = 200

export const testItemKeys = {
  all: ["shared", "test-items"] as const,
  lookups: () => [...testItemKeys.all, "lookup"] as const,
  lookup: (
    search: string,
    excludeIds: readonly number[],
    testType: TestType | undefined,
    kind: TestItemKind | undefined
  ) =>
    [
      ...testItemKeys.lookups(),
      { search, exclude_ids: excludeIds, test_type: testType, kind },
    ] as const,
}

/**
 * Reference data: cached for a minute per term and exclusion set. `search` is the term
 * submitted with Enter; "" (nothing submitted) runs no request. `excludeIds` are the tests already picked on the form;
 * they are left out by the server and, in case the list was fetched before a pick,
 * filtered out here too. `testType` narrows the list to one test type, `kind` to one item kind.
 */
export function useTestItemLookup(
  search: string,
  excludeIds: readonly number[],
  testType?: TestType,
  kind?: TestItemKind
) {
  const term = search.trim().slice(0, MAX_SEARCH_LENGTH)
  // Sorted and unique, so the same set always shares a cache entry. Ids past the
  // backend limit are only filtered here.
  const excluded = [...new Set(excludeIds)].sort((a, b) => a - b)
  const sent = excluded.slice(0, MAX_EXCLUDE_IDS)
  return useQuery({
    queryKey: testItemKeys.lookup(term, sent, testType, kind),
    queryFn: () => lookupTestItems(term, sent, testType, kind),
    enabled: term !== "",
    staleTime: 60_000,
    select: (items) => items.filter((item) => !excluded.includes(item.id)),
  })
}
