"use client"

import { CameraIcon } from "lucide-react"
import {
  Controller,
  useFormContext,
  type FieldError as FormFieldError,
} from "react-hook-form"

import { PhotoThumbnail } from "@/components/photo-thumbnail"
import { Button } from "@/components/ui/button"
import { FieldError } from "@/components/ui/field"
import type { InvoiceValues } from "@/modules/shared/billing/invoices/schemas"

/** Thumbnail side in CSS pixels: the height of the button beside it. */
const THUMBNAIL_SIDE = 36

/**
 * Capture Prescription: the photos of the bill's prescription, as thumbnails in the order taken
 * (each removed with the red button on its corner, on hover), then the "Capture Prescription"
 * button. `onCapture` opens the camera: the form owns the camera dialog, which the missing-photo
 * warning on save opens too. Shows the form's and the server's errors on `documents` and on each
 * photo (`documents.{index}`).
 */
export function InvoiceDocumentField({
  onCapture,
  disabled,
}: {
  onCapture: () => void
  disabled: boolean
}) {
  const { control, clearErrors } = useFormContext<InvoiceValues>()

  return (
    <Controller
      control={control}
      name="documents"
      render={({ field, fieldState }) => (
        <div className="flex flex-col items-end gap-1">
          <div className="flex items-center gap-2">
            {field.value.map((file, index) => (
              <PhotoThumbnail
                key={index}
                file={file}
                label={`Photo ${index + 1}`}
                side={THUMBNAIL_SIDE}
                disabled={disabled}
                onRemove={() => {
                  field.onChange(field.value.filter((_, at) => at !== index))
                  // A photo's error would now point at the next one.
                  clearErrors("documents")
                }}
              />
            ))}
            <Button
              ref={field.ref}
              type="button"
              variant="outline"
              size="lg"
              disabled={disabled}
              aria-invalid={fieldState.invalid}
              onClick={onCapture}
            >
              <CameraIcon data-icon="inline-start" />
              Capture Prescription
            </Button>
          </div>
          <FieldError errors={documentErrors(fieldState.error)} />
        </div>
      )}
    />
  )
}

/**
 * The list's own error and each photo's ("Photo 2: …"). react-hook-form keeps an array field's
 * errors as an array-like object: indices for its items, `root` (or the object itself) for the
 * list.
 */
function documentErrors(
  error: FormFieldError | undefined
): Array<{ message?: string }> {
  if (error === undefined) {
    return []
  }
  const list = error as FormFieldError &
    Record<number, FormFieldError | undefined> & { root?: FormFieldError }
  const photos = Object.keys(list)
    .filter((key) => /^\d+$/.test(key))
    .map(Number)
    .sort((a, b) => a - b)
    .map((index) => {
      const message = list[index]?.message
      return {
        message:
          message === undefined ? undefined : `Photo ${index + 1}: ${message}`,
      }
    })
  return [
    { message: list.message },
    { message: list.root?.message },
    ...photos,
  ].filter((entry) => entry.message !== undefined && entry.message !== "")
}
