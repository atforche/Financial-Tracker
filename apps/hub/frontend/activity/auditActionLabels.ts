import { AuditActionModel } from "@/framework/data/api";

/**
 * How each kind of audit event is described.
 */
const auditActionLabels: Readonly<Record<AuditActionModel, string>> = {
  [AuditActionModel.InvitationCreated]: "Invited",
  [AuditActionModel.InvitationRevoked]: "Invitation revoked",
  [AuditActionModel.InvitationAccepted]: "Accepted invitation",
  [AuditActionModel.GrantAdded]: "Access given",
  [AuditActionModel.GrantRoleChanged]: "Role changed",
  [AuditActionModel.GrantRemoved]: "Access removed",
  [AuditActionModel.AdministratorAdded]: "Made administrator",
  [AuditActionModel.AdministratorRemoved]: "No longer administrator",
  [AuditActionModel.UserDisabled]: "Disabled",
  [AuditActionModel.UserEnabled]: "Enabled",
  [AuditActionModel.DevelopmentUserBootstrapped]: "Development user created",
};

export default auditActionLabels;
