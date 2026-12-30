using System.Net;

namespace Tests.Support;

/// <summary>
/// Tokens, or the error, from the identity service's token endpoint.
/// </summary>
internal sealed record TokenResult(HttpStatusCode Status, string? AccessToken, string? RefreshToken, string? IdentityToken, string? Error);
