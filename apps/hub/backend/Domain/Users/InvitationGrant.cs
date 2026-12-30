namespace Domain.Users;

/// <summary>
/// An app, and the role in it, that an invitation grants when accepted.
/// </summary>
/// <param name="AppId">App the grant is for.</param>
/// <param name="Role">Role in the app.</param>
public sealed record InvitationGrant(string AppId, string Role);
