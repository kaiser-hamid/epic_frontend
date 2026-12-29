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
  /** Patient Demography: correct a patient's details (never the patient no). */
  PatientUpdate: "sh.patient.update",
  BillingView: "sh.billing.view",
  BillingCreate: "sh.billing.create",
  BillingPrint: "sh.billing.print",
  BillingCancel: "sh.billing.cancel",
  /** Exam Cancel: take exams (and their needles, tubes, urgent item) off an issued bill. */
  BillingItemCancel: "sh.billing.item.cancel",
  /** Exam Add: add exams to a saved bill at its discount and take cash for them. */
  BillingItemAdd: "sh.billing.item.add",
  /** Exam Add approvals: decide the discount on added exams. */
  BillingItemAddApprove: "sh.billing.item.add.approve",
  /** Post Order Discount: an extra discount on top of a bill's policy; closes its pending Exam Adds. */
  BillingDiscountChange: "sh.billing.discount.change",
  /** Referral Change: a bill's referring doctor (or self referral) and second doctor. */
  BillingReferralChange: "sh.billing.referral.change",
  /** Order Update: remarks, marketing staff reference, exam display (proxy) names. */
  BillingUpdate: "sh.billing.update",
  /** Due Collection: take a bill's due in cash. */
  BillingDueCollect: "sh.billing.due.collect",
  /** Refund Only: pay back a bill's refund due in cash. */
  BillingRefund: "sh.billing.refund",
  /** Refunded list, Refund due tab: bills owing the patient money back. */
  BillingRefundDueView: "sh.billing.refund.due.view",
  /** Refunded list, Refunded tab: bills with a refund paid. */
  BillingRefundDoneView: "sh.billing.refund.done.view",
  BillingDiscountApproveStaff: "sh.billing.discount.approve.staff",
  BillingDiscountApproveSisterConcern:
    "sh.billing.discount.approve.sister_concern",
  BillingDiscountApproveVendor: "sh.billing.discount.approve.vendor",
  BillingDiscountApproveRequested: "sh.billing.discount.approve.requested",
  DoctorCreate: "sh.doctor.create",
  SmsLogView: "sh.sms_log.view",
  /** Miscellaneous > Barcode & Label: the GoDEX label designs. */
  BarcodeLabelView: "sh.barcode_label.view",
  BarcodeLabelManage: "sh.barcode_label.manage",
  DiscountReferenceView: "sh.discount_reference.view",
  DiscountReferenceManage: "sh.discount_reference.manage",
  HealthPackageView: "sh.health_package.view",
  HealthPackageManage: "sh.health_package.manage",
  /** Marketing > Corporate Checkups: the companies, their exam groups and employees. */
  CorporateCheckupView: "sh.corporate_checkup.view",
  CorporateCheckupManage: "sh.corporate_checkup.manage",
  DiscountPolicyView: "sh.discount_policy.view",
  DiscountPolicyManage: "sh.discount_policy.manage",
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
/** The Refunded list opens for staff who may see either of its tabs. */
export const refundListPermissions = [
  SharedPermission.BillingRefundDueView,
  SharedPermission.BillingRefundDoneView,
] as const

export const discountApprovalPermissions = [
  SharedPermission.BillingDiscountApproveStaff,
  SharedPermission.BillingDiscountApproveSisterConcern,
  SharedPermission.BillingDiscountApproveVendor,
  SharedPermission.BillingDiscountApproveRequested,
] as const
