import { describe, expect, it } from "vitest"

import { toHealthPackagePayload } from "@/modules/shared/billing/health-packages/api"
import {
  emptyHealthPackage,
  examsKey,
  healthPackageSchema,
  isVacuetteCurrent,
} from "@/modules/shared/billing/health-packages/schemas"
import type { CollectionItem } from "@/modules/shared/billing/invoices/api"
import { TestItemKind, TestType } from "@/modules/shared/test-catalog/enums"
import type { TestItem } from "@/modules/shared/test-catalog/types"

function item(id: number, kind: TestItemKind): TestItem {
  return {
    id,
    code: `ITEM${id}`,
    name: `Item ${id}`,
    kind,
    department_id: 1,
    department_name: "Haematology",
    test_type: TestType.Lab,
    opens_record: true,
    discount_group: null,
    rate: 10_000,
    discount_not_allowed: false,
    discount_percent: null,
  }
}

const tube: CollectionItem = {
  ...item(9, TestItemKind.Consumable),
  quantity: 2,
}

const filled = {
  ...emptyHealthPackage,
  name: " Executive Checkup ",
  exams: [item(1, TestItemKind.Exam), item(2, TestItemKind.Exam)],
  vacuette: [tube],
  package_price: 4200,
}

describe("health package form", () => {
  it("sends the exams once each, then the vacuette, and the price in paisa", () => {
    expect(toHealthPackagePayload(healthPackageSchema.parse(filled))).toEqual({
      name: "Executive Checkup",
      gender: "both",
      items: [
        { test_item_id: 1, quantity: 1 },
        { test_item_id: 2, quantity: 1 },
        { test_item_id: 9, quantity: 2 },
      ],
      package_price: 420_000,
      delivery_hours: 24,
      is_active: true,
    })
  })

  it("asks for Add Vacuette again once the exams change, whatever their order", () => {
    const added = { ...filled, vacuette_for: examsKey(filled.exams) }

    expect(
      isVacuetteCurrent({ ...added, exams: [...added.exams].reverse() })
    ).toBe(true)
    expect(
      isVacuetteCurrent({ ...added, exams: [item(1, TestItemKind.Exam)] })
    ).toBe(false)
    expect(isVacuetteCurrent(filled)).toBe(false)
  })
})
