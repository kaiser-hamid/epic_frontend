import { z } from "zod"

import {
  NeedleRequirement,
  ReportType,
} from "@/modules/shared/test-catalog/enums"
import type { TestItemSettings } from "@/modules/shared/test-catalog/test-item-settings/types"

/** The backend's limit on an exam's sample collections. */
export const MAX_COLLECTIONS = 20

/**
 * Sample & Report. Picks are ids as strings ("" = none). Only a Group Report has a report group,
 * and it needs one; the backend checks the same and that newly picked ones are active.
 */
export const sampleReportSchema = z
  .object({
    sample_type_id: z.string(),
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
  const { sample_type, report_type, report_group } = settings.sample_report
  return {
    sample_type_id: sample_type ? String(sample_type.id) : "",
    report_type,
    report_group_id: report_group ? String(report_group.id) : "",
  }
}

/** Vacuette & Needle. Picks are ids as strings ("" = no container / the first draw). */
export const vacuetteSchema = z.object({
  container_item_id: z.string(),
  collect_individually: z.boolean(),
  needle: z.enum(NeedleRequirement),
  collection_time_id: z.string(),
})

export type VacuetteValues = z.input<typeof vacuetteSchema>

export function vacuetteValues(settings: TestItemSettings): VacuetteValues {
  const { container, collect_individually, needle, collection_time } =
    settings.vacuette
  return {
    container_item_id: container ? String(container.id) : "",
    collect_individually,
    needle,
    collection_time_id: collection_time ? String(collection_time.id) : "",
  }
}

/**
 * Sample Collections, in their order. Each row keeps the exam's code, name and settings for
 * display; only `part_item_id`, `collection_time_id` ("" = the first draw) and `own_tube` are
 * sent. The backend checks the rest (exams only, one level deep, no exam twice at one time).
 */
export const collectionsSchema = z.object({
  collections: z
    .array(
      z.object({
        part_item_id: z.number(),
        code: z.string(),
        name: z.string(),
        is_active: z.boolean(),
        sample_type: z.string().nullable(),
        container: z.string().nullable(),
        collection_time_id: z.string(),
        own_tube: z.boolean(),
      })
    )
    .max(MAX_COLLECTIONS, `At most ${MAX_COLLECTIONS} sample collections.`),
})

export type CollectionsValues = z.input<typeof collectionsSchema>

export type CollectionRow = CollectionsValues["collections"][number]

export function collectionsValues(
  settings: TestItemSettings
): CollectionsValues {
  return {
    collections: settings.collections.map((collection) => ({
      part_item_id: collection.part.id,
      code: collection.part.code,
      name: collection.part.name,
      is_active: collection.part.is_active,
      sample_type: collection.part.sample_type,
      container: collection.part.container,
      collection_time_id: collection.collection_time
        ? String(collection.collection_time.id)
        : "",
      own_tube: collection.own_tube,
    })),
  }
}
