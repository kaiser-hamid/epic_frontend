"use client"

import { XIcon } from "lucide-react"
import { useEffect, useRef } from "react"

import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

type PhotoThumbnailProps = {
  file: File
  /** Spoken name of the photo, e.g. "Photo 2"; the remove button reads "Remove {label}". */
  label: string
  /** Side of the square in CSS pixels. */
  side: number
  onRemove: () => void
  disabled?: boolean
  className?: string
}

/**
 * A photo drawn small on a canvas (no object URL to create and revoke), with a round red remove
 * button at its top right corner that shows on hover and on keyboard focus.
 */
export function PhotoThumbnail({
  file,
  label,
  side,
  onRemove,
  disabled = false,
  className,
}: PhotoThumbnailProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    let current = true
    createImageBitmap(file)
      .then((bitmap) => {
        const canvas = canvasRef.current
        if (current && canvas !== null) {
          // Twice the CSS size, for sharp screens.
          const scale = (side * 2) / Math.max(bitmap.width, bitmap.height)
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
  }, [file, side])

  return (
    <div
      className={cn("group relative shrink-0", className)}
      style={{ width: side, height: side }}
    >
      <canvas
        ref={canvasRef}
        role="img"
        aria-label={label}
        className="size-full rounded-md border bg-muted object-contain"
      />
      {disabled ? null : (
        <Button
          type="button"
          size="icon-xs"
          className="absolute -top-1.5 -right-1.5 size-5 rounded-full bg-destructive text-white opacity-0 shadow-sm group-hover:opacity-100 hover:bg-destructive/90 focus-visible:opacity-100"
          aria-label={`Remove ${label.toLowerCase()}`}
          title="Remove"
          onClick={onRemove}
        >
          <XIcon className="size-3" />
        </Button>
      )}
    </div>
  )
}
