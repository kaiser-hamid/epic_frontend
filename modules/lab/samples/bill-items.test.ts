import { describe, expect, it } from "vitest"

import { billItems, splittableTestIds } from "@/modules/lab/samples/bill-items"
import type {
  CollectionSample,
  LabSampleTest,
} from "@/modules/lab/samples/types"

function exam(id: number) {
  return { id, code: `T${id}`, name: `Exam ${id}`, short_name: null }
}

function test(
  id: number,
  billingItemId: number,
  examId: number,
  partId = examId
): LabSampleTest {
  return {
    id,
    billing_item_id: billingItemId,
    exam: exam(examId),
    part: {
      ...exam(partId),
      min_collection_volume: null,
      collection_instructions: null,
    },
    delivery_at: null,
    is_chunk: partId !== examId,
  }
}

function sample(id: number, tests: LabSampleTest[]): CollectionSample {
  return {
    id,
    order_id: 1,
    lab_no: `2612280000${id}`,
    status: "not_collected",
    department: { id, name: `Department ${id}` },
    sample_type: null,
    tube: null,
    sequence: 1,
    own_tube: false,
    created_at: "2026-12-28T10:00:00+06:00",
    collected_at: null,
    collected_by: null,
    tests,
    is_urgent: false,
    label_print_count: 0,
    label_command: null,
  }
}

describe("billItems", () => {
  it("lists every billed exam in bill order, whichever tube it shares", () => {
    const items = billItems([
      sample(1, [test(1, 11, 101), test(2, 14, 104)]),
      sample(2, [test(3, 12, 102), test(4, 13, 103), test(5, 15, 105)]),
    ])

    expect(items.map((item) => item.id)).toEqual([11, 12, 13, 14, 15])
    expect(items.map((item) => item.collections[0]?.sample.id)).toEqual([
      1, 2, 2, 1, 2,
    ])
  })

  it("keeps a panel one item with a collection per tube", () => {
    const items = billItems([
      sample(1, [test(1, 11, 100, 101)]),
      sample(2, [test(2, 11, 100, 102)]),
    ])

    expect(items).toHaveLength(1)
    expect(items[0]?.collections.map(({ test }) => test.part.id)).toEqual([
      101, 102,
    ])
  })
})

describe("splittableTestIds", () => {
  const hormone = sample(1, [test(1, 11, 101), test(2, 12, 102)])
  const hematology = sample(2, [test(3, 13, 103), test(4, 14, 104)])

  it("takes ticked exams of several tubes, but not a tube ticked whole", () => {
    expect(splittableTestIds([hormone, hematology], new Set([1, 3]))).toEqual([
      1, 3,
    ])
    expect(
      splittableTestIds([hormone, hematology], new Set([1, 2, 3]))
    ).toEqual([3])
  })

  it("leaves out a tube that is already collected", () => {
    const collected: CollectionSample = { ...hematology, status: "collected" }

    expect(splittableTestIds([hormone, collected], new Set([1, 3]))).toEqual([
      1,
    ])
  })
})
