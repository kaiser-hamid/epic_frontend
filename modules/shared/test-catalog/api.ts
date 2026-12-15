import { apiClient } from "@/lib/api-client"
import type { ResourceResponse } from "@/lib/api-types"
import type {
  TestItemKind,
  TestType,
} from "@/modules/shared/test-catalog/enums"
import type { TestItem } from "@/modules/shared/test-catalog/types"

/**
 * Active test items whose code or name contains `search`; exact code first, at most 20.
 * `excludeIds` (the tests already on the form) are never returned; `testType` narrows to one
 * test type (New Bill Entry sends none: a bill may mix them); `kind` to one item kind (a health
 * package takes exams only).
 */
export async function lookupTestItems(
  search: string,
  excludeIds: readonly number[],
  testType?: TestType,
  kind?: TestItemKind
): Promise<TestItem[]> {
  const response = await apiClient.get<ResourceResponse<TestItem[]>>(
    "/api/test-items/lookup",
    {
      params: {
        search,
        "exclude_ids[]": excludeIds,
        test_type: testType,
        kind,
      },
    }
  )
  return response.data.data
}
