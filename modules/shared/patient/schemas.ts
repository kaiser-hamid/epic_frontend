import { z } from "zod"

import {
  optionalEnum,
  phone,
  plainDate,
  text,
  wholeNumber,
} from "@/lib/form-schemas"
import {
  BloodGroup,
  Gender,
  MaritalStatus,
  PatientTitle,
} from "@/modules/shared/patient/enums"
import type { Patient } from "@/modules/shared/patient/types"

/**
 * Patient Demography's edit form: the patient's details as registration takes them (field paths
 * equal the request body). The name is required, and the age or the date of birth.
 */
export const patientDetailsSchema = z
  .object({
    title: optionalEnum(PatientTitle),
    name: text(255).min(1, "Enter the name."),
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
  .superRefine((values, ctx) => {
    if (values.age_years === undefined && values.date_of_birth === "") {
      ctx.addIssue({
        code: "custom",
        path: ["age_years"],
        message: "Enter the age or the date of birth.",
      })
    }
  })

export type PatientDetailsValues = z.infer<typeof patientDetailsSchema>

/** The form as the patient stands now. */
export function patientDetailsValues(patient: Patient): PatientDetailsValues {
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
