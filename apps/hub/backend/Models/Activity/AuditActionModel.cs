namespace Models.Activity;

/// <summary>
/// A change recorded in the audit log, in the REST API.
/// </summary>
public enum AuditActionModel
{
    /// <summary>
    /// An invitation was created.
    /// </summary>
    InvitationCreated,

    /// <summary>
    /// An invitation was revoked.
    /// </summary>
    InvitationRevoked,

    /// <summary>
    /// An invitation was accepted at a first sign-in.
    /// </summary>
    InvitationAccepted,

    /// <summary>
    /// A user was granted an app.
    /// </summary>
    GrantAdded,

    /// <summary>
    /// A user's role in an app was changed.
    /// </summary>
    GrantRoleChanged,

    /// <summary>
    /// A user's access to an app was removed.
    /// </summary>
    GrantRemoved,

    /// <summary>
    /// A user became an administrator.
    /// </summary>
    AdministratorAdded,

    /// <summary>
    /// A user stopped being an administrator.
    /// </summary>
    AdministratorRemoved,

    /// <summary>
    /// A user was disabled.
    /// </summary>
    UserDisabled,

    /// <summary>
    /// A user was enabled.
    /// </summary>
    UserEnabled,

    /// <summary>
    /// A user was created for local development.
    /// </summary>
    DevelopmentUserBootstrapped,
}
