import type { LabSample } from "@/modules/lab/samples/types"

/** The exams in a tube as the label prints them: short names, each once. */
export function examsSummary(sample: Pick<LabSample, "tests">): string {
  const names = sample.tests.map(
    (test) => test.part.short_name ?? test.part.name
  )
  return [...new Set(names)].join(", ") || "—"
}

/** "First draw", or the later collection time's name. */
export function collectionTimeLabel(
  sample: Pick<LabSample, "collection_time">
) {
  return sample.collection_time?.name ?? "First draw"
}
