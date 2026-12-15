/** Health package error codes (backend `errorCode()` values). */
export const HealthPackageErrorCode = {
  CollectionItemsMismatch: "COLLECTION_ITEMS_MISMATCH",
  CollectionItemMissing: "COLLECTION_ITEM_MISSING",
} as const

export const healthPackageErrorMessages: Partial<Record<string, string>> = {
  [HealthPackageErrorCode.CollectionItemsMismatch]:
    "The needles and tubes don't match the exams. Press Add Vacuette, then save again.",
  [HealthPackageErrorCode.CollectionItemMissing]:
    "The catalog has no active needle or tube for these exams. Ask the catalog admin to set one up.",
}
