import { describe, expect, it } from "vitest"

import {
  toCollectionsPayload,
  toSampleReportPayload,
  toVacuettePayload,
} from "@/modules/shared/test-catalog/test-item-settings/api"
import {
  collectionsSchema,
  NOTHING_COLLECTED,
  sampleReportSchema,
} from "@/modules/shared/test-catalog/test-item-settings/schemas"

describe("exam additional settings", () => {
  it("needs a report group for a Group Report and sends one for no other report", () => {
    expect(
      sampleReportSchema
        .safeParse({
          sample_type_id: "",
          min_collection_volume: "",
          collection_instructions: "",
          report_type: "group",
          report_group_id: "",
        })
        .error?.issues.map((issue) => issue.path.join("."))
    ).toEqual(["report_group_id"])

    expect(
      toSampleReportPayload({
        sample_type_id: "3",
        min_collection_volume: " 2 ml ",
        collection_instructions: "",
        report_type: "single",
        report_group_id: "7",
      })
    ).toEqual({
      sample_type_id: 3,
      min_collection_volume: "2 ml",
      collection_instructions: null,
      report_type: "single",
      report_group_id: null,
    })
    expect(
      toSampleReportPayload({
        sample_type_id: "",
        min_collection_volume: "",
        collection_instructions: "",
        report_type: "group",
        report_group_id: "7",
      })
    ).toEqual({
      sample_type_id: null,
      min_collection_volume: null,
      collection_instructions: null,
      report_type: "group",
      report_group_id: 7,
    })
  })

  it("sends the sample collections in their order with their sequence, own tube and status only", () => {
    const row = {
      code: "BC001",
      name: "Fasting Blood Sugar",
      part_is_active: true,
      sample_type: "Blood",
      tubes: ["Fluoride Tube"],
    }

    expect(
      toCollectionsPayload({
        collections: [
          {
            ...row,
            part_item_id: 5,
            sequence: 1,
            own_tube: true,
            is_active: true,
          },
          {
            ...row,
            part_item_id: 5,
            sequence: 2,
            own_tube: false,
            is_active: false,
          },
        ],
      })
    ).toEqual({
      collections: [
        { part_item_id: 5, sequence: 1, own_tube: true, is_active: true },
        { part_item_id: 5, sequence: 2, own_tube: false, is_active: false },
      ],
    })
  })

  it("keeps each sequence within the exam's number of collection times", () => {
    const rows = (sequence: number) => ({
      collections: [
        {
          part_item_id: 5,
          code: "BC001",
          name: "Fasting Blood Sugar",
          part_is_active: true,
          sample_type: null,
          tubes: [],
          sequence,
          own_tube: false,
          is_active: true,
        },
      ],
    })

    expect(collectionsSchema(2).safeParse(rows(2)).success).toBe(true)
    expect(
      collectionsSchema(2).safeParse(rows(3)).error?.issues[0]?.message
    ).toBe("At most 2.")
    expect(collectionsSchema(null).safeParse({ collections: [] }).success).toBe(
      true
    )
    expect(
      collectionsSchema(null).safeParse(rows(1)).error?.issues[0]?.message
    ).toBe(NOTHING_COLLECTED)
  })

  it("sends an empty Number of Collection Time as null (nothing is collected)", () => {
    expect(
      toVacuettePayload({
        collect_individually: false,
        collect_needle_individually: false,
        collection_times: undefined,
        service_items: [],
      }).collection_times
    ).toBeNull()
  })

  it("sends the service items in their order with their status only", () => {
    expect(
      toVacuettePayload({
        collect_individually: true,
        collect_needle_individually: false,
        collection_times: 3,
        service_items: [
          {
            service_item_id: 4,
            code: "CNT003",
            name: "Fluoride Tube",
            consumable_type: "tube",
            is_child: false,
            item_is_active: true,
            is_active: true,
          },
          {
            service_item_id: 9,
            code: "NDL002",
            name: "Butterfly Needle",
            consumable_type: "needle",
            is_child: true,
            item_is_active: false,
            is_active: false,
          },
        ],
      })
    ).toEqual({
      collect_individually: true,
      collect_needle_individually: false,
      collection_times: 3,
      service_items: [
        { service_item_id: 4, is_active: true },
        { service_item_id: 9, is_active: false },
      ],
    })
  })
})
