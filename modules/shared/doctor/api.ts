import { apiClient } from "@/lib/api-client"
import type { ResourceResponse } from "@/lib/api-types"
import { emptyToNull } from "@/lib/utils"
import type { NewDoctorValues } from "@/modules/shared/doctor/schemas"
import type { Doctor, DoctorDepartment } from "@/modules/shared/doctor/types"

/** Active doctors whose code or name contains `search`; exact code first, at most 20. */
export async function lookupDoctors(search: string): Promise<Doctor[]> {
  const response = await apiClient.get<ResourceResponse<Doctor[]>>(
    "/api/doctors/lookup",
    { params: { search } }
  )
  return response.data.data
}

/** Active doctor departments, by title. */
export async function listDoctorDepartments(): Promise<DoctorDepartment[]> {
  const response = await apiClient.get<ResourceResponse<DoctorDepartment[]>>(
    "/api/doctor-departments"
  )
  return response.data.data
}

/** Adds an active doctor; the backend generates the code (`DMD00001`). */
export async function createDoctor(values: NewDoctorValues): Promise<Doctor> {
  const response = await apiClient.post<ResourceResponse<Doctor>>(
    "/api/doctors",
    {
      department_id: Number(values.department_id),
      name: values.name.trim(),
      degree: values.degree.trim(),
      address: emptyToNull(values.address),
      phone: emptyToNull(values.phone),
    }
  )
  return response.data.data
}
