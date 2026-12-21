import type { LabSample } from "@/modules/lab/samples/types"

/** The exams in a tube as the label prints them: short names, each once. */
export function examsSummary(sample: Pick<LabSample, "tests">): string {
  const names = sample.tests.map(
    (test) => test.part.short_name ?? test.part.name
  )
  return [...new Set(names)].join(", ") || "—"
}

/** The tube's name, or "Brought by patient" for a sample the patient brought. */
export function tubeLabel(sample: Pick<LabSample, "tube">): string {
  return sample.tube?.name ?? "Brought by patient"
}

/** What the phlebotomist is shown for an exam: "2 ml · Patient fasting 8 hours.", or null. */
export function collectionNote(
  test: LabSample["tests"][number]
): string | null {
  const note = [
    test.part.min_collection_volume,
    test.part.collection_instructions,
  ]
    .filter(Boolean)
    .join(" · ")
  return note === "" ? null : note
}
