import { z } from "zod"

import { ageFromDob } from "@/lib/age-dob"
import {
  MOBILE_NUMBER,
  MOBILE_NUMBER_MESSAGE,
  optionalEnum,
  plainDate,
  text,
} from "@/lib/form-schemas"
import type {
  CheckupCompany,
  CheckupGroup,
  CorporateEmployee,
} from "@/modules/shared/billing/corporate-checkups/types"
import { checkupCorporateScopeLabels } from "@/modules/shared/billing/enums"
import type { MarketingList } from "@/modules/shared/billing/discount-references/lists"
import type { DiscountReferenceValues } from "@/modules/shared/billing/discount-references/schemas"
import {
  examsKey,
  healthPackageSchema,
} from "@/modules/shared/billing/health-packages/schemas"
import { TestItemKind } from "@/modules/shared/test-catalog/enums"
import { BloodGroup, Gender } from "@/modules/shared/patient/enums"

/**
 * The company form on Marketing > Corporate Checkups: a corporates list entry (same fields and
 * payload as Discount Beneficiaries > Corporates) whose scope must keep the checkup.
 */
export const checkupCompanyList: MarketingList = {
  slug: "corporates",
  label: "Corporate Checkups",
  noun: "company",
  kinds: null,
  scopes: checkupCorporateScopeLabels,
}

/** The company form's values for a saved company. */
export function checkupCompanyValues(
  record: CheckupCompany
): DiscountReferenceValues {
  return {
    name: record.name,
    kind: "",
    scope: record.scope.value,
    address: record.address ?? "",
    phone: record.phone ?? "",
    is_active: record.is_active,
  }
}

/**
 * A company's exam group: a health package without its gender (a group is assigned to employees
 * by Marketing, whoever they are). The price is what the company is billed per employee.
 */
export const checkupGroupSchema = healthPackageSchema
  .omit({ gender: true })
  .extend({ name: text(150).min(1, "Enter the group name.") })

export type CheckupGroupValues = z.input<typeof checkupGroupSchema>

export type CheckupGroupOutput = z.output<typeof checkupGroupSchema>

export const emptyCheckupGroup: CheckupGroupValues = {
  name: "",
  exams: [],
  vacuette: [],
  vacuette_for: "",
  package_price: undefined as unknown as number,
  delivery_hours: 24,
  is_active: true,
}

/** The edit form's values for a saved group: its exams, then its needle and tubes. */
export function checkupGroupValues(record: CheckupGroup): CheckupGroupOutput {
  const isVacuette = (line: CheckupGroup["items"][number]) =>
    line.kind === TestItemKind.Consumable
  const exams = record.items.filter((line) => !isVacuette(line))

  return {
    name: record.name,
    exams,
    vacuette: record.items.filter(isVacuette),
    vacuette_for: examsKey(exams),
    package_price: record.package_price / 100,
    delivery_hours: record.delivery_hours,
    is_active: record.is_active,
  }
}

/**
 * An employee on a company's checkup list. Name, employee ID, phone, gender, age, designation and
 * exam group are required. Age and date of birth fill each other (`age-dob.ts`), so the date of
 * birth is always sent; the backend counts the age from it. `group_id` is the picked group's id
 * as text ("" when none).
 */
export const corporateEmployeeSchema = z
  .object({
    employee_code: text(50).min(1, "Enter the employee ID."),
    name: text(255).min(1, "Enter the name."),
    phone: z.string().trim().regex(MOBILE_NUMBER, MOBILE_NUMBER_MESSAGE),
    gender: optionalEnum(Gender).refine(
      (value) => value !== "",
      "Select the gender."
    ),
    age_years: z
      .number()
      .int("Enter a whole number.")
      .min(0)
      .max(150, "At most 150.")
      .optional(),
    date_of_birth: plainDate,
    designation: text(150).min(1, "Enter the designation."),
    group_id: z.string().min(1, "Select the exam group."),
    blood_group: optionalEnum(BloodGroup),
    national_id: text(30),
    is_active: z.boolean(),
  })
  .superRefine((values, context) => {
    if (values.age_years === undefined && values.date_of_birth === "") {
      context.addIssue({
        code: "custom",
        path: ["age_years"],
        message: "Enter the age or date of birth.",
      })
    }
  })

export type CorporateEmployeeValues = z.input<typeof corporateEmployeeSchema>

export const emptyCorporateEmployee: CorporateEmployeeValues = {
  employee_code: "",
  name: "",
  phone: "",
  gender: "",
  age_years: undefined,
  date_of_birth: "",
  designation: "",
  group_id: "",
  blood_group: "",
  national_id: "",
  is_active: true,
}

/** The edit form's values for a saved employee. */
export function corporateEmployeeValues(
  record: CorporateEmployee
): CorporateEmployeeValues {
  return {
    employee_code: record.employee_code,
    name: record.name,
    phone: record.phone,
    gender: record.gender,
    age_years:
      ageFromDob(record.date_of_birth)?.years ?? record.age_years ?? undefined,
    date_of_birth: record.date_of_birth,
    designation: record.designation,
    group_id: String(record.group.id),
    blood_group: record.blood_group ?? "",
    national_id: record.national_id ?? "",
    is_active: record.is_active,
  }
}

/** Backend field → form field (`corporate_checkup_group_id` is the group select). */
export function corporateEmployeeFormField(
  serverField: string
): keyof CorporateEmployeeValues {
  return serverField === "corporate_checkup_group_id"
    ? "group_id"
    : (serverField as keyof CorporateEmployeeValues)
}
