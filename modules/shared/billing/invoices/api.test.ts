import { describe, expect, it } from "vitest"

import { toFormData } from "@/lib/form-data"
import {
  collectionItemsInput,
  toCreateInvoicePayload,
  withVacuetteLines,
  type CollectionItem,
} from "@/modules/shared/billing/invoices/api"
import {
  emptyNewPatient,
  type InvoiceValues,
} from "@/modules/shared/billing/invoices/schemas"
import type { TestItem } from "@/modules/shared/test-catalog/types"

const bloodBankItem: TestItem = {
  id: 30,
  code: "BB-003",
  name: "Packed Red Cells",
  kind: "service",
  department_id: 4,
  department_name: "Blood Component",
  test_type: "blood_bank",
  opens_record: true,
  discount_group: "blood_bank",
  rate: 150000,
  discount_percent: null,
  discount_not_allowed: false,
}

const generalItem: TestItem = {
  ...bloodBankItem,
  id: 12,
  code: "HAEM-001",
  name: "Complete Blood Count (CBC)",
  department_name: "Haematology",
  test_type: "lab",
  discount_group: "pathology_regular",
  rate: 40000,
}

const bloodBankCharge: TestItem = {
  ...bloodBankItem,
  id: 31,
  code: "BB-ADDL-DONOR",
  name: "Additional Donor Charge",
  department_name: "Blood Bank Charge",
  opens_record: false,
}

const values: InvoiceValues = {
  invoice_no: "",
  patient: { ...emptyNewPatient, name: "Rahim Uddin", age_years: 40 },
  items: [{ test_item_id: 12 }],
  referral: { is_self_referral: false, doctor_id: 3 },
  patient_type: "general",
  hn_card_no: "",
  remarks: "",
  delivery_at: "2026-11-09T19:00",
  payment_method: "cash",
  payment_provider: "",
  transaction_id: "",
  paid_amount: 7120,
  given_amount: 7500,
  test_type_details: { care_type: "daycare" },
  documents: [],
}

/** Round-trips through JSON like the request body, so `undefined` keys disappear. */
function body(input: InvoiceValues) {
  return JSON.parse(
    JSON.stringify(toCreateInvoicePayload(input, "key-1", ["blood_bank"]))
  )
}

describe("toCreateInvoicePayload", () => {
  it("sends only the new patient when none was found, with empty optionals as null", () => {
    const sent = body(values)
    expect(sent).not.toHaveProperty("patient_id")
    expect(sent.patient).toMatchObject({
      name: "Rahim Uddin",
      age_years: 40,
      gender: null,
      phone: null,
    })
    expect(sent.idempotency_key).toBe("key-1")
    expect(sent).not.toHaveProperty("invoice_no")
  })

  it("sends the paid taka as paisa and the Dhaka delivery time as UTC, never the given cash", () => {
    const sent = body(values)
    expect(sent.paid_amount).toBe(712000)
    expect(sent.delivery_at).toBe("2026-11-09T13:00:00.000Z")
    expect(sent).not.toHaveProperty("given_amount")
  })

  it("sends the provider and transaction id of an Other Payment only", () => {
    const other = {
      ...values,
      payment_provider: "bkash",
      transaction_id: "BK9X4T2Q",
    } as const
    expect(body({ ...other, payment_method: "other" })).toMatchObject({
      payment_method: "other",
      payment_provider: "bkash",
      transaction_id: "BK9X4T2Q",
      paid_amount: 712000,
    })
    const cash = body(other)
    expect(cash).not.toHaveProperty("payment_provider")
    expect(cash).not.toHaveProperty("transaction_id")
  })

  it("sends only the custom discount field typed last, in paisa or basis points", () => {
    const typed = {
      ...values,
      custom_discount_amount: 125.5,
      custom_discount_percent: 12.75,
    }
    expect(body({ ...typed, custom_discount_by: "amount" })).toMatchObject({
      custom_discount_amount: 12550,
    })
    expect(body({ ...typed, custom_discount_by: "amount" })).not.toHaveProperty(
      "custom_discount_rate_bp"
    )
    const byPercent = body({ ...typed, custom_discount_by: "percent" })
    expect(byPercent.custom_discount_rate_bp).toBe(1275)
    expect(byPercent).not.toHaveProperty("custom_discount_amount")
    expect(body(values)).not.toHaveProperty("custom_discount_amount")
    expect(body(values)).not.toHaveProperty("custom_discount_rate_bp")
  })

  it("sends only patient_id for a found patient and drops both doctors on a self referral", () => {
    const sent = body({
      ...values,
      patient_id: 9,
      referral: {
        ...values.referral,
        is_self_referral: true,
        second_doctor_id: 7,
      },
    })
    expect(sent.patient_id).toBe(9)
    expect(sent).not.toHaveProperty("patient")
    expect(sent.referral).toEqual({ is_self_referral: true })
  })

  it("sends test type details (Care of) only when a Blood Bank item that opens a case is on the bill, without empty values", () => {
    expect(body(values)).not.toHaveProperty("test_type_details")
    expect(
      body({ ...values, items: [{ test_item_id: 31, item: bloodBankCharge }] })
    ).not.toHaveProperty("test_type_details")
    // A lab item opens its own record but takes no details.
    expect(
      body({ ...values, items: [{ test_item_id: 12, item: generalItem }] })
    ).not.toHaveProperty("test_type_details")

    const items = [
      { test_item_id: 12, item: generalItem },
      { test_item_id: 30, item: bloodBankItem },
    ]
    expect(body({ ...values, items })).toMatchObject({
      items: [
        { test_item_id: 12, quantity: 1 },
        { test_item_id: 30, quantity: 1 },
      ],
      test_type_details: { care_type: "daycare" },
    })
    expect(
      body({ ...values, items, test_type_details: { care_type: "" } })
        .test_type_details
    ).toEqual({})
  })

  it("sends the prescription photos with the bill in order, as multipart form data", () => {
    const photo = new File(["jpeg"], "bill-document.jpg", {
      type: "image/jpeg",
    })
    const page2 = new File(["jpeg"], "page-2.jpg", { type: "image/jpeg" })
    const sent = toFormData(
      toCreateInvoicePayload(
        { ...values, documents: [photo, page2] },
        "key-1",
        ["blood_bank"]
      )
    )

    expect((sent.get("documents[0]") as File).name).toBe("bill-document.jpg")
    expect((sent.get("documents[1]") as File).name).toBe("page-2.jpg")
    expect(sent.get("items[0][test_item_id]")).toBe("12")
    expect(sent.get("referral[is_self_referral]")).toBe("0")
    expect(sent.get("patient[name]")).toBe("Rahim Uddin")
    expect(sent.get("paid_amount")).toBe("712000")
  })

  it("sends the patient type with only the fields that were filled", () => {
    expect(body(values)).toMatchObject({ patient_type: "general" })
    expect(body(values)).not.toHaveProperty("hn_card_no")
    expect(body(values)).not.toHaveProperty("discount_reference_id")

    const sent = body({
      ...values,
      patient_type: "lab_to_lab",
      discount_policy_id: 4,
      discount_reference_id: 7,
      remarks: "Referred by partner lab",
    })
    expect(sent).toMatchObject({
      patient_type: "lab_to_lab",
      discount_policy_id: 4,
      discount_reference_id: 7,
      remarks: "Referred by partner lab",
    })
  })

  it("sends each exam line's delivery status, Normal unless Urgent was chosen, and none on other lines", () => {
    const exam: TestItem = { ...generalItem, kind: "exam" }
    const tsh: TestItem = { ...exam, id: 13, code: "HR011", name: "TSH" }
    const urgentCharge: TestItem = {
      ...generalItem,
      id: 40,
      code: "D001",
      kind: "urgent_delivery",
    }

    expect(
      body({
        ...values,
        items: [
          { test_item_id: 12, item: exam },
          { test_item_id: 13, item: tsh, delivery_status: "urgent" },
          { test_item_id: 40, item: urgentCharge, delivery_status: "urgent" },
        ],
      }).items
    ).toEqual([
      { test_item_id: 12, quantity: 1, delivery_status: "normal" },
      { test_item_id: 13, quantity: 1, delivery_status: "urgent" },
      { test_item_id: 40, quantity: 1 },
    ])
  })
})

describe("Add Vacuette", () => {
  const needle: CollectionItem = {
    ...generalItem,
    id: 90,
    code: "NDL01",
    name: "Vacuette Needle",
    kind: "consumable",
    rate: 2000,
    quantity: 2,
  }
  const oldTube = { ...needle, id: 91, code: "CNT02", quantity: 1 }

  it("asks with the tests only, and the found patient's id over the typed age", () => {
    const lines = [
      { test_item_id: 12, item: generalItem },
      { test_item_id: 91, item: oldTube, quantity: 1 },
      {},
    ]
    expect(collectionItemsInput({ ...values, items: lines })).toEqual({
      items: [{ test_item_id: 12, quantity: 1 }],
      patient_age_years: 40,
    })
    expect(
      collectionItemsInput({ ...values, items: lines, patient_id: 9 })
    ).toEqual({ items: [{ test_item_id: 12, quantity: 1 }], patient_id: 9 })
  })

  it("replaces the needle and tube lines, after the tests, and bills them with their quantity", () => {
    const lines = withVacuetteLines(
      [
        { test_item_id: 91, item: oldTube, quantity: 1 },
        { test_item_id: 12, item: generalItem },
        {},
      ],
      [needle]
    )
    expect(lines.map((line) => line.test_item_id)).toEqual([12, 90, undefined])
    expect(body({ ...values, items: lines }).items).toEqual([
      { test_item_id: 12, quantity: 1 },
      { test_item_id: 90, quantity: 2 },
    ])
  })

  it("keeps the table at its starting rows, empty ones after the needle and tubes", () => {
    const lines = withVacuetteLines(
      [{ test_item_id: 12, item: generalItem }, {}, {}, {}, {}, {}, {}, {}],
      [needle],
      8
    )
    expect(lines.map((line) => line.test_item_id)).toEqual([
      12,
      90,
      ...Array.from({ length: 6 }, () => undefined),
    ])
  })
})
