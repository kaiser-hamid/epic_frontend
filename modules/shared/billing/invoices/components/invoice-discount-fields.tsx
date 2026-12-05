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
import { ReadonlyInput } from "@/components/readonly-input"
import { RequiredMark } from "@/components/required-mark"
import { Field, FieldError, FieldLabel } from "@/components/ui/field"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { hasErrorCode } from "@/lib/api-error"
import {
  PatientTypeField,
  type PatientType,
} from "@/modules/shared/billing/enums"
import { useInvoiceFormQuote } from "@/modules/shared/billing/invoices/components/invoice-totals"
import { InvoiceErrorCode } from "@/modules/shared/billing/invoices/error-messages"
import {
  useDiscountMemberLookup,
  usePatientTypes,
} from "@/modules/shared/billing/invoices/queries"
import {
  MAX_TAKA,
  type InvoiceValues,
} from "@/modules/shared/billing/invoices/schemas"
import type {
  DiscountMember,
  DiscountPolicy,
} from "@/modules/shared/billing/invoices/types"

const NO_DISCOUNT = "__none__"

/** The policy's fields, cleared whenever the patient type or the policy changes. */
const POLICY_FIELDS = [
  "discount_member_code",
  "custom_discount_amount",
  "custom_discount_percent",
  "custom_discount_by",
] as const

/**
 * Patient type ("General Patient" until another is chosen; disabled types show greyed out), the
 * fields that type needs (HN Card: the card number), and at most one of the type's discount
 * policies. A policy with a member list asks for its code (Employee Code, Lab Code, …) and shows
 * the name the lookup finds; a custom policy asks for Discount (Amt) or Discount (%). A policy that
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
    setValue("discount_member_code", "")
    setValue("custom_discount_amount", undefined)
    setValue("custom_discount_percent", undefined)
    setValue("custom_discount_by", undefined)
    clearErrors([...POLICY_FIELDS])
  }

  function changeType(next: PatientType) {
    setValue("patient_type", next)
    setValue("discount_policy_id", undefined)
    setValue("hn_card_no", "")
    clearErrors(["discount_policy_id", "hn_card_no"])
    clearPolicyFields()
  }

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
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={NO_DISCOUNT}>No discount</SelectItem>
                  {policies.map((option) => (
                    <SelectItem key={option.id} value={String(option.id)}>
                      {option.name}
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

      {/* Remounting (key) drops a picked name when the policy changes. */}
      {policy?.member_list ? (
        <DiscountMemberFields key={policy.id} policy={policy} />
      ) : null}
      {policy?.is_custom ? <CustomDiscountFields key={policy.id} /> : null}
    </div>
  )
}

const MEMBER_CODE = "discount_member_code"

/**
 * The listed code of the picked policy (Employee Code, Lab Code, …): Enter on the code looks it up
 * and the name shows beside it. Only the code is sent; the server checks it again on save.
 */
function DiscountMemberFields({ policy }: { policy: DiscountPolicy }) {
  const { control } = useFormContext<InvoiceValues>()
  const {
    field: { ref, value, onChange, onBlur },
    fieldState,
  } = useController({ control, name: MEMBER_CODE })
  const [picked, setPicked] = useState<DiscountMember | null>(null)
  const [search, setSearch] = useState("")
  const lookup = useDiscountMemberLookup(policy.id, search)
  const notFound = hasErrorCode(
    lookup.error,
    InvoiceErrorCode.DiscountMemberNotFound
  )
  const labels = policy.member_list

  function pick(member: DiscountMember) {
    setPicked(member)
    onChange(member.code)
    const input = document.getElementById(MEMBER_CODE)
    if (input) {
      focusNextField(input)
    }
  }

  return (
    <div className="grid gap-3 rounded-lg border p-3 sm:grid-cols-6">
      <Field data-invalid={fieldState.invalid} className="sm:col-span-2">
        <FieldLabel htmlFor={MEMBER_CODE}>
          {labels?.code_label ?? "Code"}
          <RequiredMark />
        </FieldLabel>
        <AutocompleteInput
          id={MEMBER_CODE}
          ref={ref}
          value={value}
          onValueChange={(text) => {
            setPicked(null)
            onChange(text)
          }}
          onBlur={onBlur}
          onSearch={(term) =>
            term === search ? void lookup.refetch() : setSearch(term)
          }
          items={lookup.data ? [lookup.data] : notFound ? [] : undefined}
          loading={lookup.isFetching && !lookup.data && !notFound}
          error={lookup.isError && !notFound}
          picked={picked !== null}
          getKey={(member) => member.code}
          renderItem={(member) => (
            <span>
              <span className="font-medium">{member.code}</span> · {member.name}
            </span>
          )}
          onSelect={pick}
          listClassName="w-80"
          aria-invalid={fieldState.invalid}
        />
        <FieldError errors={[fieldState.error]} />
      </Field>
      <Field className="sm:col-span-4">
        <FieldLabel htmlFor={`${MEMBER_CODE}.name`}>
          {labels?.name_label ?? "Name"}
        </FieldLabel>
        <ReadonlyInput id={`${MEMBER_CODE}.name`} value={picked?.name} />
      </Field>
    </div>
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
    <div className="grid gap-3 rounded-lg border p-3 sm:grid-cols-2">
      <Controller
        name="custom_discount_amount"
        control={control}
        render={({ field, fieldState }) => (
          <Field data-invalid={fieldState.invalid}>
            <FieldLabel htmlFor={field.name}>
              Discount (Amt)
              <RequiredMark />
            </FieldLabel>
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
            <FieldError errors={[fieldState.error]} />
          </Field>
        )}
      />
      <Controller
        name="custom_discount_percent"
        control={control}
        render={({ field, fieldState }) => (
          <Field data-invalid={fieldState.invalid}>
            <FieldLabel htmlFor={field.name}>Discount (%)</FieldLabel>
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
            <FieldError errors={[fieldState.error]} />
          </Field>
        )}
      />
    </div>
  )
}
