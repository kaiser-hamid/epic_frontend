import { z } from "zod"

import { text, wholeNumber } from "@/lib/form-schemas"
import type { CollectionItem } from "@/modules/shared/billing/invoices/api"
import {
  HealthPackageGender,
  type HealthPackage,
} from "@/modules/shared/billing/health-packages/types"
import { TestItemKind } from "@/modules/shared/test-catalog/enums"
import type { TestItem } from "@/modules/shared/test-catalog/types"

/** Most taka a package may cost (the backend's limit, 100,000,000 paisa). */
const MAX_TAKA = 1_000_000

/**
 * The health package form. `gender`: who the package is for. `exams` are the picked exams (each
 * once), `vacuette` the needles and tubes Add Vacuette gave for them; both hold the catalog items
 * for display, and `api.ts` sends their ids. Picking or removing an exam leaves the vacuette as it
 * is: `vacuette_for` is the exams (`examsKey`) the vacuette was last added for, and Save asks for
 * Add Vacuette first while they differ (`isVacuetteCurrent`). The price is typed in whole taka and
 * sent as paisa. Backend errors on the items (`items.2.test_item_id`) go on the exams.
 */
export const healthPackageSchema = z.object({
  name: text(150).min(1, "Enter the package name."),
  gender: z.enum(HealthPackageGender, { error: "Select who it is for." }),
  exams: z.array(z.custom<TestItem>()).min(1, "Add at least one exam."),
  vacuette: z.array(z.custom<CollectionItem>()),
  vacuette_for: z.string(),
  package_price: wholeNumber(1, MAX_TAKA),
  delivery_hours: wholeNumber(1, 720),
  is_active: z.boolean(),
})

export type HealthPackageValues = z.input<typeof healthPackageSchema>

export type HealthPackageOutput = z.output<typeof healthPackageSchema>

/**
 * What the shared items and price panel read from a package-shaped form (a health package, a
 * corporate checkup exam group): its exams, their needle and tubes, and its price.
 */
export type PackageItemsValues = Pick<
  HealthPackageValues,
  "exams" | "vacuette" | "vacuette_for" | "package_price"
>

export const emptyHealthPackage: HealthPackageValues = {
  name: "",
  gender: HealthPackageGender.Both,
  exams: [],
  vacuette: [],
  vacuette_for: "",
  package_price: undefined as unknown as number,
  delivery_hours: 24,
  is_active: true,
}

/** The edit form's values for a saved package: its exams, then its needle and tubes. */
export function healthPackageValues(
  record: HealthPackage
): HealthPackageOutput {
  const isVacuette = (line: HealthPackage["items"][number]) =>
    line.kind === TestItemKind.Consumable

  const exams = record.items.filter((line) => !isVacuette(line))

  return {
    name: record.name,
    gender: record.gender,
    exams,
    vacuette: record.items.filter(isVacuette),
    vacuette_for: examsKey(exams),
    package_price: record.package_price / 100,
    delivery_hours: record.delivery_hours,
    is_active: record.is_active,
  }
}

/** The exams as a key, whatever their order: what the vacuette was added for. */
export function examsKey(exams: readonly Pick<TestItem, "id">[]): string {
  return exams
    .map((exam) => exam.id)
    .sort((a, b) => a - b)
    .join(",")
}

/** False when the exams changed since Add Vacuette last ran (or it never ran). */
export function isVacuetteCurrent(
  values: Pick<HealthPackageValues, "exams" | "vacuette_for">
): boolean {
  return examsKey(values.exams) === values.vacuette_for
}

/** The package's items as the backend takes them: the exams once each, then the vacuette. */
export function packageItems(
  values: Pick<HealthPackageValues, "exams" | "vacuette">
): { test_item_id: number; quantity: number }[] {
  return [
    ...values.exams.map((exam) => ({ test_item_id: exam.id, quantity: 1 })),
    ...values.vacuette.map((item) => ({
      test_item_id: item.id,
      quantity: item.quantity,
    })),
  ]
}

/** Backend field → form field: errors on an item (`items.2.test_item_id`) go on the exams. */
export function healthPackageFormField(
  serverField: string
): keyof HealthPackageValues {
  return serverField.startsWith("items")
    ? "exams"
    : (serverField as keyof HealthPackageValues)
}
