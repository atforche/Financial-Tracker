namespace Domain.Users;

/// <summary>
/// A person who can sign in to the suite, identified by their Google account.
/// </summary>
public sealed class User
{
    private readonly List<AppGrant> _grants = [];

    /// <summary>
    /// Identifier, used as the subject of every token issued for the user.
    /// </summary>
    public Guid Id { get; private set; }

    /// <summary>
    /// Immutable Google subject used as the durable identity key.
    /// </summary>
    public string GoogleSubject { get; private set; }

    /// <summary>
    /// Current email address supplied by Google.
    /// </summary>
    public string Email { get; private set; }

    /// <summary>
    /// Normalized email address used for matching.
    /// </summary>
    public string NormalizedEmail { get; private set; }

    /// <summary>
    /// Optional display name supplied by Google.
    /// </summary>
    public string? DisplayName { get; private set; }

    /// <summary>
    /// Whether the user administers the suite: its users, invitations, and grants.
    /// </summary>
    public bool IsAdministrator { get; private set; }

    /// <summary>
    /// Whether the user may sign in.
    /// </summary>
    public UserStatus Status { get; private set; }

    /// <summary>
    /// UTC time at which the user was created.
    /// </summary>
    public DateTime CreatedAt { get; private set; }

    /// <summary>
    /// UTC time at which the user's invitation was accepted.
    /// </summary>
    public DateTime ActivatedAt { get; private set; }

    /// <summary>
    /// UTC time of the most recent sign-in.
    /// </summary>
    public DateTime? LastSignInAt { get; private set; }

    /// <summary>
    /// UTC time at which the user was last changed.
    /// </summary>
    public DateTime UpdatedAt { get; private set; }

    /// <summary>
    /// The apps the user may use, with their role in each.
    /// </summary>
    public IReadOnlyCollection<AppGrant> Grants => _grants;

    /// <summary>
    /// Constructs a new instance of this class.
    /// </summary>
    internal User(
        string googleSubject,
        string email,
        string normalizedEmail,
        string? displayName,
        bool isAdministrator,
        DateTime createdAt)
    {
        Id = Guid.NewGuid();
        GoogleSubject = googleSubject;
        Email = email;
        NormalizedEmail = normalizedEmail;
        DisplayName = displayName;
        IsAdministrator = isAdministrator;
        Status = UserStatus.Active;
        CreatedAt = createdAt;
        ActivatedAt = createdAt;
        LastSignInAt = createdAt;
        UpdatedAt = createdAt;
    }

    /// <summary>
    /// Constructs a new instance of this class for Entity Framework Core.
    /// </summary>
    private User()
    {
        GoogleSubject = "";
        Email = "";
        NormalizedEmail = "";
    }

    /// <summary>
    /// Gets the user's grant for an app, or <see langword="null"/> when they have none.
    /// </summary>
    public AppGrant? GetGrant(string appId) =>
        _grants.SingleOrDefault(grant => string.Equals(grant.AppId, appId, StringComparison.Ordinal));

    /// <summary>
    /// Updates the profile with the latest information from Google.
    /// </summary>
    internal void RefreshProviderProfile(string email, string normalizedEmail, string? displayName, DateTime signInAt)
    {
        Email = email;
        NormalizedEmail = normalizedEmail;
        DisplayName = displayName;
        LastSignInAt = signInAt;
        UpdatedAt = signInAt;
    }

    /// <summary>
    /// Grants an app, or changes the role of an existing grant.
    /// </summary>
    internal void SetGrant(string appId, string role, DateTime changedAt, Guid? changedByUserId)
    {
        AppGrant? grant = GetGrant(appId);
        if (grant == null)
        {
            _grants.Add(new AppGrant(Id, appId, role, changedAt, changedByUserId));
        }
        else
        {
            grant.ChangeRole(role, changedAt, changedByUserId);
        }
        UpdatedAt = changedAt;
    }

    /// <summary>
    /// Removes the grant for an app.
    /// </summary>
    internal void RemoveGrant(AppGrant grant, DateTime changedAt)
    {
        _ = _grants.Remove(grant);
        UpdatedAt = changedAt;
    }

    /// <summary>
    /// Adds or removes the administrator flag.
    /// </summary>
    internal void SetAdministrator(bool isAdministrator, DateTime changedAt)
    {
        IsAdministrator = isAdministrator;
        UpdatedAt = changedAt;
    }

    /// <summary>
    /// Disables the user.
    /// </summary>
    internal void Disable(DateTime changedAt)
    {
        Status = UserStatus.Disabled;
        UpdatedAt = changedAt;
    }

    /// <summary>
    /// Enables the user.
    /// </summary>
    internal void Enable(DateTime changedAt)
    {
        Status = UserStatus.Active;
        UpdatedAt = changedAt;
    }

    /// <summary>
    /// Recreates a user imported from another database, keeping its identifier and history.
    /// </summary>
    internal static User Import(
        Guid id,
        string googleSubject,
        string email,
        string normalizedEmail,
        string? displayName,
        bool isAdministrator,
        UserStatus status,
        DateTime createdAt,
        DateTime activatedAt,
        DateTime? lastSignInAt,
        DateTime updatedAt) => new()
        {
            Id = id,
            GoogleSubject = googleSubject,
            Email = email,
            NormalizedEmail = normalizedEmail,
            DisplayName = displayName,
            IsAdministrator = isAdministrator,
            Status = status,
            CreatedAt = createdAt,
            ActivatedAt = activatedAt,
            LastSignInAt = lastSignInAt,
            UpdatedAt = updatedAt,
        };
}
