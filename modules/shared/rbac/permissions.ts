/**
 * Mirrors the backend Shared permission enum (`Modules\Shared\Rbac\Enums\SharedPermission`).
 * Values must match `sh_permissions` exactly.
 */
export const SharedPermission = {
  UserView: "sh.user.view",
  UserCreate: "sh.user.create",
  UserUpdate: "sh.user.update",
  UserDeactivate: "sh.user.deactivate",
  UserResetPassword: "sh.user.reset_password",
  UserUnlock: "sh.user.unlock",
  UserForceLogout: "sh.user.force_logout",
  UserAssignPermissions: "sh.user.assign_permissions",
  RoleView: "sh.role.view",
  RoleManage: "sh.role.manage",
  PatientView: "sh.patient.view",
  PatientCreate: "sh.patient.create",
  BillingView: "sh.billing.view",
  BillingCreate: "sh.billing.create",
  BillingPrint: "sh.billing.print",
  BillingCancel: "sh.billing.cancel",
  /** Order Update: remarks, marketing staff reference, exam display (proxy) names. */
  BillingUpdate: "sh.billing.update",
  /** Due Collection: take a bill's due in cash. */
  BillingDueCollect: "sh.billing.due.collect",
  BillingDiscountApproveStaff: "sh.billing.discount.approve.staff",
  BillingDiscountApproveSisterConcern:
    "sh.billing.discount.approve.sister_concern",
  BillingDiscountApproveVendor: "sh.billing.discount.approve.vendor",
  BillingDiscountApproveRequested: "sh.billing.discount.approve.requested",
  DoctorCreate: "sh.doctor.create",
  SmsLogView: "sh.sms_log.view",
  DiscountReferenceView: "sh.discount_reference.view",
  DiscountReferenceManage: "sh.discount_reference.manage",
  TestItemView: "sh.test_item.view",
  TestItemCreate: "sh.test_item.create",
  TestItemUpdate: "sh.test_item.update",
  DepartmentView: "sh.department.view",
  DepartmentCreate: "sh.department.create",
  DepartmentUpdate: "sh.department.update",
} as const

export type SharedPermission =
  (typeof SharedPermission)[keyof typeof SharedPermission]

/** Any one of these opens the cash in-charge's discount approvals (one per kind of approval). */
export const discountApprovalPermissions = [
  SharedPermission.BillingDiscountApproveStaff,
  SharedPermission.BillingDiscountApproveSisterConcern,
  SharedPermission.BillingDiscountApproveVendor,
  SharedPermission.BillingDiscountApproveRequested,
] as const
