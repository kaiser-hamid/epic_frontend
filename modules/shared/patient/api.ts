import { apiClient } from "@/lib/api-client"
import { emptyToNull } from "@/lib/utils"
import type {
  ListParams,
  PaginatedResponse,
  ResourceResponse,
} from "@/lib/api-types"
import type { PatientDetailsValues } from "@/modules/shared/patient/schemas"
import type { Patient } from "@/modules/shared/patient/types"

const basePath = "/api/patients"

/** Search by patient no, name or phone (`filter[search]`). */
export async function searchPatients(search: string): Promise<Patient[]> {
  const response = await apiClient.get<PaginatedResponse<Patient>>(basePath, {
    params: { filter: { search }, per_page: 10 },
  })
  return response.data.data
}

/**
 * Exact phone match across branches, newest first, at most 10. Family members can share a
 * number, so this can return several. Ages are as of today.
 */
export async function findPatientsByPhone(phone: string): Promise<Patient[]> {
  const response = await apiClient.get<ResourceResponse<Patient[]>>(
    `${basePath}/lookup`,
    { params: { phone } }
  )
  return response.data.data
}

export async function getPatient(id: number): Promise<Patient> {
  const response = await apiClient.get<ResourceResponse<Patient>>(
    `${basePath}/${id}`
  )
  return response.data.data
}

export type PatientListParams = Omit<ListParams, "filter" | "include"> & {
  filter?: {
    /** Exact patient no. */
    patient_no?: string | null
    /** Part of the name, phone or address (also the patient no or national id). */
    search?: string | null
  }
}

/** Patients of every branch, newest first by default. */
export async function listPatients(
  params: PatientListParams
): Promise<PaginatedResponse<Patient>> {
  const response = await apiClient.get<PaginatedResponse<Patient>>(basePath, {
    params,
  })
  return response.data
}

/**
 * Patient Demography: saves the patient's whole record (never the patient no). The date of birth
 * wins over the age; the server keeps them consistent.
 */
export async function updatePatient({
  id,
  values,
}: {
  id: number
  values: PatientDetailsValues
}): Promise<Patient> {
  const response = await apiClient.put<ResourceResponse<Patient>>(
    `${basePath}/${id}`,
    {
      title: values.title || null,
      name: values.name.trim(),
      age_years: values.age_years ?? null,
      age_months: values.age_months ?? null,
      age_days: values.age_days ?? null,
      date_of_birth: values.date_of_birth || null,
      gender: values.gender || null,
      marital_status: values.marital_status || null,
      blood_group: values.blood_group || null,
      phone: emptyToNull(values.phone),
      address: emptyToNull(values.address),
      national_id: emptyToNull(values.national_id),
    }
  )
  return response.data.data
}
