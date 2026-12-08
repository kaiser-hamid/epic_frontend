import { z } from "zod"

import { optionalEnum, text } from "@/lib/form-schemas"
import { DepartmentKind, TestType } from "@/modules/shared/test-catalog/enums"
import type { Department } from "@/modules/shared/test-catalog/departments/types"

/** Letters and digits, then also `-`, `_` or `.` (`HAEM`, `BB-CHRG`). Mirrors the backend rule. */
export const DEPARTMENT_CODE = /^[A-Za-z0-9][A-Za-z0-9\-_.]*$/

/** Two letters (`BC`), the start of the department's exam codes. Mirrors the backend rule. */
export const NUMBERING_CODE = /^[A-Za-z]{2}$/

/**
 * A department of the test catalog. The code and numbering code are typed on add and never
 * change; the backend refuses a taken one, and a new test type or kind once the department has test items.
 */
export const departmentSchema = z.object({
  code: text(20)
    .min(1, "Enter the code.")
    .regex(DEPARTMENT_CODE, "Use letters, digits, -, _ or ."),
  numbering_code: text(2).regex(NUMBERING_CODE, "Use two letters."),
  name: text(100).min(1, "Enter the name."),
  test_type: optionalEnum(TestType).refine(
    (value) => value !== "",
    "Select the test type."
  ),
  kind: z.enum(DepartmentKind),
  is_active: z.boolean(),
})

/** The form state (`test_type` "" until chosen); `DepartmentOutput` is what a valid form submits. */
export type DepartmentValues = z.input<typeof departmentSchema>

export type DepartmentOutput = z.output<typeof departmentSchema>

export const emptyDepartment: DepartmentValues = {
  code: "",
  numbering_code: "",
  name: "",
  test_type: "",
  kind: DepartmentKind.Process,
  is_active: true,
}

/** The edit form's values for a saved department. */
export function departmentValues(department: Department): DepartmentOutput {
  return {
    code: department.code,
    numbering_code: department.numbering_code,
    name: department.name,
    test_type: department.test_type,
    kind: department.kind,
    is_active: department.is_active,
  }
}
