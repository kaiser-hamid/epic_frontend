/**
 * Mirrors the backend Lab permission enum (`LabPermission`).
 * Values must match `sh_permissions` exactly. Add entries as screens are built.
 */
export const LabPermission = {
  SampleView: "lab.sample.view",
  SampleCollect: "lab.sample.collect",
  SampleSplit: "lab.sample.split",
  SampleLabelPrint: "lab.sample.print_label",
} as const

export type LabPermission = (typeof LabPermission)[keyof typeof LabPermission]
