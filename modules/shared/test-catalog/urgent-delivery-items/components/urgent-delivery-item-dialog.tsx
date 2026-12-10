"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { useState } from "react"
import { FormProvider, useForm, useWatch } from "react-hook-form"
import { toast } from "sonner"

import { Form } from "@/components/form"
import {
  CheckboxControl,
  NumberControl,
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
import { formatTaka } from "@/lib/format"
import { applyServerErrors } from "@/lib/form-errors"
import { urgentDeliveryItemErrorMessages } from "@/modules/shared/test-catalog/urgent-delivery-items/error-messages"
import {
  useCreateUrgentDeliveryItem,
  useUpdateUrgentDeliveryItem,
} from "@/modules/shared/test-catalog/urgent-delivery-items/queries"
import {
  MAX_URGENT_DELIVERY_TAKA,
  emptyUrgentDeliveryItem,
  urgentDeliveryCode,
  urgentDeliveryItemSchema,
  urgentDeliveryItemValues,
  type UrgentDeliveryItemOutput,
  type UrgentDeliveryItemValues,
} from "@/modules/shared/test-catalog/urgent-delivery-items/schemas"
import type { UrgentDeliveryItemRecord } from "@/modules/shared/test-catalog/urgent-delivery-items/types"

/** The code the item will get, following the rate as it is typed. */
function CodePreview() {
  const rate = useWatch<UrgentDeliveryItemValues, "rate">({ name: "rate" })
  return (
    <Field>
      <FieldLabel htmlFor="urgent_delivery_code">Code</FieldLabel>
      <ReadonlyInput
        id="urgent_delivery_code"
        value={urgentDeliveryCode(rate)}
      />
    </Field>
  )
}

/**
 * Add or edit an urgent delivery item (`record` null = add). The backend files it under Service
 * Charges and codes it from its rate (`DC050`), so on edit the code and rate are read-only: a new
 * price is a new item. One idempotency key per Add form, so a resubmission returns the item
 * already saved. Mount it with a `key` per record. A backdrop click does not close it.
 */
export function UrgentDeliveryItemDialog({
  record,
  open,
  onOpenChange,
}: {
  record: UrgentDeliveryItemRecord | null
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const createItem = useCreateUrgentDeliveryItem()
  const updateItem = useUpdateUrgentDeliveryItem()
  const mutation = record ? updateItem : createItem
  const [idempotencyKey] = useState(() => crypto.randomUUID())
  const defaultValues = record
    ? urgentDeliveryItemValues(record)
    : emptyUrgentDeliveryItem
  const form = useForm<
    UrgentDeliveryItemValues,
    unknown,
    UrgentDeliveryItemOutput
  >({
    resolver: zodResolver(urgentDeliveryItemSchema),
    defaultValues,
  })

  function close() {
    form.reset(defaultValues)
    onOpenChange(false)
  }

  function onSaved(saved: UrgentDeliveryItemRecord) {
    toast.success(
      `${record ? "Saved" : "Added"}: ${saved.code} · ${saved.name}`
    )
    onOpenChange(false)
  }

  function onFailed(error: Error) {
    if (!applyServerErrors(error, form.setError)) {
      toast.error(errorMessage(error, urgentDeliveryItemErrorMessages))
    }
  }

  function onSubmit(values: UrgentDeliveryItemOutput) {
    if (record) {
      updateItem.mutate(
        { id: record.id, values },
        { onSuccess: onSaved, onError: onFailed }
      )
    } else {
      createItem.mutate(
        { values, idempotencyKey },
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
                {record ? `Edit ${record.code}` : "Add urgent delivery item"}
              </DialogTitle>
            </DialogHeader>

            <div className="grid grid-cols-2 gap-4">
              {record ? (
                <>
                  <Field>
                    <FieldLabel htmlFor="urgent_delivery_rate">Rate</FieldLabel>
                    <ReadonlyInput
                      id="urgent_delivery_rate"
                      value={formatTaka(record.rate)}
                    />
                  </Field>
                  <Field>
                    <FieldLabel htmlFor="urgent_delivery_code">Code</FieldLabel>
                    <ReadonlyInput
                      id="urgent_delivery_code"
                      value={record.code}
                    />
                  </Field>
                </>
              ) : (
                <>
                  <NumberControl
                    name="rate"
                    label="Rate"
                    required
                    unit="Tk"
                    max={MAX_URGENT_DELIVERY_TAKA}
                  />
                  <CodePreview />
                </>
              )}
            </div>
            <TextControl name="name" label="Name" required />
            <div className="grid grid-cols-2 gap-4">
              <NumberControl
                name="urgent_min_lines"
                label="Minimum urgent tests"
                required
                max={99}
              />
              <NumberControl
                name="urgent_max_lines"
                label="Maximum urgent tests"
                description="Empty = no upper limit."
                max={99}
              />
            </div>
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
