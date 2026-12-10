/** Text for Configuration > Consumables error codes. Keys must match the backend `errorCode()` values. */
export const consumableErrorMessages: Partial<Record<string, string>> = {
  SERVICE_CHARGES_DEPARTMENT_MISSING:
    "The Service Charges department is missing or inactive. Activate it under Departments first.",
  EXAM_CODES_EXHAUSTED:
    "This type has no free code left. Tick “Use a reserved code” and pick one.",
}
