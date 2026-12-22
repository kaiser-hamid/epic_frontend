import { z } from "zod"

import { text, wholeNumber } from "@/lib/form-schemas"
import { ConsumableType, ReportType } from "@/modules/shared/test-catalog/enums"
import type { TestItemSettings } from "@/modules/shared/test-catalog/test-item-settings/types"

/** The backend's limit on an exam's sample collections. */
export const MAX_COLLECTIONS = 20

/** The backend's limit on an exam's service items (tubes and needles). */
export const MAX_SERVICE_ITEMS = 20

/** The highest number of collection times, so the highest collection sequence (legacy SCN). */
export const MAX_SEQUENCE = 9

export const NOTHING_COLLECTED =
  "Nothing is collected: set the Number of Collection Time on Vacuette & Needle first."

/**
 * Sample & Report. Picks are ids as strings ("" = none). Only a Group Report has a report group,
 * and it needs one; the backend checks the same and that newly picked ones are active. The
 * minimum collection volume and instructions are shown to the phlebotomist ("" = none).
 */
export const sampleReportSchema = z
  .object({
    sample_type_id: z.string(),
    min_collection_volume: text(50),
    collection_instructions: text(1000),
    report_type: z.enum(ReportType),
    report_group_id: z.string(),
  })
  .superRefine((values, context) => {
    if (
      values.report_type === ReportType.Group &&
      values.report_group_id === ""
    ) {
      context.addIssue({
        code: "custom",
        path: ["report_group_id"],
        message: "Pick the report group this exam shares a page with.",
      })
    }
  })

export type SampleReportValues = z.input<typeof sampleReportSchema>

export function sampleReportValues(
  settings: TestItemSettings
): SampleReportValues {
  const {
    sample_type,
    min_collection_volume,
    collection_instructions,
    report_type,
    report_group,
  } = settings.sample_report
  return {
    sample_type_id: sample_type ? String(sample_type.id) : "",
    min_collection_volume: min_collection_volume ?? "",
    collection_instructions: collection_instructions ?? "",
    report_type,
    report_group_id: report_group ? String(report_group.id) : "",
  }
}

/**
 * Vacuette & Needle (legacy Default Service). Each service item keeps the item's code, name, type
 * and catalog status (`item_is_active`) for display; only `service_item_id` and `is_active` are
 * sent, in order. The backend checks the rest (tubes and needles only, each once, at most one
 * active adult and one active child needle in the list, newly listed ones active).
 */
export const vacuetteSchema = z.object({
  collect_individually: z.boolean(),
  collect_needle_individually: z.boolean(),
  /** Empty: nothing is collected, so the exam adds no tube or needle and Lab leaves it out. */
  collection_times: wholeNumber(1, MAX_SEQUENCE).optional(),
  service_items: z
    .array(
      z.object({
        service_item_id: z.number(),
        code: z.string(),
        name: z.string(),
        consumable_type: z.enum(ConsumableType).nullable(),
        is_child: z.boolean(),
        item_is_active: z.boolean(),
        is_active: z.boolean(),
      })
    )
    .max(MAX_SERVICE_ITEMS, `At most ${MAX_SERVICE_ITEMS} tubes and needles.`),
})

export type VacuetteValues = z.input<typeof vacuetteSchema>

export type ServiceItemRow = VacuetteValues["service_items"][number]

export function vacuetteValues(settings: TestItemSettings): VacuetteValues {
  const {
    collect_individually,
    collect_needle_individually,
    collection_times,
    service_items,
  } = settings.vacuette
  return {
    collect_individually,
    collect_needle_individually,
    collection_times: collection_times ?? undefined,
    service_items: service_items.map(({ item, is_active }) => ({
      service_item_id: item.id,
      code: item.code,
      name: item.name,
      consumable_type: item.consumable_type,
      is_child: item.is_child,
      item_is_active: item.is_active,
      is_active,
    })),
  }
}

/**
 * Sample Collections, in their order. Each row keeps the exam's code, name, status
 * (`part_is_active`) and settings for display; only `part_item_id`, `sequence` (SCN, 1 = the
 * first draw, up to the exam's saved number of collection times, `maxSequence`; null: nothing is
 * collected, so no rows), `own_tube` (SCI) and `is_active` are sent. The backend checks the rest
 * (exams only, one level deep, no exam twice at one sequence).
 */
export function collectionsSchema(maxSequence: number | null) {
  return z.object({
    collections: z
      .array(
        z.object({
          part_item_id: z.number(),
          code: z.string(),
          name: z.string(),
          part_is_active: z.boolean(),
          sample_type: z.string().nullable(),
          tubes: z.array(z.string()),
          sequence: wholeNumber(1, maxSequence ?? MAX_SEQUENCE),
          own_tube: z.boolean(),
          is_active: z.boolean(),
        })
      )
      .max(MAX_COLLECTIONS, `At most ${MAX_COLLECTIONS} sample collections.`)
      .refine(
        (rows) => maxSequence !== null || rows.length === 0,
        NOTHING_COLLECTED
      ),
  })
}

export type CollectionsValues = z.input<ReturnType<typeof collectionsSchema>>

export type CollectionRow = CollectionsValues["collections"][number]

export function collectionsValues(
  settings: TestItemSettings
): CollectionsValues {
  return {
    collections: settings.collections.map((collection) => ({
      part_item_id: collection.part.id,
      code: collection.part.code,
      name: collection.part.name,
      part_is_active: collection.part.is_active,
      sample_type: collection.part.sample_type,
      tubes: collection.part.tubes,
      sequence: collection.sequence,
      own_tube: collection.own_tube,
      is_active: collection.is_active,
    })),
  }
}
