import type {
  DiscountGroup,
  TestItemKind,
  TestType,
} from "@/modules/shared/test-catalog/enums"

/**
 * `TestItemResource` (lookup row). `rate` is integer paisa, for display only; the bill snapshots
 * it. `test_type` and `opens_record` come from the item's department: a Blood Bank item with
 * `opens_record` opens the bill's Blood Bank case (and needs "Care of"); a Blood Bank charge
 * (bed charge, additional donor charge) doesn't. Items of any test type may share one bill.
 * `discount_group` is the discount table column the item is discounted under (null = never by a
 * policy); `discount_percent` is the item's own rate (null follows the policy).
 * `discount_not_allowed`: the item is never discounted on a bill (its `discount_percent` is then
 * 0). `kind` `consumable` is a needle or tube, put on a bill by Add Vacuette.
 */
export type TestItem = {
  id: number
  code: string
  name: string
  kind: TestItemKind
  department_id: number
  department_name: string | null
  test_type: TestType
  opens_record: boolean
  discount_group: DiscountGroup | null
  rate: number
  discount_not_allowed: boolean
  discount_percent: number | null
}
