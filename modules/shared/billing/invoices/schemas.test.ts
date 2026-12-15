import { describe, expect, it } from "vitest"

import { todayIsoDate } from "@/lib/format"
import {
  emptyNewPatient,
  recordTestTypes,
  invoiceSchema,
  type InvoiceValues,
} from "@/modules/shared/billing/invoices/schemas"
import type { TestItem } from "@/modules/shared/test-catalog/types"

const valid: InvoiceValues = {
  invoice_no: "",
  patient: { ...emptyNewPatient, name: "Rahim Uddin", age_years: 40 },
  items: [{ test_item_id: 12 }],
  referral: { is_self_referral: false, doctor_id: 3 },
  patient_type: "general",
  hn_card_no: "",
  remarks: "",
  delivery_at: `${todayIsoDate()}T19:00`,
  payment_method: "cash",
  payment_provider: "",
  transaction_id: "",
  paid_amount: 500,
  test_type_details: {},
  documents: [],
}

function issuePaths(values: unknown) {
  const result = invoiceSchema.safeParse(values)
  return result.success ? [] : result.error.issues.map((issue) => issue.path)
}

function testItem(
  testType: TestItem["test_type"],
  opensRecord = true
): TestItem {
  return {
    id: 1,
    code: "T1",
    name: "Test",
    kind: "exam",
    department_id: 1,
    department_name: null,
    test_type: testType,
    opens_record: opensRecord,
    discount_group: null,
    rate: 10000,
    discount_percent: null,
    discount_not_allowed: false,
  }
}

describe("invoiceSchema", () => {
  it("accepts a valid bill", () => {
    expect(issuePaths(valid)).toEqual([])
  })

  it("requires the age or date of birth of a new patient", () => {
    const patient = { ...valid.patient, age_years: undefined }
    expect(issuePaths({ ...valid, patient })).toEqual([
      ["patient", "age_years"],
    ])
    expect(
      issuePaths({
        ...valid,
        patient: { ...patient, date_of_birth: "1986-08-18" },
      })
    ).toEqual([])
  })

  it("skips the new-patient rules once the phone lookup found the patient", () => {
    expect(issuePaths({ ...valid, patient: emptyNewPatient })).toEqual([
      ["patient", "name"],
      ["patient", "age_years"],
    ])
    expect(
      issuePaths({ ...valid, patient: emptyNewPatient, patient_id: 7 })
    ).toEqual([])
  })

  it("requires a doctor unless the patient is self-referred", () => {
    const referral = { is_self_referral: false }
    expect(issuePaths({ ...valid, referral })).toEqual([
      ["referral", "doctor_id"],
    ])
    expect(
      issuePaths({
        ...valid,
        referral: { ...referral, is_self_referral: true },
      })
    ).toEqual([])
  })

  it("requires a patient type", () => {
    expect(issuePaths({ ...valid, patient_type: undefined })).toEqual([
      ["patient_type"],
    ])
  })

  it("ignores test rows without a picked test but needs at least one test", () => {
    expect(issuePaths({ ...valid, items: [{ test_item_id: 12 }, {}] })).toEqual(
      []
    )
    expect(issuePaths({ ...valid, items: [{}, { test_item_id: 12 }] })).toEqual(
      []
    )
    expect(issuePaths({ ...valid, items: [{}] })).toEqual([
      ["items", 0, "test_item_id"],
    ])
  })

  it("flags a repeated test on its second row", () => {
    expect(
      issuePaths({
        ...valid,
        items: [{ test_item_id: 12 }, { test_item_id: 12 }],
      })
    ).toEqual([["items", 1, "test_item_id"]])
  })

  it("requires a delivery date and time from today on, and the paid amount", () => {
    expect(
      issuePaths({ ...valid, delivery_at: "", paid_amount: undefined })
    ).toEqual([["delivery_at"], ["paid_amount"]])
    expect(issuePaths({ ...valid, delivery_at: "2020-01-01T19:00" })).toEqual([
      ["delivery_at"],
    ])
  })

  it("asks an Other Payment for its provider, transaction id and something paid, while cash may pay nothing", () => {
    expect(
      issuePaths({ ...valid, payment_method: "other", paid_amount: 0 })
    ).toEqual([["payment_provider"], ["transaction_id"], ["paid_amount"]])
    expect(
      issuePaths({
        ...valid,
        payment_method: "other",
        payment_provider: "nagad",
        transaction_id: "NG123",
      })
    ).toEqual([])
    expect(issuePaths({ ...valid, paid_amount: 0 })).toEqual([])
  })

  it("takes only letters and digits in a typed invoice no", () => {
    expect(issuePaths({ ...valid, invoice_no: "NB-26/1" })).toEqual([
      ["invoice_no"],
    ])
  })
})

describe("recordTestTypes", () => {
  it("lists once each test type with an item that opens a record, ignoring charges", () => {
    expect(recordTestTypes([{ item: testItem("lab") }, {}])).toEqual(["lab"])
    expect(
      recordTestTypes([
        { item: testItem("lab") },
        { item: testItem("blood_bank") },
        { item: testItem("lab") },
      ])
    ).toEqual(["lab", "blood_bank"])
    expect(recordTestTypes([{ item: testItem("blood_bank", false) }])).toEqual(
      []
    )
  })
})
