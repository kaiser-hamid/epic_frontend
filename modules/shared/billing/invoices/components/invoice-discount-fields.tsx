"use client"

import { useEffect, useState } from "react"
import {
  Controller,
  useController,
  useFormContext,
  useWatch,
} from "react-hook-form"

import { AutocompleteInput } from "@/components/autocomplete-input"
import { focusNextField } from "@/components/form"
import { TextControl } from "@/components/form-controls"
import { DecimalInput } from "@/components/number-input"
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
import {
  billOptionsDependentRowClass,
  billOptionsLayout,
} from "@/modules/shared/billing/invoices/components/bill-options-layout"
import { useInvoiceFormQuote } from "@/modules/shared/billing/invoices/components/invoice-totals"
import {
  useDiscountReferenceLookup,
  usePatientTypes,
} from "@/modules/shared/billing/invoices/queries"
import {
  MAX_TAKA,
  type InvoiceValues,
} from "@/modules/shared/billing/invoices/schemas"
import type {
  DiscountReference,
  DiscountPolicy,
  PatientTypeOption,
} from "@/modules/shared/billing/invoices/types"

const NO_DISCOUNT = "__none__"

/** The General Patient policy's code: the discount a General bill starts with. */
const GENERAL_POLICY_CODE = "GENERAL"

/** The policy a patient type starts with: General Patient under General, none under the others. */
function defaultPolicyId(
  type: PatientTypeOption | undefined
): number | undefined {
  return type?.discount_policies.find(
    (option) => option.code === GENERAL_POLICY_CODE
  )?.id
}

/** The policy's fields, cleared whenever the patient type or the policy changes. */
const POLICY_FIELDS = [
  "discount_reference_id",
  "custom_discount_amount",
  "custom_discount_percent",
  "custom_discount_by",
] as const

/**
 * Patient type ("General Patient" until another is chosen; disabled types show greyed out), the
 * fields that type needs (HN Card: the card number), and one of the type's discount policies:
 * required whenever the type offers any (the server answers on `discount_policy_id`), General
 * Patient picked on a General bill (on load, after a reset, and when General is chosen again).
 * A type offering none is billed with No discount. A policy with a reference asks who it is given for (a staff member, or an
 * entry of a Marketing > Discount Beneficiaries list), searched by code or name; a custom policy asks for Discount (Amt) or Discount (%). The reference's labels are short (Code, Name), the detail in the placeholder (Type employee code). A policy that
 * needs approval saves the bill with the discount pending. Changing the type or the policy clears
 * their fields. The discount itself is calculated by the server.
 */
export function InvoiceDiscountFields() {
  const { control, setValue, clearErrors } = useFormContext<InvoiceValues>()
  const patientTypes = usePatientTypes()
  const [patientType, policyId] = useWatch({
    control,
    name: ["patient_type", "discount_policy_id"],
  })
  const selected = patientTypes.data?.find((type) => type.value === patientType)
  const policies = selected?.discount_policies ?? []
  const policy = policies.find((option) => option.id === policyId)
  const labels = new Map(
    selected?.fields.map((field) => [field.field, field.label])
  )

  function clearPolicyFields() {
    setValue("discount_reference_id", undefined)
    setValue("custom_discount_amount", undefined)
    setValue("custom_discount_percent", undefined)
    setValue("custom_discount_by", undefined)
    clearErrors([...POLICY_FIELDS])
  }

  const startingPolicyId = defaultPolicyId(selected)

  useEffect(() => {
    if (policyId === undefined && startingPolicyId !== undefined) {
      setValue("discount_policy_id", startingPolicyId)
    }
  }, [policyId, startingPolicyId, setValue])

  function changeType(next: PatientType) {
    setValue("patient_type", next)
    setValue(
      "discount_policy_id",
      defaultPolicyId(patientTypes.data?.find((type) => type.value === next))
    )
    setValue("hn_card_no", "")
    clearErrors(["discount_policy_id", "hn_card_no"])
    clearPolicyFields()
  }

  return (
    // Fields of the section's `billOptionsGridClass` grid: the type and the policy on the first
    // line, what they need (card number, the reference's code and name, or the custom amount and
    // percent) on the next, a line kept even when empty.
    <>
      <Controller
        name="patient_type"
        control={control}
        render={({ field, fieldState }) => (
          <Field
            data-invalid={fieldState.invalid}
            className={billOptionsLayout.field}
          >
            <FieldLabel
              htmlFor={field.name}
              className={billOptionsLayout.label}
            >
              Patient type
            </FieldLabel>
            <div className={billOptionsLayout.body}>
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
                    <SelectItem
                      key={type.value}
                      value={type.value}
                      disabled={!type.is_active}
                    >
                      {type.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <FieldError
              errors={[fieldState.error]}
              className={billOptionsLayout.body}
            />
          </Field>
        )}
      />

      <Controller
        name="discount_policy_id"
        control={control}
        render={({ field, fieldState }) => (
          <Field
            data-invalid={fieldState.invalid}
            className={billOptionsLayout.field}
          >
            <FieldLabel
              htmlFor={field.name}
              className={billOptionsLayout.label}
            >
              Discount
            </FieldLabel>
            <div className={billOptionsLayout.body}>
              <Select
                value={
                  field.value !== undefined
                    ? String(field.value)
                    : policies.length > 0
                      ? ""
                      : NO_DISCOUNT
                }
                onValueChange={(next) => {
                  field.onChange(
                    next === NO_DISCOUNT ? undefined : Number(next)
                  )
                  clearPolicyFields()
                }}
                disabled={policies.length === 0}
              >
                <SelectTrigger
                  id={field.name}
                  aria-invalid={fieldState.invalid}
                  onBlur={field.onBlur}
                >
                  <SelectValue placeholder="Select" />
                </SelectTrigger>
                <SelectContent>
                  {policies.length === 0 ? (
                    <SelectItem value={NO_DISCOUNT}>No discount</SelectItem>
                  ) : null}
                  {policies.map((option) => (
                    <SelectItem key={option.id} value={String(option.id)}>
                      {option.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <FieldError
              errors={[fieldState.error]}
              className={billOptionsLayout.body}
            />
          </Field>
        )}
      />

      <div className={billOptionsDependentRowClass}>
        {labels.has(PatientTypeField.HnCardNo) ? (
          <TextControl
            name="hn_card_no"
            label={labels.get(PatientTypeField.HnCardNo) ?? "Card Number"}
            placeholder={typeHint(
              labels.get(PatientTypeField.HnCardNo) ?? "Card Number"
            )}
            labelPosition="start"
          />
        ) : null}

        {/* Remounting (key) drops a picked name when the policy changes. */}
        {policy?.reference ? (
          <DiscountReferenceFields key={policy.id} policy={policy} />
        ) : null}
        {policy?.is_custom ? <CustomDiscountFields key={policy.id} /> : null}
      </div>
    </>
  )
}

const REFERENCE = "discount_reference_id"

/**
 * A discount field's short label ("Code", "Name") leaves the detail to its placeholder:
 * "Employee Code" → "Type employee code". A lookup, which searches on Enter, says so:
 * "Type employee code and press Enter".
 */
function typeHint(label: string, { lookup = false } = {}): string {
  return `Type ${label.toLowerCase()}${lookup ? " and press Enter" : ""}`
}

/**
 * Who the picked policy's discount is given for (Employee Code / Name, Lab Code / Name, Doctor /
 * Ward Code / Name). Like the marketing employee, code and name both search: Enter in either looks
 * up the typed text and picking fills both. The picked record's id is sent; editing either field
 * drops it. The server checks it again on save.
 */
function DiscountReferenceFields({ policy }: { policy: DiscountPolicy }) {
  const { control } = useFormContext<InvoiceValues>()
  const {
    field: { ref, onChange, onBlur },
    fieldState,
  } = useController({ control, name: REFERENCE })
  const [picked, setPicked] = useState<DiscountReference | null>(null)
  const [code, setCode] = useState("")
  const [referenceName, setReferenceName] = useState("")
  // Code and name share one search: Enter in either runs it for that field's text.
  const [search, setSearch] = useState("")
  const lookup = useDiscountReferenceLookup(policy.id, search)
  // The full labels (Employee Code / Name) are the inputs' placeholders and accessible names.
  const codeLabel = policy.reference?.code_label ?? "Code"
  const nameLabel = policy.reference?.name_label ?? "Name"
  const nameId = `${REFERENCE}.name`

  const listProps = {
    onSearch: (term: string) =>
      term === search ? void lookup.refetch() : setSearch(term),
    items: lookup.data,
    loading: lookup.isFetching && !lookup.data,
    error: lookup.isError,
    picked: picked !== null,
    getKey: (reference: DiscountReference) => String(reference.id),
    renderItem: (reference: DiscountReference) => (
      <span>
        <span className="font-medium">{reference.code}</span> · {reference.name}
      </span>
    ),
    listClassName: "w-80",
    onSelect: pick,
  }

  function edit(next: { code: string; name: string }) {
    setCode(next.code)
    setReferenceName(next.name)
    if (picked) {
      setPicked(null)
      onChange(undefined)
    }
  }

  function pick(reference: DiscountReference) {
    setPicked(reference)
    setCode(reference.code)
    setReferenceName(reference.name)
    onChange(reference.id)
    const input = document.getElementById(nameId)
    if (input) {
      focusNextField(input)
    }
  }

  return (
    <>
      <Field
        data-invalid={fieldState.invalid}
        className={billOptionsLayout.field}
      >
        <FieldLabel htmlFor={REFERENCE} className={billOptionsLayout.label}>
          Code
        </FieldLabel>
        <div className={billOptionsLayout.body}>
          <AutocompleteInput
            {...listProps}
            id={REFERENCE}
            ref={ref}
            aria-label={codeLabel}
            placeholder={typeHint(codeLabel, { lookup: true })}
            value={code}
            onValueChange={(text) =>
              edit({ code: text, name: picked ? "" : referenceName })
            }
            onBlur={onBlur}
            aria-invalid={fieldState.invalid}
          />
        </div>
        <FieldError
          errors={[fieldState.error]}
          className={billOptionsLayout.body}
        />
      </Field>
      <Field className={billOptionsLayout.field}>
        <FieldLabel htmlFor={nameId} className={billOptionsLayout.label}>
          Name
        </FieldLabel>
        <div className={billOptionsLayout.body}>
          <AutocompleteInput
            {...listProps}
            id={nameId}
            aria-label={nameLabel}
            placeholder={typeHint(nameLabel, { lookup: true })}
            value={referenceName}
            onValueChange={(text) =>
              edit({ code: picked ? "" : code, name: text })
            }
            aria-invalid={fieldState.invalid}
          />
        </div>
      </Field>
    </>
  )
}

/**
 * Discount (Amt) in taka and Discount (%), for a custom policy. Typing in one sends it to the
 * quote; the server's answer fills the other. It covers every test line (not urgent delivery or
 * consumables), and the payable is then floored to 10 taka.
 */
function CustomDiscountFields() {
  const { control, setValue } = useFormContext<InvoiceValues>()
  const { shown } = useInvoiceFormQuote()
  const [by, amount, percent] = useWatch({
    control,
    name: [
      "custom_discount_by",
      "custom_discount_amount",
      "custom_discount_percent",
    ],
  })
  const answer = shown?.custom_discount ?? null

  // Fill the field not typed, once the quote answers for the one typed.
  useEffect(() => {
    if (answer === null) {
      return
    }
    if (
      by === "amount" &&
      amount !== undefined &&
      answer.amount === Math.round(amount * 100) &&
      percent !== answer.percent
    ) {
      setValue("custom_discount_percent", answer.percent)
    }
    if (
      by === "percent" &&
      percent !== undefined &&
      answer.percent === percent &&
      amount !== answer.amount / 100
    ) {
      setValue("custom_discount_amount", answer.amount / 100)
    }
  }, [answer, by, amount, percent, setValue])

  return (
    <>
      <Controller
        name="custom_discount_amount"
        control={control}
        render={({ field, fieldState }) => (
          <Field
            data-invalid={fieldState.invalid}
            className={billOptionsLayout.field}
          >
            <FieldLabel
              htmlFor={field.name}
              className={billOptionsLayout.label}
            >
              Discount (Amt)
            </FieldLabel>
            <div className={billOptionsLayout.body}>
              <DecimalInput
                id={field.name}
                ref={field.ref}
                value={field.value}
                onChange={(next) => {
                  field.onChange(next)
                  setValue("custom_discount_by", "amount")
                }}
                onBlur={field.onBlur}
                max={MAX_TAKA}
                aria-invalid={fieldState.invalid}
              />
            </div>
            <FieldError
              errors={[fieldState.error]}
              className={billOptionsLayout.body}
            />
          </Field>
        )}
      />
      <Controller
        name="custom_discount_percent"
        control={control}
        render={({ field, fieldState }) => (
          <Field
            data-invalid={fieldState.invalid}
            className={billOptionsLayout.field}
          >
            <FieldLabel
              htmlFor={field.name}
              className={billOptionsLayout.label}
            >
              Discount (%)
            </FieldLabel>
            <div className={billOptionsLayout.body}>
              <DecimalInput
                id={field.name}
                ref={field.ref}
                value={field.value}
                onChange={(next) => {
                  field.onChange(next)
                  setValue("custom_discount_by", "percent")
                }}
                onBlur={field.onBlur}
                max={100}
                aria-invalid={fieldState.invalid}
              />
            </div>
            <FieldError
              errors={[fieldState.error]}
              className={billOptionsLayout.body}
            />
          </Field>
        )}
      />
    </>
  )
}
