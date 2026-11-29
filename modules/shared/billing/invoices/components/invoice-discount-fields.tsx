"use client"

import { Controller, useFormContext, useWatch } from "react-hook-form"

import { TextControl } from "@/components/form-controls"
import { RequiredMark } from "@/components/required-mark"
import { Field, FieldError, FieldLabel } from "@/components/ui/field"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  PatientTypeField,
  type PatientType,
} from "@/modules/shared/billing/enums"
import { DiscountReferenceFields } from "@/modules/shared/billing/invoices/components/invoice-discount-reference-fields"
import {
  DoctorFields,
  StaffFields,
} from "@/modules/shared/billing/invoices/components/invoice-referral-fields"
import { usePatientTypes } from "@/modules/shared/billing/invoices/queries"
import type { InvoiceValues } from "@/modules/shared/billing/invoices/schemas"

const NO_DISCOUNT = "__none__"

/**
 * Patient type ("General Patient" until another is chosen), the fields that type needs, and at
 * most one of the type's discount policies. Each type needs its own fields, all required: HN Card
 * the card number; Staff/Family/Relatives the staff member whose discount it is; Doctors the
 * doctor; Corporate the corporate and the patient ID; Director, Sister Concern and Vendors the
 * one from their list. Changing the type clears its fields and the policy, which belong to one
 * type. The discount itself is calculated by the server.
 */
export function InvoiceDiscountFields() {
  const { control, setValue, clearErrors } = useFormContext<InvoiceValues>()
  const patientTypes = usePatientTypes()
  const patientType = useWatch({ control, name: "patient_type" })
  const selected = patientTypes.data?.find((type) => type.value === patientType)
  const policies = selected?.discount_policies ?? []
  const labels = new Map(
    selected?.fields.map((field) => [field.field, field.label])
  )

  function changeType(next: PatientType) {
    setValue("patient_type", next)
    setValue("discount_policy_id", undefined)
    setValue("hn_card_no", "")
    setValue("discount_reference_code", "")
    setValue("corporate_patient_id", "")
    setValue("discount_employee_id", undefined)
    setValue("discount_doctor_id", undefined)
    clearErrors([
      "discount_policy_id",
      "hn_card_no",
      "discount_reference_code",
      "corporate_patient_id",
      "discount_employee_id",
      "discount_doctor_id",
    ])
  }

  const referenceLabel = labels.get(PatientTypeField.DiscountReference)
  const employeeLabel = labels.get(PatientTypeField.DiscountEmployee)
  const doctorLabel = labels.get(PatientTypeField.DiscountDoctor)

  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Controller
          name="patient_type"
          control={control}
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor={field.name}>
                Patient type
                <RequiredMark />
              </FieldLabel>
              <Select
                value={field.value}
                onValueChange={(next) => changeType(next as PatientType)}
                disabled={patientTypes.isPending}
              >
                <SelectTrigger
                  id={field.name}
                  aria-invalid={fieldState.invalid}
                  onBlur={field.onBlur}
                >
                  <SelectValue placeholder="Select" />
                </SelectTrigger>
                <SelectContent>
                  {(patientTypes.data ?? []).map((type) => (
                    <SelectItem key={type.value} value={type.value}>
                      {type.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FieldError errors={[fieldState.error]} />
            </Field>
          )}
        />

        <Controller
          name="discount_policy_id"
          control={control}
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor={field.name}>Discount</FieldLabel>
              <Select
                value={
                  field.value === undefined ? NO_DISCOUNT : String(field.value)
                }
                onValueChange={(next) =>
                  field.onChange(
                    next === NO_DISCOUNT ? undefined : Number(next)
                  )
                }
                disabled={policies.length === 0}
              >
                <SelectTrigger
                  id={field.name}
                  aria-invalid={fieldState.invalid}
                  onBlur={field.onBlur}
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={NO_DISCOUNT}>No discount</SelectItem>
                  {policies.map((policy) => (
                    <SelectItem key={policy.id} value={String(policy.id)}>
                      {policy.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FieldError errors={[fieldState.error]} />
            </Field>
          )}
        />

        {labels.has(PatientTypeField.HnCardNo) ? (
          <TextControl
            name="hn_card_no"
            label={labels.get(PatientTypeField.HnCardNo) ?? "Card Number"}
            required
          />
        ) : null}
      </div>

      {/* Remounting (key) clears a picker's typed code and name when the type changes. */}
      {referenceLabel ? (
        <DiscountReferenceFields
          key={patientType}
          patientType={patientType}
          label={referenceLabel}
        />
      ) : null}
      {labels.has(PatientTypeField.CorporatePatientId) ? (
        <TextControl
          name="corporate_patient_id"
          label={
            labels.get(PatientTypeField.CorporatePatientId) ?? "Patient ID"
          }
          required
          className="sm:max-w-xs"
        />
      ) : null}
      {employeeLabel ? (
        <StaffFields
          key={patientType}
          name="discount_employee_id"
          title={employeeLabel}
          required
          asReference
        />
      ) : null}
      {doctorLabel ? (
        <DoctorFields
          key={patientType}
          name="discount_doctor_id"
          title={doctorLabel}
          required
          asReference
        />
      ) : null}
    </div>
  )
}
