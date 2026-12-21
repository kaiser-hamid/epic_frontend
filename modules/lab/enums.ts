/** A tube's status (backend `LabSampleStatus`). A cancelled tube is never listed. */
export const LabSampleStatus = {
  Pending: "pending",
  Collected: "collected",
  Cancelled: "cancelled",
} as const

export type LabSampleStatus =
  (typeof LabSampleStatus)[keyof typeof LabSampleStatus]

export const labSampleStatusLabels: Record<LabSampleStatus, string> = {
  pending: "Pending",
  collected: "Collected",
  cancelled: "Cancelled",
}
