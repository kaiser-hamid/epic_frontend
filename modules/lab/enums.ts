/** A tube's status (backend `LabSampleStatus`). A cancelled tube is never listed. */
export const LabSampleStatus = {
  NotCollected: "not_collected",
  Collected: "collected",
  Cancelled: "cancelled",
} as const

export type LabSampleStatus =
  (typeof LabSampleStatus)[keyof typeof LabSampleStatus]

export const labSampleStatusLabels: Record<LabSampleStatus, string> = {
  not_collected: "Not Collected",
  collected: "Collected",
  cancelled: "Cancelled",
}
