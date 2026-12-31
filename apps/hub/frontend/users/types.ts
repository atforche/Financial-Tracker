import type { components } from "@/framework/data/api";

/**
 * A user, as the identity service returns them.
 */
type User = components["schemas"]["UserModel"];

/**
 * An invitation, as the identity service returns it.
 */
type Invitation = components["schemas"]["InvitationModel"];

/**
 * An app in the suite, with the roles a grant for it can name.
 */
type App = components["schemas"]["AppModel"];

/**
 * An app and the role a user or invitation has in it.
 */
type Grant = components["schemas"]["GrantModel"];

/**
 * An entry in the audit log.
 */
type AuditEvent = components["schemas"]["AuditEventModel"];

export type { App, AuditEvent, Grant, Invitation, User };
