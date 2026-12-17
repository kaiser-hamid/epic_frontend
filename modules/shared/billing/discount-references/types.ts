import type { CorporateScope } from "@/modules/shared/billing/enums"

/**
 * An entry of a Marketing > Discount Beneficiaries list (backend `DiscountReferenceRecordResource`). `kind` is set
 * on the lists with kinds (directors & shareholders, special doctors & wards) and null on the
 * others. `is_used`: a bill names it, so it can only be deactivated, not deleted.
 */
export type DiscountReferenceRecord = {
  id: number
  code: string
  name: string
  kind: { value: string; label: string } | null
  /** What a corporate is engaged for (`CorporateScope`); null on the other lists. */
  scope: { value: CorporateScope; label: string } | null
  address: string | null
  phone: string | null
  is_active: boolean
  is_used: boolean
  created_at: string | null
  updated_at: string | null
}

/** Filters the backend allows on `GET /api/marketing/{list}`. */
export type DiscountReferenceFilters = {
  /** Code, name or phone (partial). */
  search?: string | null
  is_active?: boolean | null
  /** Only on the lists with kinds. */
  kind?: string | null
}

/** Sorts the backend allows (default `name`). */
export const discountReferenceSortableColumns = ["code", "name"] as const
