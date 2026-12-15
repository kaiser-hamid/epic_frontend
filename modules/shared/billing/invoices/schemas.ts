import { TZDate } from "@date-fns/tz"
import { format } from "date-fns"
import { z } from "zod"

import {
  flagDuplicates,
  id,
  optionalEnum,
  phone,
  plainDate,
  text,
  wholeNumber,
} from "@/lib/form-schemas"
import { APP_TIMEZONE, localDateTimeToIso, todayIsoDate } from "@/lib/format"
import {
  BloodGroup,
  Gender,
  MaritalStatus,
  PatientTitle,
} from "@/modules/shared/patient/enums"

/** The most prescription photos one bill takes (the server's limit too). */
export const MAX_PRESCRIPTION_PHOTOS = 5

const MAX_PRESCRIPTION_PHOTO_BYTES = 5 * 1024 * 1024
const PRESCRIPTION_PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"]
import {
  DeliveryStatus,
  PatientType,
  PaymentMethod,
  PaymentProvider,
} from "@/modules/shared/billing/enums"
import type { Patient } from "@/modules/shared/patient/types"
import { TestType } from "@/modules/shared/test-catalog/enums"
import type { TestItem } from "@/modules/shared/test-catalog/types"

/**
 * New Bill Entry form for `POST /api/billing/invoices`. Field paths equal the request body
 * (`patient.name`, `items.0.test_item_id`, `test_type_details.care_type`) so backend validation
 * errors land on the right field. A returning patient is found by phone: its id is set and its
 * fields are filled read-only; `api.ts` then sends only the id.
 */

/**
 * The payment method of every form that takes money (New Bill Entry, Exam Add, Due Collection),
 * with the provider and transaction id an Other Payment requires (`checkOtherPayment`).
 */
export const paymentMethodShape = {
  /** Cash (default) or Other Payment. */
  payment_method: z.enum(PaymentMethod),
  /** Other Payment only, required there: who took it ("" until picked). */
  payment_provider: optionalEnum(PaymentProvider),
  /** Other Payment only, required there: the provider's transaction id (Trx ID). */
  transaction_id: text(100),
}

export type PaymentMethodValues = z.infer<
  z.ZodObject<typeof paymentMethodShape>
>

export const emptyPaymentMethod: PaymentMethodValues = {
  payment_method: PaymentMethod.Cash,
  payment_provider: "",
  transaction_id: "",
}

/**
 * An Other Payment needs its provider and Trx ID, and `paid` (the taka taken, on `paid_amount`)
 * more than 0. Leave `paid` out where the amount is at least 1 anyway.
 */
export function checkOtherPayment(
  ctx: z.RefinementCtx,
  values: PaymentMethodValues,
  paid?: number
) {
  if (values.payment_method !== PaymentMethod.Other) {
    return
  }
  if (values.payment_provider === "") {
    ctx.addIssue({
      code: "custom",
      path: ["payment_provider"],
      message: "Select the provider.",
    })
  }
  if (values.transaction_id.trim() === "") {
    ctx.addIssue({
      code: "custom",
      path: ["transaction_id"],
      message: "Enter the transaction id.",
    })
  }
  if (paid === 0) {
    ctx.addIssue({
      code: "custom",
      path: ["paid_amount"],
      message: "Enter the amount paid by Other Payment.",
    })
  }
}

/** Name and age are required only for a new patient; checked in `invoiceSchema`. */
export const newPatientSchema = z.object({
  title: optionalEnum(PatientTitle),
  name: text(255),
  age_years: wholeNumber(0, 150).optional(),
  age_months: wholeNumber(0, 11).optional(),
  age_days: wholeNumber(0, 31).optional(),
  date_of_birth: plainDate,
  gender: optionalEnum(Gender),
  marital_status: optionalEnum(MaritalStatus),
  blood_group: optionalEnum(BloodGroup),
  phone,
  address: text(1000),
  national_id: text(30),
})

export type NewPatientValues = z.infer<typeof newPatientSchema>

export const emptyNewPatient: NewPatientValues = {
  title: "",
  name: "",
  date_of_birth: "",
  gender: "",
  marital_status: "",
  blood_group: "",
  phone: "",
  address: "",
  national_id: "",
}

/** A found patient, shown read-only in the form. */
export function patientFormValues(patient: Patient): NewPatientValues {
  return {
    title: patient.title ?? "",
    name: patient.name,
    age_years: patient.age_years ?? undefined,
    age_months: patient.age_months ?? undefined,
    age_days: patient.age_days ?? undefined,
    date_of_birth: patient.date_of_birth ?? "",
    gender: patient.gender ?? "",
    marital_status: patient.marital_status ?? "",
    blood_group: patient.blood_group ?? "",
    phone: patient.phone ?? "",
    address: patient.address ?? "",
    national_id: patient.national_id ?? "",
  }
}

/**
 * One bill line. The quantity is not entered: a test is billed as 1, a needle or tube line (put on
 * by Add Vacuette) as many as its tests need (see `billedLines`).
 */
export const testLineSchema = z.object({
  /** Unset on a row with no test picked; such a row is ignored. */
  test_item_id: id("Select a test.").optional(),
  /** The looked-up item, for display (department, rate, test type) only; never sent. */
  item: z.custom<TestItem>().optional(),
  /** Set on needle and tube lines only, from Add Vacuette. */
  quantity: z.number().int().positive().optional(),
  /** Exam lines only: Normal (also when unset) or Urgent. Other lines ignore it. */
  delivery_status: z.enum(DeliveryStatus).optional(),
})

export type TestLineValues = z.infer<typeof testLineSchema>

/**
 * Picking a test on the last row adds the next row, so a row without a picked test is normal: it
 * is ignored (even with text typed in it) and only picked tests are sent. The bill needs at least
 * one test.
 */
export const testLinesSchema = z
  .array(testLineSchema)
  .superRefine((lines, ctx) => {
    if (lines.every((line) => line.test_item_id === undefined)) {
      ctx.addIssue({
        code: "custom",
        path: [0, "test_item_id"],
        message: "Add at least one test.",
      })
    }
  })

/** Counter amounts are typed in whole taka: the payable always is (it is rounded to 10 taka). */
export const MAX_TAKA = 100_000_000

/**
 * `datetime-local` value read as Asia/Dhaka time; required, today or later (the server checks
 * the same).
 */
const FIVE_MINUTES = 5 * 60_000
const DELIVERY_LEAD = 8 * 60 * 60_000

/**
 * Where a new bill's delivery starts (`YYYY-MM-DDTHH:mm`, Dhaka): today, at the time 8 hours
 * from now, rounded up to the time list's 5-minute steps. A stopgap until the real rule.
 */
export function defaultDeliveryAt(now = Date.now()): string {
  const later = new TZDate(
    Math.ceil((now + DELIVERY_LEAD) / FIVE_MINUTES) * FIVE_MINUTES,
    APP_TIMEZONE
  )
  return `${todayIsoDate()}T${format(later, "HH:mm")}`
}

export const deliveryAt = z.string().superRefine((value, ctx) => {
  if (localDateTimeToIso(value) === null) {
    ctx.addIssue({
      code: "custom",
      message: "Enter the delivery date and time.",
    })
  } else if (value.slice(0, 10) < todayIsoDate()) {
    ctx.addIssue({ code: "custom", message: "Can't be before today." })
  }
})

/** Who sent the patient (any bill form); checked by `checkReferral`. */
export const referralSchema = z.object({
  is_self_referral: z.boolean(),
  doctor_id: id("Select a doctor.").optional(),
  second_doctor_id: id("Select a doctor.").optional(),
  /** The marketing staff member who brought the patient; optional. */
  referred_by_staff_id: id("Select a staff member.").optional(),
})

export type ReferralValues = z.infer<typeof referralSchema>

/** A referring doctor unless Self, and a second doctor other than the first. */
export function checkReferral(ctx: z.RefinementCtx, referral: ReferralValues) {
  if (!referral.is_self_referral && referral.doctor_id === undefined) {
    ctx.addIssue({
      code: "custom",
      path: ["referral", "doctor_id"],
      message: "Select the referring doctor, or press Self.",
    })
  }
  if (
    referral.second_doctor_id !== undefined &&
    !referral.is_self_referral &&
    referral.second_doctor_id === referral.doctor_id
  ) {
    ctx.addIssue({
      code: "custom",
      path: ["referral", "second_doctor_id"],
      message: "Must differ from the referring doctor.",
    })
  }
}

/** A new patient (no `patient_id` found) needs a name, and an age or a date of birth. */
export function checkNewPatient(
  ctx: z.RefinementCtx,
  values: { patient_id?: number; patient: NewPatientValues }
) {
  if (values.patient_id !== undefined) {
    return
  }
  if (values.patient.name === "") {
    ctx.addIssue({
      code: "custom",
      path: ["patient", "name"],
      message: "Enter the patient's name.",
    })
  }
  if (
    values.patient.age_years === undefined &&
    values.patient.date_of_birth === ""
  ) {
    ctx.addIssue({
      code: "custom",
      path: ["patient", "age_years"],
      message: "Enter the age or the date of birth.",
    })
  }
}

/**
 * The prescription photos taken with Capture Prescription, in the order taken: at most
 * `MAX_PRESCRIPTION_PHOTOS`, each a JPEG, PNG or WebP of at most 5 MB. The server checks them
 * again and answers `VALIDATION_FAILED` on `documents` or `documents.{index}`.
 */
export const prescriptionPhotosSchema = z
  .array(
    z
      .custom<File>((value) => value instanceof File, "Not a photo.")
      .refine(
        (file) => PRESCRIPTION_PHOTO_TYPES.includes(file.type),
        "The photo must be a JPEG, PNG or WebP image."
      )
      .refine(
        (file) => file.size <= MAX_PRESCRIPTION_PHOTO_BYTES,
        "The photo must be at most 5 MB."
      )
  )
  .max(MAX_PRESCRIPTION_PHOTOS, `At most ${MAX_PRESCRIPTION_PHOTOS} photos.`)

export const invoiceSchema = z
  .object({
    /** A vendor invoice no typed by staff; "" lets the server number the bill. */
    invoice_no: text(30).regex(/^[A-Za-z0-9]*$/, "Letters and digits only."),
    /** Set when the phone lookup found the patient. */
    patient_id: z.number().int().positive().optional(),
    patient: newPatientSchema,
    items: testLinesSchema,
    referral: referralSchema,
    patient_type: z.enum(PatientType, { error: "Select the patient type." }),
    /**
     * Shown only for the patient types that use them (from `GET /api/billing/patient-types`)
     * and cleared when the type changes. Which are required is checked by the server, which
     * answers on the field.
     */
    hn_card_no: text(50),
    discount_policy_id: id("Select a discount.").optional(),
    /**
     * The record a policy with a reference is given for (a staff account, or an entry of
     * a Marketing > Discount Beneficiaries list), picked by code or name. The server checks it again.
     */
    discount_reference_id: z.number().int().positive().optional(),
    /**
     * A custom policy's discount (Requested Discount, also used for VIPs): Discount (Amt) in
     * taka or Discount (%), each with up to two decimals. Only the one typed last
     * (`custom_discount_by`) is sent; the other is filled from the server's quote.
     */
    custom_discount_amount: z.number().min(0).max(MAX_TAKA).optional(),
    custom_discount_percent: z
      .number()
      .min(0)
      .max(100, "Can't be more than 100%.")
      .optional(),
    custom_discount_by: z.enum(["amount", "percent"]).optional(),
    /** A free-text note on the bill. */
    remarks: text(1000),
    delivery_at: deliveryAt,
    ...paymentMethodShape,
    /**
     * Taka the patient pays now; follows the payable until edited. Sent in paisa; the rest stays
     * due. An Other Payment must pay something.
     */
    paid_amount: wholeNumber(0, MAX_TAKA),
    /** Taka handed over, only to show the change; never sent. */
    given_amount: wholeNumber(0, MAX_TAKA).optional(),
    /**
     * Fields the modules that open a record from the bill ask for (a Blood Bank process item:
     * `care_type`), rendered by that module. Validated by the server, which answers on
     * `test_type_details.*`.
     */
    test_type_details: z.record(z.string(), z.string().optional()),
    /**
     * The photos of the prescription, taken with Capture Prescription, in the order taken: at
     * most `MAX_PRESCRIPTION_PHOTOS`, each a JPEG, PNG or WebP of at most 5 MB. Every bill needs
     * one, but saving without it opens a warning dialog instead of a field error, so an empty
     * list passes here. The server checks them again and answers `VALIDATION_FAILED` on
     * `documents` or `documents.{index}`.
     */
    documents: prescriptionPhotosSchema,
  })
  .superRefine((values, ctx) => {
    checkNewPatient(ctx, values)
    checkOtherPayment(ctx, values, values.paid_amount)
    checkReferral(ctx, values.referral)

    flagDuplicates(
      ctx,
      values.items,
      ["items"],
      "test_item_id",
      "This test is already listed."
    )
  })

export type InvoiceValues = z.infer<typeof invoiceSchema>

/** A new bill shows this many test rows, and keeps at least this many. */
export const INVOICE_TEST_ROWS = 8

export const emptyInvoiceValues: InvoiceValues = {
  invoice_no: "",
  patient: emptyNewPatient,
  items: Array.from({ length: INVOICE_TEST_ROWS }, () => ({})),
  referral: { is_self_referral: false },
  patient_type: PatientType.General,
  hn_card_no: "",
  remarks: "",
  delivery_at: "",
  ...emptyPaymentMethod,
  paid_amount: undefined as unknown as number,
  test_type_details: {},
  documents: [],
}

/**
 * The distinct test types whose module opens a record from the bill (a test type with at least
 * one `opens_record` item), in the order they first appear. A bill may mix test types; each such
 * module (Blood Bank) adds its own fields and record. Charges alone (a Blood Bank bed charge,
 * the additional donor charge) open nothing.
 */
export function recordTestTypes(
  lines: readonly Partial<TestLineValues>[]
): TestType[] {
  return [
    ...new Set(
      lines.flatMap((line) =>
        line.item?.opens_record ? [line.item.test_type] : []
      )
    ),
  ]
}
