"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import {
  Controller,
  FormProvider,
  useForm,
  useFormContext,
} from "react-hook-form"
import { toast } from "sonner"

import { Form } from "@/components/form"
import {
  ControlField,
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
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field"
import { Spinner } from "@/components/ui/spinner"
import { Textarea } from "@/components/ui/textarea"
import { errorMessage } from "@/lib/api-error"
import { applyServerErrors } from "@/lib/form-errors"
import { barcodeLabelErrorMessages } from "@/modules/shared/printing/barcode-labels/error-messages"
import {
  useCreateBarcodeLabel,
  useUpdateBarcodeLabel,
} from "@/modules/shared/printing/barcode-labels/queries"
import {
  barcodeLabelSchema,
  barcodeLabelValues,
  emptyBarcodeLabel,
  type BarcodeLabelOutput,
  type BarcodeLabelValues,
} from "@/modules/shared/printing/barcode-labels/schemas"
import type { BarcodeLabel } from "@/modules/shared/printing/barcode-labels/types"
import { barcodeLabelTypeLabels } from "@/modules/shared/printing/enums"

/** One command per line, never wrapped; long designs scroll inside the box. */
const designClass =
  "field-sizing-fixed h-[30vh] resize-y overflow-auto font-mono whitespace-pre"

/** The EZPL command text, as exported from GoLabel. */
function DesignControl() {
  const { control } = useFormContext<BarcodeLabelValues>()

  return (
    <Controller
      name="ezpx"
      control={control}
      render={({ field, fieldState }) => (
        <ControlField
          label="Code (EZPL)"
          htmlFor="ezpx"
          required
          error={fieldState.error}
          invalid={fieldState.invalid}
        >
          <Textarea
            id="ezpx"
            ref={field.ref}
            value={field.value}
            onChange={field.onChange}
            onBlur={field.onBlur}
            wrap="off"
            spellCheck={false}
            className={designClass}
            aria-invalid={fieldState.invalid}
          />
        </ControlField>
      )}
    />
  )
}

/**
 * Add or edit a barcode or label design (`record` null = add). A design the application prints
 * keeps its code. Mount it with a `key` per record. A backdrop click does not close it.
 */
export function BarcodeLabelDialog({
  record,
  open,
  onOpenChange,
}: {
  record: BarcodeLabel | null
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const createLabel = useCreateBarcodeLabel()
  const updateLabel = useUpdateBarcodeLabel()
  const mutation = record ? updateLabel : createLabel
  const defaultValues = record ? barcodeLabelValues(record) : emptyBarcodeLabel
  const form = useForm<BarcodeLabelValues, unknown, BarcodeLabelOutput>({
    resolver: zodResolver(barcodeLabelSchema),
    defaultValues,
  })

  function close() {
    form.reset(defaultValues)
    onOpenChange(false)
  }

  function onSaved(saved: BarcodeLabel) {
    toast.success(`${record ? "Saved" : "Added"}: ${saved.name}`)
    onOpenChange(false)
  }

  function onFailed(error: Error) {
    if (!applyServerErrors(error, form.setError)) {
      toast.error(errorMessage(error, barcodeLabelErrorMessages))
    }
  }

  function onSubmit(values: BarcodeLabelOutput) {
    const callbacks = { onSuccess: onSaved, onError: onFailed }
    if (record) {
      updateLabel.mutate({ id: record.id, values }, callbacks)
    } else {
      createLabel.mutate(values, callbacks)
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
        className="sm:max-w-2xl"
        onInteractOutside={(event) => event.preventDefault()}
      >
        <FormProvider {...form}>
          <Form
            onSubmit={form.handleSubmit(onSubmit)}
            className="flex min-w-0 flex-col gap-4"
          >
            <DialogHeader>
              <DialogTitle>
                {record ? "Edit a Label" : "Add a Label"}
              </DialogTitle>
            </DialogHeader>

            <div className="grid gap-4 sm:grid-cols-2">
              {record?.is_in_use ? (
                <Field>
                  <FieldLabel htmlFor="code">Code</FieldLabel>
                  <ReadonlyInput id="code" value={record.code} />
                  <FieldDescription>
                    Used for printing, so it cannot change.
                  </FieldDescription>
                </Field>
              ) : (
                <TextControl
                  name="code"
                  label="Code"
                  required
                  placeholder="rack_label"
                />
              )}
              <EnumControl
                name="type"
                label="Type"
                required
                labels={barcodeLabelTypeLabels}
                placeholder="Select the type"
              />
            </div>
            <TextControl name="name" label="Name" required />
            <DesignControl />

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

/** The design code to read, for users who may not edit it. */
export function BarcodeLabelViewDialog({
  record,
  open,
  onOpenChange,
}: {
  record: BarcodeLabel
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent aria-describedby={undefined} className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{record.name}</DialogTitle>
        </DialogHeader>
        <Textarea
          readOnly
          wrap="off"
          value={record.ezpx}
          aria-label="Code (EZPL)"
          className={designClass}
        />
      </DialogContent>
    </Dialog>
  )
}
