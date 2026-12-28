import { LabSampleStatus } from "@/modules/lab/enums"
import type {
  CollectionSample,
  LabExam,
  LabSampleTest,
} from "@/modules/lab/samples/types"

/** One collection of a billed exam: what is taken, and the tube (Lab No) it goes in. */
export type BillItemCollection = {
  test: LabSampleTest
  sample: CollectionSample
}

/** A billed exam and its collections: one, or more for a panel or an exam that takes several tubes. */
export type BillItem = {
  id: number
  exam: LabExam
  collections: BillItemCollection[]
}

/** The bill's exams, each once and in bill order, from the tubes they are collected in. */
export function billItems(samples: CollectionSample[]): BillItem[] {
  const items = new Map<number, BillItem>()

  for (const sample of samples) {
    for (const test of sample.tests) {
      const item = items.get(test.billing_item_id)
      if (item) {
        item.collections.push({ test, sample })
      } else {
        items.set(test.billing_item_id, {
          id: test.billing_item_id,
          exam: test.exam,
          collections: [{ test, sample }],
        })
      }
    }
  }

  return [...items.values()].sort((a, b) => a.id - b.id)
}

/**
 * The ticked exams a Split moves: those of uncollected tubes that keep at least one exam. A tube whose
 * exams are all ticked stays as it is.
 */
export function splittableTestIds(
  samples: CollectionSample[],
  ticked: ReadonlySet<number>
): number[] {
  return samples
    .filter(
      (sample) =>
        sample.status === LabSampleStatus.NotCollected &&
        sample.tests.some((test) => !ticked.has(test.id))
    )
    .flatMap((sample) => sample.tests)
    .filter((test) => ticked.has(test.id))
    .map((test) => test.id)
}
