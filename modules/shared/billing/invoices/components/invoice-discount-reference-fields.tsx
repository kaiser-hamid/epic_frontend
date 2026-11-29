"use client"

import { useState } from "react"
import { useController, useFormContext } from "react-hook-form"

import { AutocompleteInput } from "@/components/autocomplete-input"
import { focusNextField } from "@/components/form"
import { RequiredMark } from "@/components/required-mark"
import { Field, FieldError, FieldLabel } from "@/components/ui/field"
import type { PatientType } from "@/modules/shared/billing/enums"
import { useDiscountReferenceLookup } from "@/modules/shared/billing/invoices/queries"
import type { InvoiceValues } from "@/modules/shared/billing/invoices/schemas"
import type { DiscountReference } from "@/modules/shared/billing/invoices/types"

const NAME = "discount_reference_code"

function referenceItem(reference: DiscountReference) {
  return (
    <span>
      <span className="font-medium">{reference.code}</span> · {reference.name}
    </span>
  )
}

/**
 * Whom the discount comes through, from the patient type's list (the corporate, director or
 * shareholder, sister concern or vendor). Code and name both search, like the staff picker; only
 * the picked code is sent. `label` is the type's name for it ("Corporate", "Vendor / Service
 * Provider"). Remount it (`key`) when the patient type changes.
 */
export function DiscountReferenceFields({
  patientType,
  label,
  required = true,
}: {
  patientType: PatientType
  label: string
  /** Adds the red asterisk; the server decides. */
  required?: boolean
}) {
  const { control } = useFormContext<InvoiceValues>()
  const {
    field: { ref: inputRef, onChange, onBlur },
    fieldState,
  } = useController({ control, name: NAME })
  const [selected, setSelected] = useState<DiscountReference | null>(null)
  const [code, setCode] = useState("")
  const [referenceName, setReferenceName] = useState("")
  // Code and name share one search: Enter in either runs it for that field's text.
  const [search, setSearch] = useState("")
  const lookup = useDiscountReferenceLookup(patientType, search)
  const nameId = `${NAME}.name`

  const listProps = {
    onSearch: (term: string) =>
      term === search ? void lookup.refetch() : setSearch(term),
    items: lookup.data,
    loading: lookup.isFetching && !lookup.data,
    error: lookup.isError,
    picked: selected !== null,
    getKey: (reference: DiscountReference) => reference.code,
    renderItem: referenceItem,
    listClassName: "w-80",
    onSelect: pick,
  }

  function edit(next: { code: string; name: string }) {
    setCode(next.code)
    setReferenceName(next.name)
    if (selected) {
      setSelected(null)
      onChange("")
    }
  }

  function pick(reference: DiscountReference) {
    setSelected(reference)
    setCode(reference.code)
    setReferenceName(reference.name)
    onChange(reference.code)
    const nameInput = document.getElementById(nameId)
    if (nameInput) {
      focusNextField(nameInput)
    }
  }

  return (
    <div
      role="group"
      aria-label={label}
      className="grid gap-3 rounded-lg border p-3 sm:grid-cols-6"
    >
      <p className="text-sm font-medium sm:col-span-6">{label}</p>
      <Field data-invalid={fieldState.invalid} className="sm:col-span-2">
        <FieldLabel htmlFor={NAME}>
          Code
          {required ? <RequiredMark /> : null}
        </FieldLabel>
        <AutocompleteInput
          {...listProps}
          id={NAME}
          ref={inputRef}
          value={code}
          onValueChange={(text) =>
            edit({ code: text, name: selected ? "" : referenceName })
          }
          onBlur={onBlur}
          aria-invalid={fieldState.invalid}
        />
        <FieldError errors={[fieldState.error]} />
      </Field>
      <Field className="sm:col-span-4">
        <FieldLabel htmlFor={nameId}>Name</FieldLabel>
        <AutocompleteInput
          {...listProps}
          id={nameId}
          value={referenceName}
          onValueChange={(text) =>
            edit({ code: selected ? "" : code, name: text })
          }
          aria-invalid={fieldState.invalid}
        />
      </Field>
    </div>
  )
}
