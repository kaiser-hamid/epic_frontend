"use client"

import { CameraIcon } from "lucide-react"
import { useEffect, useRef } from "react"
import { Controller, useFormContext } from "react-hook-form"

import { Button } from "@/components/ui/button"
import { FieldError } from "@/components/ui/field"
import type { InvoiceValues } from "@/modules/shared/billing/invoices/schemas"

/** Thumbnail size in canvas pixels (twice its CSS size, for sharp screens). */
const THUMBNAIL_SIDE = 72

/**
 * Capture Doc: the photo of the bill's document. Without one it is a "Capture Doc" button; with
 * one, a thumbnail of the photo and "Retake Doc". `onCapture` opens the camera: the form owns the
 * camera dialog, which the missing-photo warning on save opens too. Shows the server's error on
 * `document`.
 */
export function InvoiceDocumentField({
  onCapture,
  disabled,
}: {
  onCapture: () => void
  disabled: boolean
}) {
  const { control } = useFormContext<InvoiceValues>()

  return (
    <Controller
      control={control}
      name="document"
      render={({ field, fieldState }) => (
        <div className="flex flex-col items-end gap-1">
          <div className="flex items-center gap-2">
            {field.value ? <DocumentThumbnail file={field.value} /> : null}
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
              {field.value ? "Retake Prescription" : "Capture Prescription"}
            </Button>
          </div>
          <FieldError errors={[fieldState.error]} />
        </div>
      )}
    />
  )
}

/** The photo, drawn small on a canvas (no object URL to create and revoke). */
function DocumentThumbnail({ file }: { file: File }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    let current = true
    createImageBitmap(file)
      .then((bitmap) => {
        const canvas = canvasRef.current
        if (current && canvas !== null) {
          const scale = THUMBNAIL_SIDE / Math.max(bitmap.width, bitmap.height)
          canvas.width = Math.round(bitmap.width * scale)
          canvas.height = Math.round(bitmap.height * scale)
          canvas
            .getContext("2d")
            ?.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
        }
        bitmap.close()
      })
      // An unreadable file only leaves the thumbnail blank.
      .catch(() => undefined)
    return () => {
      current = false
    }
  }, [file])

  return (
    <canvas
      ref={canvasRef}
      role="img"
      aria-label="Captured document"
      className="size-9 rounded-md border bg-muted object-cover"
    />
  )
}
