/** `DoctorResource` (lookup row, and the doctor just added). */
export type Doctor = {
  id: number
  code: string
  name: string
  degree: string | null
  address: string | null
  phone: string | null
}

/** `DoctorDepartmentResource`: a department option of the add-doctor form. */
export type DoctorDepartment = {
  id: number
  code: string
  title: string
  /** The two letters inside its doctors' codes (`DMD00001`). */
  numbering_code: string
}
