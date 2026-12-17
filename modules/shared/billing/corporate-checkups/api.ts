import { apiClient } from "@/lib/api-client"
import type {
  ListParams,
  PaginatedResponse,
  ResourceResponse,
} from "@/lib/api-types"
import { toFormData } from "@/lib/form-data"
import { emptyToNull } from "@/lib/utils"
import type {
  CheckupGroupOutput,
  CorporateEmployeeValues,
} from "@/modules/shared/billing/corporate-checkups/schemas"
import { checkupCompanyList } from "@/modules/shared/billing/corporate-checkups/schemas"
import type {
  CheckupCompany,
  CheckupCompanyFilters,
  CheckupGroup,
  CheckupGroupFilters,
  CorporateEmployee,
  CorporateEmployeeFilters,
} from "@/modules/shared/billing/corporate-checkups/types"
import { toDiscountReferencePayload } from "@/modules/shared/billing/discount-references/api"
import type { DiscountReferenceValues } from "@/modules/shared/billing/discount-references/schemas"
import type { HealthPackageQuoteInput } from "@/modules/shared/billing/health-packages/api"
import type { HealthPackageQuote } from "@/modules/shared/billing/health-packages/types"
import { packageItems } from "@/modules/shared/billing/health-packages/schemas"
import type { CollectionItem } from "@/modules/shared/billing/invoices/api"

const basePath = "/api/billing/corporate-checkups"

export type CheckupCompanyListParams = Omit<
  ListParams,
  "filter" | "include"
> & {
  filter?: CheckupCompanyFilters
}

/** The corporates engaged for the pre-health checkup, with their counts, by name unless `sort` says otherwise. */
export async function listCheckupCompanies(
  params: CheckupCompanyListParams
): Promise<PaginatedResponse<CheckupCompany>> {
  const response = await apiClient.get<PaginatedResponse<CheckupCompany>>(
    basePath,
    { params }
  )
  return response.data
}

/** 404 for a corporate engaged for the discount only. */
export async function getCheckupCompany(id: number): Promise<CheckupCompany> {
  const response = await apiClient.get<ResourceResponse<CheckupCompany>>(
    `${basePath}/${id}`
  )
  return response.data.data
}

/**
 * Adds a corporate to the corporates list (the same list as Discount Beneficiaries >
 * Corporates); its scope says whether it also gets the Corporate Patient discount.
 */
export async function createCheckupCompany(
  values: DiscountReferenceValues
): Promise<CheckupCompany> {
  const response = await apiClient.post<ResourceResponse<CheckupCompany>>(
    basePath,
    toDiscountReferencePayload(checkupCompanyList, values)
  )
  return response.data.data
}

export type UpdateCheckupCompanyInput = {
  id: number
  values: DiscountReferenceValues
}

/** Edits every field. The scope can't drop the checkup while the company has groups or employees. */
export async function updateCheckupCompany({
  id,
  values,
}: UpdateCheckupCompanyInput): Promise<CheckupCompany> {
  const response = await apiClient.put<ResourceResponse<CheckupCompany>>(
    `${basePath}/${id}`,
    toDiscountReferencePayload(checkupCompanyList, values)
  )
  return response.data.data
}

export type CheckupGroupListParams = { filter?: CheckupGroupFilters }

/** Every exam group of the company (not paginated), by name, with its employee count. */
export async function listCheckupGroups(
  companyId: number,
  params: CheckupGroupListParams = {}
): Promise<CheckupGroup[]> {
  const response = await apiClient.get<ResourceResponse<CheckupGroup[]>>(
    `${basePath}/${companyId}/groups`,
    { params }
  )
  return response.data.data
}

export async function getCheckupGroup(
  companyId: number,
  groupId: number
): Promise<CheckupGroup> {
  const response = await apiClient.get<ResourceResponse<CheckupGroup>>(
    `${basePath}/${companyId}/groups/${groupId}`
  )
  return response.data.data
}

/** Form values → body (PUT takes every field each time). The price goes in paisa. */
export function toCheckupGroupPayload(values: CheckupGroupOutput) {
  return {
    name: values.name.trim(),
    items: packageItems(values),
    package_price: Math.round(values.package_price * 100),
    delivery_hours: values.delivery_hours,
    is_active: values.is_active,
  }
}

export type CreateCheckupGroupInput = {
  companyId: number
  values: CheckupGroupOutput
  idempotencyKey: string
}

/**
 * Adds an exam group to the company. `COLLECTION_ITEMS_MISMATCH` when its needles and tubes are
 * not the ones its exams need; a resubmitted form returns the group already saved.
 */
export async function createCheckupGroup({
  companyId,
  values,
  idempotencyKey,
}: CreateCheckupGroupInput): Promise<CheckupGroup> {
  const response = await apiClient.post<ResourceResponse<CheckupGroup>>(
    `${basePath}/${companyId}/groups`,
    { ...toCheckupGroupPayload(values), idempotency_key: idempotencyKey }
  )
  return response.data.data
}

export type UpdateCheckupGroupInput = {
  companyId: number
  id: number
  values: CheckupGroupOutput
}

/** Edits every field, the status included. Bills already issued keep what they were billed with. */
export async function updateCheckupGroup({
  companyId,
  id,
  values,
}: UpdateCheckupGroupInput): Promise<CheckupGroup> {
  const response = await apiClient.put<ResourceResponse<CheckupGroup>>(
    `${basePath}/${companyId}/groups/${id}`,
    toCheckupGroupPayload(values)
  )
  return response.data.data
}

/** The group form's items and price (paisa) → their totals at today's rates. Nothing is saved. */
export async function quoteCheckupGroup(
  input: HealthPackageQuoteInput
): Promise<HealthPackageQuote> {
  const response = await apiClient.post<ResourceResponse<HealthPackageQuote>>(
    `${basePath}/groups/quote`,
    input
  )
  return response.data.data
}

/** Add Vacuette on the group form: the needle and tubes the exams need (an adult's needle). */
export async function getCheckupGroupCollectionItems(
  examIds: readonly number[]
): Promise<CollectionItem[]> {
  const response = await apiClient.post<ResourceResponse<CollectionItem[]>>(
    `${basePath}/groups/collection-items`,
    { items: examIds.map((id) => ({ test_item_id: id, quantity: 1 })) }
  )
  return response.data.data
}

export type CorporateEmployeeListParams = Omit<
  ListParams,
  "filter" | "include"
> & {
  filter?: CorporateEmployeeFilters
}

/** The company's employees, deleted ones left out, by name unless `sort` says otherwise. */
export async function listCorporateEmployees(
  companyId: number,
  params: CorporateEmployeeListParams
): Promise<PaginatedResponse<CorporateEmployee>> {
  const response = await apiClient.get<PaginatedResponse<CorporateEmployee>>(
    `${basePath}/${companyId}/employees`,
    { params }
  )
  return response.data
}

/** Form values → body (PUT takes every field each time). */
export function toCorporateEmployeePayload(values: CorporateEmployeeValues) {
  return {
    employee_code: values.employee_code.trim(),
    name: values.name.trim(),
    phone: values.phone.trim(),
    gender: values.gender,
    age_years: values.age_years ?? null,
    date_of_birth: emptyToNull(values.date_of_birth),
    designation: values.designation.trim(),
    corporate_checkup_group_id: Number(values.group_id),
    blood_group: emptyToNull(values.blood_group),
    national_id: emptyToNull(values.national_id),
    is_active: values.is_active,
  }
}

export type CreateCorporateEmployeeInput = {
  companyId: number
  values: CorporateEmployeeValues
  idempotencyKey: string
}

export async function createCorporateEmployee({
  companyId,
  values,
  idempotencyKey,
}: CreateCorporateEmployeeInput): Promise<CorporateEmployee> {
  const response = await apiClient.post<ResourceResponse<CorporateEmployee>>(
    `${basePath}/${companyId}/employees`,
    { ...toCorporateEmployeePayload(values), idempotency_key: idempotencyKey }
  )
  return response.data.data
}

export type UpdateCorporateEmployeeInput = {
  companyId: number
  id: number
  values: CorporateEmployeeValues
}

/** `CORPORATE_EMPLOYEE_LOCKED` once the employee has a checkup bill. */
export async function updateCorporateEmployee({
  companyId,
  id,
  values,
}: UpdateCorporateEmployeeInput): Promise<CorporateEmployee> {
  const response = await apiClient.put<ResourceResponse<CorporateEmployee>>(
    `${basePath}/${companyId}/employees/${id}`,
    toCorporateEmployeePayload(values)
  )
  return response.data.data
}

export type DeleteCorporateEmployeeInput = { companyId: number; id: number }

/** `CORPORATE_EMPLOYEE_LOCKED` once the employee has a checkup bill. 204. */
export async function deleteCorporateEmployee({
  companyId,
  id,
}: DeleteCorporateEmployeeInput): Promise<void> {
  await apiClient.delete(`${basePath}/${companyId}/employees/${id}`)
}

export type ImportCorporateEmployeesInput = { companyId: number; file: File }

/**
 * Adds the sheet's employees (.xlsx or .csv, the template's columns), all or none: a bad row
 * fails the whole file with `VALIDATION_FAILED`, its errors keyed `rows.{row}.{column}` (or
 * `file`). Returns how many were added.
 */
export async function importCorporateEmployees({
  companyId,
  file,
}: ImportCorporateEmployeesInput): Promise<{ imported: number }> {
  const response = await apiClient.post<ResourceResponse<{ imported: number }>>(
    `${basePath}/${companyId}/employees/import`,
    toFormData({ file })
  )
  return response.data.data
}

/** The import template (.xlsx): the column headings, and a Help sheet with the company's active groups. */
export async function downloadCorporateEmployeeTemplate(
  companyId: number
): Promise<Blob> {
  const response = await apiClient.get<Blob>(
    `${basePath}/${companyId}/employees/template`,
    { responseType: "blob" }
  )
  return response.data
}
