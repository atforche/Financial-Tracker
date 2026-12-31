namespace Domain.Users;

/// <summary>
/// A user's access to one app, with their role in it.
/// </summary>
public sealed class AppGrant
{
    /// <summary>
    /// User the grant belongs to.
    /// </summary>
    public Guid UserId { get; private set; }

    /// <summary>
    /// App the grant is for.
    /// </summary>
    public string AppId { get; private set; }

    /// <summary>
    /// The user's role in the app.
    /// </summary>
    public string Role { get; private set; }

    /// <summary>
    /// UTC time at which the grant was made or its role last changed.
    /// </summary>
    public DateTime GrantedAt { get; private set; }

    /// <summary>
    /// Administrator who made the grant, or <see langword="null"/> when it came from an invitation or the system.
    /// </summary>
    public Guid? GrantedByUserId { get; private set; }

    /// <summary>
    /// Constructs a new instance of this class.
    /// </summary>
    internal AppGrant(Guid userId, string appId, string role, DateTime grantedAt, Guid? grantedByUserId)
    {
        UserId = userId;
        AppId = appId;
        Role = role;
        GrantedAt = grantedAt;
        GrantedByUserId = grantedByUserId;
    }

    /// <summary>
    /// Constructs a new instance of this class for Entity Framework Core.
    /// </summary>
    private AppGrant()
    {
        AppId = "";
        Role = "";
    }

    /// <summary>
    /// Changes the role and records who changed it.
    /// </summary>
    internal void ChangeRole(string role, DateTime changedAt, Guid? changedByUserId)
    {
        Role = role;
        GrantedAt = changedAt;
        GrantedByUserId = changedByUserId;
    }
}
