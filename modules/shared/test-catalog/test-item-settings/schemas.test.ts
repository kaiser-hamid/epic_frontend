import { describe, expect, it } from "vitest"

import {
  toCollectionsPayload,
  toSampleReportPayload,
} from "@/modules/shared/test-catalog/test-item-settings/api"
import { sampleReportSchema } from "@/modules/shared/test-catalog/test-item-settings/schemas"

describe("exam additional settings", () => {
  it("needs a report group for a Group Report and sends one for no other report", () => {
    expect(
      sampleReportSchema
        .safeParse({
          sample_type_id: "",
          report_type: "group",
          report_group_id: "",
        })
        .error?.issues.map((issue) => issue.path.join("."))
    ).toEqual(["report_group_id"])

    expect(
      toSampleReportPayload({
        sample_type_id: "3",
        report_type: "single",
        report_group_id: "7",
      })
    ).toEqual({
      sample_type_id: 3,
      report_type: "single",
      report_group_id: null,
    })
    expect(
      toSampleReportPayload({
        sample_type_id: "",
        report_type: "group",
        report_group_id: "7",
      })
    ).toEqual({
      sample_type_id: null,
      report_type: "group",
      report_group_id: 7,
    })
  })

  it("sends the sample collections in their order, the first draw as no collection time", () => {
    const row = {
      code: "BC001",
      name: "Fasting Blood Sugar",
      is_active: true,
      sample_type: "Blood",
      container: "Fluoride Tube",
    }

    expect(
      toCollectionsPayload({
        collections: [
          { ...row, part_item_id: 5, collection_time_id: "", own_tube: true },
          { ...row, part_item_id: 5, collection_time_id: "2", own_tube: false },
        ],
      })
    ).toEqual({
      collections: [
        { part_item_id: 5, collection_time_id: null, own_tube: true },
        { part_item_id: 5, collection_time_id: 2, own_tube: false },
      ],
    })
  })
})
