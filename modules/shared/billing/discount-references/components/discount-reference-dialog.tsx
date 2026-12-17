"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { FormProvider, useForm } from "react-hook-form"
import { toast } from "sonner"

import { Form } from "@/components/form"
import {
  CheckboxControl,
  EnumControl,
  TextControl,
} from "@/components/form-controls"
import { ReadonlyInput } from "@/components/readonly-input"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Field, FieldLabel } from "@/components/ui/field"
import { Spinner } from "@/components/ui/spinner"
import { errorMessage } from "@/lib/api-error"
import { applyServerErrors } from "@/lib/form-errors"
import { discountReferenceErrorMessages } from "@/modules/shared/billing/discount-references/error-messages"
import type { MarketingList } from "@/modules/shared/billing/discount-references/lists"
import {
  useCreateDiscountReference,
  useUpdateDiscountReference,
} from "@/modules/shared/billing/discount-references/queries"
import {
  discountReferenceSchema,
  discountReferenceValues,
  newDiscountReference,
  type DiscountReferenceValues,
} from "@/modules/shared/billing/discount-references/schemas"
import type { DiscountReferenceRecord } from "@/modules/shared/billing/discount-references/types"

/**
 * Add or edit an entry of a Marketing > Discount Beneficiaries list (`record` null = add). The backend generates
 * the code on save (`COR0001`); editing shows it read-only, as it never changes. Mount it with a
 * `key` per record so the form starts from that record's values. A backdrop click does not close
 * it.
 */
export function DiscountReferenceDialog({
  list,
  record,
  open,
  onOpenChange,
}: {
  list: MarketingList
  record: DiscountReferenceRecord | null
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const createReference = useCreateDiscountReference()
  const updateReference = useUpdateDiscountReference()
  const mutation = record ? updateReference : createReference
  const defaultValues = record
    ? discountReferenceValues(record)
    : newDiscountReference(list)
  const form = useForm<DiscountReferenceValues>({
    resolver: zodResolver(discountReferenceSchema(list)),
    defaultValues,
  })

  function close() {
    form.reset(defaultValues)
    onOpenChange(false)
  }

  function onSaved(saved: DiscountReferenceRecord) {
    toast.success(
      `${record ? "Saved" : "Added"}: ${saved.code} · ${saved.name}`
    )
    form.reset(newDiscountReference(list))
    onOpenChange(false)
  }

  function onFailed(error: Error) {
    if (!applyServerErrors(error, form.setError)) {
      toast.error(errorMessage(error, discountReferenceErrorMessages))
    }
  }

  function onSubmit(values: DiscountReferenceValues) {
    if (record) {
      updateReference.mutate(
        { list, id: record.id, values },
        { onSuccess: onSaved, onError: onFailed }
      )
    } else {
      createReference.mutate(
        { list, values },
        { onSuccess: onSaved, onError: onFailed }
      )
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (mutation.isPending) {
          return
        }
        if (next) {
          onOpenChange(true)
        } else {
          close()
        }
      }}
    >
      <DialogContent
        aria-describedby={undefined}
        onInteractOutside={(event) => event.preventDefault()}
      >
        <FormProvider {...form}>
          <Form
            onSubmit={form.handleSubmit(onSubmit)}
            className="flex flex-col gap-4"
          >
            <DialogHeader>
              <DialogTitle>
                {record ? `Edit ${record.code}` : `Add ${list.noun}`}
              </DialogTitle>
            </DialogHeader>

            {record ? (
              <Field>
                <FieldLabel htmlFor="discount_reference_code">Code</FieldLabel>
                <ReadonlyInput
                  id="discount_reference_code"
                  value={record.code}
                />
              </Field>
            ) : null}
            <TextControl name="name" label="Name" required />
            {list.kinds ? (
              <EnumControl
                name="kind"
                label="Kind"
                required
                labels={list.kinds}
                placeholder="Select the kind"
              />
            ) : null}
            {list.scopes ? (
              <EnumControl
                name="scope"
                label="Engaged for"
                required
                labels={list.scopes}
                description="Pre-Health Checkup puts it on Marketing > Corporate Checkups."
              />
            ) : null}
            <TextControl name="address" label="Address" />
            <TextControl name="phone" label="Phone" />
            <CheckboxControl name="is_active" label="Active" />

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                disabled={mutation.isPending}
                onClick={close}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={mutation.isPending}>
                {mutation.isPending ? <Spinner /> : null}
                Save
              </Button>
            </DialogFooter>
          </Form>
        </FormProvider>
      </DialogContent>
    </Dialog>
  )
}
