import type { LabSample } from "@/modules/lab/samples/types"

/** The exams in a tube as the label prints them: short names, each once. */
export function examsSummary(sample: Pick<LabSample, "tests">): string {
  const names = sample.tests.map(
    (test) => test.part.short_name ?? test.part.name
  )
  return [...new Set(names)].join(", ") || "—"
}

const EXAM_NAME_LENGTH = 40

/** An exam name cut to its first 40 characters. Show the full name on hover. */
export function shortExamName(name: string): string {
  return name.length > EXAM_NAME_LENGTH
    ? `${name.slice(0, EXAM_NAME_LENGTH).trimEnd()}…`
    : name
}

/** The tube's name, or "Brought by patient" for a sample the patient brought. */
export function tubeLabel(sample: Pick<LabSample, "tube">): string {
  return sample.tube?.name ?? "Brought by patient"
}
