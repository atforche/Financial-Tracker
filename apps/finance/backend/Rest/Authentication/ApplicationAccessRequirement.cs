using Microsoft.AspNetCore.Authorization;

namespace Rest.Authentication;

/// <summary>
/// Requires a role that may read, and for a change, a role that may write.
/// </summary>
internal sealed class ApplicationAccessRequirement : IAuthorizationRequirement;
