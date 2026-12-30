"use client"

import { createContext, useCallback, useContext, useMemo } from "react"

import {
  useRawLabelPrintFlow,
  type LabelPrintJob,
} from "@/components/label-print-flow"
import { printBarcodeLabels } from "@/lib/print-service"
import { labSampleErrorText } from "@/modules/lab/samples/error-messages"
import { usePrintLabSampleLabels } from "@/modules/lab/samples/queries"
import type { LabSampleCollection } from "@/modules/lab/samples/types"

export type LabLabelPrintRequest = LabelPrintJob & {
  orderId: number
  sampleIds: number[]
}

/** A logged label ready for the printer. */
type LoggedLabel = { lab_no: string; label_command: string }

type LabLabelPrinterValue = {
  /** Logs the print (asking for a reprint reason when needed), then prints. */
  print: (request: LabLabelPrintRequest) => void
  /** Prints the labels a Collect response returned; the backend already logged them. */
  printLogged: (view: LabSampleCollection, sampleIds: number[]) => void
  isPrinting: boolean
}

const LabLabelPrinterContext = createContext<LabLabelPrinterValue | null>(null)

const labelCount = (request: LabLabelPrintRequest) => request.sampleIds.length

const jobName = (labels: LoggedLabel[]) =>
  `Lab labels ${labels.map((label) => label.lab_no).join(", ")}`

/** The printed tubes' labels, in `sampleIds` order. */
function loggedLabels(
  view: LabSampleCollection,
  sampleIds: number[]
): LoggedLabel[] {
  return sampleIds.flatMap((id) => {
    const sample = view.samples.find((candidate) => candidate.id === id)
    return sample?.label_command
      ? [{ lab_no: sample.lab_no, label_command: sample.label_command }]
      : []
  })
}

/**
 * Tube label printing for everything inside it, on the barcode label printer, like Blood Bank's
 * sample labels: every print is logged by the backend before it reaches the printer, so a
 * failed print can only be repeated as a reprint (with a reason) from the Collected tab.
 */
export function LabLabelPrinter({ children }: { children: React.ReactNode }) {
  const { mutate, isPending } = usePrintLabSampleLabels()

  const send = useCallback(
    (
      request: LabLabelPrintRequest,
      reprintReason: string | undefined,
      callbacks: {
        onSuccess: (labels: LoggedLabel[]) => void
        onError: (error: unknown) => void
      }
    ) =>
      mutate(
        {
          orderId: request.orderId,
          sampleIds: request.sampleIds,
          reprintReason,
        },
        {
          onSuccess: (view) =>
            callbacks.onSuccess(loggedLabels(view, request.sampleIds)),
          onError: callbacks.onError,
        }
      ),
    [mutate]
  )

  const { print, sendToPrinter, isPrinting, element } = useRawLabelPrintFlow({
    send,
    isPending,
    labelCount,
    errorText: labSampleErrorText,
    printCommands: printBarcodeLabels,
    jobName,
    reprintFrom: "from the Collected tab",
  })

  const printLogged = useCallback(
    (view: LabSampleCollection, sampleIds: number[]) => {
      void sendToPrinter(loggedLabels(view, sampleIds))
    },
    [sendToPrinter]
  )

  const value = useMemo(
    () => ({ print, printLogged, isPrinting }),
    [print, printLogged, isPrinting]
  )

  return (
    <LabLabelPrinterContext value={value}>
      {children}
      {element}
    </LabLabelPrinterContext>
  )
}

export function useLabLabelPrinter(): LabLabelPrinterValue {
  const value = useContext(LabLabelPrinterContext)
  if (!value) {
    throw new Error("useLabLabelPrinter must be used inside LabLabelPrinter")
  }
  return value
}
