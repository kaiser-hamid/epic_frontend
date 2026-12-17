/** The Marketing > Corporate Checkups pages. */
export const checkupCompanyListHref = "/marketing/corporate-checkups"

/** The base of a company's pages (it redirects to the list: its details are a popup there). */
export function checkupCompanyHref(companyId: number): string {
  return `${checkupCompanyListHref}/${companyId}`
}

export function checkupCompanyEmployeesHref(companyId: number): string {
  return `${checkupCompanyHref(companyId)}/employees`
}

export function checkupCompanyGroupsHref(companyId: number): string {
  return `${checkupCompanyHref(companyId)}/groups`
}

/** A group's edit page, or the new group page without `groupId`. */
export function checkupGroupHref(companyId: number, groupId?: number): string {
  const groups = checkupCompanyGroupsHref(companyId)
  return groupId === undefined ? `${groups}/new` : `${groups}/${groupId}/edit`
}
