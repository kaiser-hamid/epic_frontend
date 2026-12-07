"use client"

import {
  CameraIcon,
  CheckIcon,
  RefreshCcwIcon,
  RotateCwSquareIcon,
} from "lucide-react"
import { useEffect, useRef, useState } from "react"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Spinner } from "@/components/ui/spinner"

/** Longest side of the saved photo in pixels: a page stays readable at a few hundred KB. */
const MAX_SIDE = 1600
const JPEG_QUALITY = 0.85

type Rotation = 0 | 90 | 180 | 270

type CameraCaptureDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description: string
  /** Name of the JPEG file handed to `onCapture`. */
  fileName?: string
  /** The photo accepted with OK, as a JPEG turned the way it was shown. */
  onCapture: (file: File) => void
}

/**
 * Takes a photo with the workstation's webcam, without any library: a live view with a round
 * Capture button, then the photo, where Capture becomes a round OK (tick), with Retake at the far
 * left and Rotate clockwise at the far right (icon buttons). OK hands the photo to `onCapture`
 * and closes the dialog.
 *
 * A click on the background does not close it; the X button and Esc do.
 *
 * The camera runs only while the live view shows: it stops on Capture and when the dialog closes
 * (its content unmounts), and every opening starts again from the live view. Browsers allow the
 * camera only on https (and localhost).
 */
export function CameraCaptureDialog({
  open,
  onOpenChange,
  title,
  description,
  fileName = "photo.jpg",
  onCapture,
}: CameraCaptureDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="sm:max-w-3xl"
        // A click on the background must not throw the photo away; close with X or Esc.
        onInteractOutside={(event) => event.preventDefault()}
      >
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <CameraCapture
          fileName={fileName}
          onAccept={(file) => {
            onCapture(file)
            onOpenChange(false)
          }}
        />
      </DialogContent>
    </Dialog>
  )
}

function CameraCapture({
  fileName,
  onAccept,
}: {
  fileName: string
  onAccept: (file: File) => void
}) {
  // The captured frame, unrotated; null while the live view shows.
  const [shot, setShot] = useState<HTMLCanvasElement | null>(null)

  if (shot === null) {
    return <LiveView onCapture={setShot} />
  }
  return (
    <PhotoPreview
      shot={shot}
      fileName={fileName}
      onRetake={() => setShot(null)}
      onAccept={onAccept}
    />
  )
}

function LiveView({
  onCapture,
}: {
  onCapture: (frame: HTMLCanvasElement) => void
}) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const captureRef = useRef<HTMLButtonElement>(null)
  const [attempt, setAttempt] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [error, setError] = useState<string | null>(null)
  // Missing outside a secure context (plain http on a LAN address).
  const supported =
    typeof navigator !== "undefined" &&
    navigator.mediaDevices?.getUserMedia !== undefined

  // `attempt` restarts the camera on "Try again".
  useEffect(() => {
    const video = videoRef.current
    if (!supported || video === null) {
      return
    }
    let stream: MediaStream | null = null
    let stopped = false
    navigator.mediaDevices
      .getUserMedia({
        video: { width: { ideal: 1920 }, height: { ideal: 1080 } },
        audio: false,
      })
      .then((media) => {
        if (stopped) {
          stopTracks(media)
          return
        }
        stream = media
        video.srcObject = media
      })
      .catch((cause: unknown) => {
        if (!stopped) {
          setError(cameraErrorText(cause))
        }
      })
    return () => {
      stopped = true
      if (stream !== null) {
        stopTracks(stream)
      }
      video.srcObject = null
    }
  }, [supported, attempt])

  // Capture is disabled until the picture shows; then Enter or Space takes the photo.
  useEffect(() => {
    if (playing) {
      captureRef.current?.focus()
    }
  }, [playing])

  function retry() {
    setError(null)
    setPlaying(false)
    setAttempt((current) => current + 1)
  }

  function capture() {
    const video = videoRef.current
    if (video !== null && video.videoWidth > 0) {
      onCapture(grabFrame(video))
    }
  }

  const message = supported
    ? error
    : "The camera works only on the secure (https) address of the ERP."

  return (
    <>
      <div className="relative flex aspect-video items-center justify-center overflow-hidden rounded-lg bg-muted">
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          onPlaying={() => setPlaying(true)}
          className="size-full object-contain"
        />
        {message !== null ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-muted p-6 text-center">
            <p className="text-destructive">{message}</p>
            {supported ? (
              <Button type="button" variant="outline" onClick={retry}>
                Try again
              </Button>
            ) : null}
          </div>
        ) : playing ? null : (
          <Spinner className="absolute size-6 text-muted-foreground" />
        )}
      </div>
      <CaptureControls
        middle={
          <Button
            ref={captureRef}
            type="button"
            // Dark teal, the brand's neutral: apart from the green OK that takes its place.
            variant="secondary"
            className={roundButton}
            aria-label="Capture"
            title="Capture"
            disabled={!playing}
            onClick={capture}
          >
            <CameraIcon className="size-6" />
          </Button>
        }
      />
    </>
  )
}

function PhotoPreview({
  shot,
  fileName,
  onRetake,
  onAccept,
}: {
  shot: HTMLCanvasElement
  fileName: string
  onRetake: () => void
  onAccept: (file: File) => void
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [rotation, setRotation] = useState<Rotation>(0)

  // The preview is the photo as it will be saved.
  useEffect(() => {
    const canvas = canvasRef.current
    if (canvas !== null) {
      drawRotated(shot, rotation, canvas)
    }
  }, [shot, rotation])

  function rotate() {
    setRotation((current) => ((current + 90) % 360) as Rotation)
  }

  function accept() {
    canvasRef.current?.toBlob(
      (blob) => {
        if (blob !== null) {
          onAccept(new File([blob], fileName, { type: "image/jpeg" }))
        }
      },
      "image/jpeg",
      JPEG_QUALITY
    )
  }

  return (
    <>
      <div className="flex aspect-video items-center justify-center overflow-hidden rounded-lg bg-muted">
        <canvas
          ref={canvasRef}
          role="img"
          aria-label="Captured photo"
          className="size-full object-contain"
        />
      </div>
      <CaptureControls
        left={
          <Button
            type="button"
            variant="outline"
            size="icon-lg"
            aria-label="Retake"
            title="Retake"
            onClick={onRetake}
          >
            <RefreshCcwIcon />
          </Button>
        }
        middle={
          // Takes the Capture button's place; focused when the photo shows, so Enter accepts it.
          <Button
            type="button"
            className={roundButton}
            aria-label="OK"
            title="OK"
            autoFocus
            onClick={accept}
          >
            <CheckIcon className="size-6" />
          </Button>
        }
        right={
          <Button
            type="button"
            variant="outline"
            size="icon-lg"
            aria-label="Rotate clockwise"
            title="Rotate clockwise"
            onClick={rotate}
          >
            <RotateCwSquareIcon />
          </Button>
        }
      />
    </>
  )
}

/** The big round middle button: Capture, then OK in its place. */
const roundButton = "size-14 rounded-full"

/**
 * The dialog's button row in three slots, so the middle button stays in the same place when
 * Capture turns into OK: Retake at the far left, Capture / OK in the middle, Rotate at the far
 * right.
 */
function CaptureControls({
  left,
  middle,
  right,
}: {
  left?: React.ReactNode
  middle: React.ReactNode
  right?: React.ReactNode
}) {
  return (
    <DialogFooter className="grid grid-cols-3 items-center">
      <div className="justify-self-start">{left}</div>
      <div className="justify-self-center">{middle}</div>
      <div className="justify-self-end">{right}</div>
    </DialogFooter>
  )
}

/** The video's current frame, scaled down to at most `MAX_SIDE` on its longest side. */
function grabFrame(video: HTMLVideoElement): HTMLCanvasElement {
  const scale = Math.min(
    1,
    MAX_SIDE / Math.max(video.videoWidth, video.videoHeight)
  )
  const canvas = document.createElement("canvas")
  canvas.width = Math.round(video.videoWidth * scale)
  canvas.height = Math.round(video.videoHeight * scale)
  canvas.getContext("2d")?.drawImage(video, 0, 0, canvas.width, canvas.height)
  return canvas
}

/** Draws `source` turned by `rotation` onto `target`, sized to fit it (sides swap at 90 / 270). */
function drawRotated(
  source: HTMLCanvasElement,
  rotation: Rotation,
  target: HTMLCanvasElement
): void {
  const sideways = rotation === 90 || rotation === 270
  // Setting the size also clears the canvas and resets its transform.
  target.width = sideways ? source.height : source.width
  target.height = sideways ? source.width : source.height
  const context = target.getContext("2d")
  if (context === null) {
    return
  }
  context.translate(target.width / 2, target.height / 2)
  context.rotate((rotation * Math.PI) / 180)
  context.drawImage(source, -source.width / 2, -source.height / 2)
}

function stopTracks(stream: MediaStream): void {
  for (const track of stream.getTracks()) {
    track.stop()
  }
}

function cameraErrorText(cause: unknown): string {
  const name =
    typeof cause === "object" && cause !== null && "name" in cause
      ? String(cause.name)
      : ""
  switch (name) {
    case "NotAllowedError":
    case "SecurityError":
      return "Camera access is blocked. Allow the camera for this site (the icon at the left of the address bar), then try again."
    case "NotFoundError":
    case "OverconstrainedError":
      return "No camera found. Connect a webcam, then try again."
    case "NotReadableError":
    case "AbortError":
      return "The camera is in use by another program. Close it, then try again."
    default:
      return "The camera could not be started. Try again."
  }
}
