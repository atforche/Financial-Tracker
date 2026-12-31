namespace Domain.Users;

/// <summary>
/// Permission for a Google account with a given email address to sign in for the first time.
/// </summary>
public sealed class Invitation
{
    private readonly List<InvitationGrant> _grants = [];

    /// <summary>
    /// Identifier for this invitation.
    /// </summary>
    public Guid Id { get; private set; }

    /// <summary>
    /// Email address shown to administrators and matched at first sign-in.
    /// </summary>
    public string Email { get; private set; }

    /// <summary>
    /// Normalized email address used for matching.
    /// </summary>
    public string NormalizedEmail { get; private set; }

    /// <summary>
    /// Whether the new user becomes an administrator.
    /// </summary>
    public bool IsAdministrator { get; private set; }

    /// <summary>
    /// The apps the new user is granted, with their role in each.
    /// </summary>
    public IReadOnlyCollection<InvitationGrant> Grants => _grants;

    /// <summary>
    /// Current lifecycle status.
    /// </summary>
    public InvitationStatus Status { get; private set; }

    /// <summary>
    /// UTC time at which the invitation was created.
    /// </summary>
    public DateTime CreatedAt { get; private set; }

    /// <summary>
    /// Optional UTC time after which the invitation can no longer be accepted.
    /// </summary>
    public DateTime? ExpiresAt { get; private set; }

    /// <summary>
    /// Administrator who created the invitation, or <see langword="null"/> for the bootstrap invitation.
    /// </summary>
    public Guid? InvitedByUserId { get; private set; }

    /// <summary>
    /// UTC time at which the invitation was accepted.
    /// </summary>
    public DateTime? AcceptedAt { get; private set; }

    /// <summary>
    /// User created by accepting the invitation.
    /// </summary>
    public Guid? AcceptedByUserId { get; private set; }

    /// <summary>
    /// UTC time at which the invitation was revoked.
    /// </summary>
    public DateTime? RevokedAt { get; private set; }

    /// <summary>
    /// Administrator who revoked the invitation.
    /// </summary>
    public Guid? RevokedByUserId { get; private set; }

    /// <summary>
    /// Constructs a new instance of this class.
    /// </summary>
    internal Invitation(
        string email,
        string normalizedEmail,
        bool isAdministrator,
        IEnumerable<InvitationGrant> grants,
        DateTime? expiresAt,
        Guid? invitedByUserId,
        DateTime createdAt)
    {
        Id = Guid.NewGuid();
        Email = email;
        NormalizedEmail = normalizedEmail;
        IsAdministrator = isAdministrator;
        _grants.AddRange(grants);
        Status = InvitationStatus.Pending;
        CreatedAt = createdAt;
        ExpiresAt = expiresAt;
        InvitedByUserId = invitedByUserId;
    }

    /// <summary>
    /// Constructs a new instance of this class for Entity Framework Core.
    /// </summary>
    private Invitation()
    {
        Email = "";
        NormalizedEmail = "";
    }

    /// <summary>
    /// Determines whether the invitation is pending and has not expired.
    /// </summary>
    public bool IsAcceptable(DateTime now) => Status == InvitationStatus.Pending
        && (!ExpiresAt.HasValue || ExpiresAt.Value > now);

    /// <summary>
    /// Marks the invitation as accepted by a new user.
    /// </summary>
    internal void Accept(Guid userId, DateTime acceptedAt)
    {
        Status = InvitationStatus.Accepted;
        AcceptedAt = acceptedAt;
        AcceptedByUserId = userId;
    }

    /// <summary>
    /// Marks the invitation as revoked by an administrator.
    /// </summary>
    internal void Revoke(Guid revokedByUserId, DateTime revokedAt)
    {
        Status = InvitationStatus.Revoked;
        RevokedAt = revokedAt;
        RevokedByUserId = revokedByUserId;
    }

    /// <summary>
    /// Recreates an invitation imported from another database, keeping its identifier and history.
    /// </summary>
    internal static Invitation Import(
        Guid id,
        string email,
        string normalizedEmail,
        bool isAdministrator,
        IEnumerable<InvitationGrant> grants,
        InvitationStatus status,
        DateTime createdAt,
        DateTime? expiresAt,
        Guid? invitedByUserId,
        (DateTime? At, Guid? ByUserId) accepted,
        (DateTime? At, Guid? ByUserId) revoked)
    {
        Invitation invitation = new()
        {
            Id = id,
            Email = email,
            NormalizedEmail = normalizedEmail,
            IsAdministrator = isAdministrator,
            Status = status,
            CreatedAt = createdAt,
            ExpiresAt = expiresAt,
            InvitedByUserId = invitedByUserId,
            AcceptedAt = accepted.At,
            AcceptedByUserId = accepted.ByUserId,
            RevokedAt = revoked.At,
            RevokedByUserId = revoked.ByUserId,
        };
        invitation._grants.AddRange(grants);
        return invitation;
    }
}
