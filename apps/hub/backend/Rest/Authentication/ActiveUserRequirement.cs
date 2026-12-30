using Microsoft.AspNetCore.Authorization;

namespace Rest.Authentication;

/// <summary>
/// Requires that the token belongs to an active user.
/// </summary>
internal sealed class ActiveUserRequirement : IAuthorizationRequirement;
