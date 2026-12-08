"use client"

import {
  CameraIcon,
  CheckIcon,
  PlusIcon,
  RefreshCcwIcon,
  RotateCwSquareIcon,
} from "lucide-react"
import { useEffect, useRef, useState } from "react"

import { PhotoThumbnail } from "@/components/photo-thumbnail"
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
/** Side of a thumbnail in the dialog's photo row, in CSS pixels. */
const THUMBNAIL_SIDE = 64

type Rotation = 0 | 90 | 180 | 270

type CameraCaptureDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description: string
  /** Name of the JPEG files handed to `onDone`, numbered: `{fileName}-1.jpg`. */
  fileName?: string
  /** The photos taken before (e.g. on the form), in the photo row when the dialog opens. */
  photos?: readonly File[]
  /** The most photos the row takes. */
  maxPhotos?: number
  /** Every photo in the row, in order, once the user finishes with a tick. */
  onDone: (files: File[]) => void
}

/**
 * Takes photos with the workstation's webcam, without any library. A live view with a round
 * Capture button. Capture puts the photo at the end of the row under the buttons (appended from
 * the left) and shows it large: Capture becomes a round OK (tick), Retake and + sit at the far
 * left and Rotate clockwise at the far right. Rotate turns the photo shown and its copy in the
 * row; Retake takes it out of the row again; + goes back to the live view for the next one; OK
 * finishes. Back on the live view with photos in the row, a tick at the far right finishes. Each
 * photo in the row is removed with the red button on its corner (on hover); removing the one
 * shown goes back to the live view. Finishing hands every photo in the row to `onDone` and
 * closes the dialog. Capture and + stop at `maxPhotos`.
 *
 * A click on the background does not close it; the X button and Esc do, and keep nothing of what
 * changed since it opened.
 *
 * The camera runs while the dialog is open (also behind a photo shown, so the next one is taken at
 * once) and stops when it closes (its content unmounts). Browsers allow the camera only on https
 * (and localhost).
 */
export function CameraCaptureDialog({
  open,
  onOpenChange,
  title,
  description,
  fileName = "photo",
  photos = [],
  maxPhotos = 1,
  onDone,
}: CameraCaptureDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="sm:max-w-3xl"
        // A click on the background must not throw the photos away; close with X or Esc.
        onInteractOutside={(event) => event.preventDefault()}
      >
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <CameraCapture
          fileName={fileName}
          initialPhotos={photos}
          maxPhotos={maxPhotos}
          onDone={(files) => {
            onDone(files)
            onOpenChange(false)
          }}
        />
      </DialogContent>
    </Dialog>
  )
}

function CameraCapture({
  fileName,
  initialPhotos,
  maxPhotos,
  onDone,
}: {
  fileName: string
  initialPhotos: readonly File[]
  maxPhotos: number
  onDone: (files: File[]) => void
}) {
  const { videoRef, supported, playing, message, onPlaying, retry, grab } =
    useCamera()
  const captureRef = useRef<HTMLButtonElement>(null)
  const previewRef = useRef<HTMLCanvasElement>(null)
  const [photos, setPhotos] = useState<File[]>(() => [...initialPhotos])
  // The captured frame, unrotated; null while the live view shows. While it shows, it is the
  // last photo in the row.
  const [shot, setShot] = useState<HTMLCanvasElement | null>(null)
  const [rotation, setRotation] = useState<Rotation>(0)
  // While the photo shown is being turned into a file.
  const [encoding, setEncoding] = useState(false)
  const full = photos.length >= maxPhotos

  // The preview is the photo as it is saved.
  useEffect(() => {
    const canvas = previewRef.current
    if (shot !== null && canvas !== null) {
      drawRotated(shot, rotation, canvas)
    }
  }, [shot, rotation])

  // On the live view with the picture showing, Enter or Space takes the photo.
  useEffect(() => {
    if (playing && shot === null) {
      captureRef.current?.focus()
    }
  }, [playing, shot])

  /** `frame` turned by `rotation`, as the JPEG kept in the row. */
  async function encode(
    frame: HTMLCanvasElement,
    turn: Rotation,
    name: string
  ): Promise<File | null> {
    setEncoding(true)
    try {
      const canvas = document.createElement("canvas")
      drawRotated(frame, turn, canvas)
      const blob = await toJpeg(canvas)
      return blob === null
        ? null
        : new File([blob], name, { type: "image/jpeg" })
    } finally {
      setEncoding(false)
    }
  }

  /** Shows the frame and puts it at the end of the row at once. */
  async function capture() {
    const frame = grab()
    if (frame === null) {
      return
    }
    setRotation(0)
    setShot(frame)
    const file = await encode(frame, 0, `${fileName}-${photos.length + 1}.jpg`)
    if (file === null) {
      setShot(null)
      return
    }
    setPhotos((current) => [...current, file])
  }

  /** Turns the photo shown, and its copy at the end of the row. */
  async function rotate() {
    if (shot === null) {
      return
    }
    const turn = ((rotation + 90) % 360) as Rotation
    setRotation(turn)
    const file = await encode(shot, turn, `${fileName}-${photos.length}.jpg`)
    if (file !== null) {
      setPhotos((current) => [...current.slice(0, -1), file])
    }
  }

  /** Takes the photo shown out of the row and goes back to the live view. */
  function retake() {
    setPhotos((current) => current.slice(0, -1))
    setShot(null)
  }

  function remove(index: number) {
    // The photo shown is the last one: removing it goes back to the live view.
    if (shot !== null && index === photos.length - 1) {
      setShot(null)
    }
    setPhotos((current) => current.filter((_, at) => at !== index))
  }

  return (
    <>
      <div className="relative flex aspect-video items-center justify-center overflow-hidden rounded-lg bg-muted">
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          onPlaying={onPlaying}
          className="size-full object-contain"
        />
        {shot !== null ? (
          // Over the live view, which keeps running for the next photo.
          <canvas
            ref={previewRef}
            role="img"
            aria-label="Captured photo"
            className="absolute inset-0 size-full bg-muted object-contain"
          />
        ) : message !== null ? (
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
      <DialogFooter className="flex-col items-stretch sm:flex-col sm:justify-start">
        {shot === null ? (
          <CaptureControls
            middle={
              <Button
                ref={captureRef}
                type="button"
                // Dark teal, the brand's neutral: apart from the green OK that takes its place.
                variant="secondary"
                className={roundButton}
                aria-label="Capture"
                title={full ? `At most ${maxPhotos} photos` : "Capture"}
                disabled={!playing || full}
                onClick={capture}
              >
                <CameraIcon className="size-6" />
              </Button>
            }
            right={
              photos.length > 0 ? (
                <Button
                  type="button"
                  size="icon-lg"
                  aria-label="Done"
                  title="Done"
                  onClick={() => onDone(photos)}
                >
                  <CheckIcon />
                </Button>
              ) : null
            }
          />
        ) : (
          <CaptureControls
            left={
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="icon-lg"
                  aria-label="Retake"
                  title="Retake"
                  disabled={encoding}
                  onClick={retake}
                >
                  <RefreshCcwIcon />
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="icon-lg"
                  aria-label="Take another"
                  title={full ? `At most ${maxPhotos} photos` : "Take another"}
                  disabled={encoding || full}
                  onClick={() => setShot(null)}
                >
                  <PlusIcon />
                </Button>
              </div>
            }
            middle={
              // Takes the Capture button's place; focused when the photo shows, so Enter accepts it.
              <Button
                type="button"
                className={roundButton}
                aria-label="OK"
                title="OK"
                autoFocus
                disabled={encoding}
                onClick={() => onDone(photos)}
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
                disabled={encoding}
                onClick={rotate}
              >
                <RotateCwSquareIcon />
              </Button>
            }
          />
        )}
        {photos.length > 0 ? (
          <div className="flex flex-wrap gap-3 pt-1.5">
            {photos.map((file, index) => (
              <PhotoThumbnail
                key={index}
                file={file}
                label={`Photo ${index + 1}`}
                side={THUMBNAIL_SIDE}
                disabled={encoding}
                onRemove={() => remove(index)}
              />
            ))}
          </div>
        ) : null}
      </DialogFooter>
    </>
  )
}

/**
 * The webcam on the dialog's video element: starts when the content mounts, stops when it
 * unmounts, and starts again on `retry` ("Try again"). `grab` takes the current frame.
 */
function useCamera() {
  const videoRef = useRef<HTMLVideoElement>(null)
  const [attempt, setAttempt] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [error, setError] = useState<string | null>(null)
  // Missing outside a secure context (plain http on a LAN address).
  const supported =
    typeof navigator !== "undefined" &&
    navigator.mediaDevices?.getUserMedia !== undefined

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

  return {
    videoRef,
    supported,
    playing,
    message: supported
      ? error
      : "The camera works only on the secure (https) address of the ERP.",
    onPlaying: () => setPlaying(true),
    retry: () => {
      setError(null)
      setPlaying(false)
      setAttempt((current) => current + 1)
    },
    grab: (): HTMLCanvasElement | null => {
      const video = videoRef.current
      return video !== null && video.videoWidth > 0 ? grabFrame(video) : null
    },
  }
}

/** The big round middle button: Capture, then OK in its place. */
const roundButton = "size-14 rounded-full"

/**
 * The dialog's button row in three slots, so the middle button stays in the same place when
 * Capture turns into OK: Retake and + at the far left, Capture / OK in the middle, Rotate (or
 * Done) at the far right.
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
    <div className="grid grid-cols-3 items-center">
      <div className="justify-self-start">{left}</div>
      <div className="justify-self-center">{middle}</div>
      <div className="justify-self-end">{right}</div>
    </div>
  )
}

function toJpeg(canvas: HTMLCanvasElement): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob(resolve, "image/jpeg", JPEG_QUALITY)
  })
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
