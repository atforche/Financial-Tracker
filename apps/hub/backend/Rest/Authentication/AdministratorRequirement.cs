using Microsoft.AspNetCore.Authorization;

namespace Rest.Authentication;

/// <summary>
/// Requires that the token belongs to an active administrator.
/// </summary>
internal sealed class AdministratorRequirement : IAuthorizationRequirement;
