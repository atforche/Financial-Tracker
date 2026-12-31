using System.Diagnostics.CodeAnalysis;
using Domain.Users;
using Microsoft.AspNetCore;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using OpenIddict.Abstractions;
using OpenIddict.Server.AspNetCore;
using Rest.Apps;
using static OpenIddict.Abstractions.OpenIddictConstants;

namespace Rest.Authentication;

/// <summary>
/// The OpenID Connect endpoints. OpenIddict validates each request first, then passes it here to apply the suite's
/// rules.
/// </summary>
// Not an [ApiController]: these are browser endpoints, and since .NET 10 the cookie handler answers API endpoints
// with 401 instead of redirecting to sign in.
[Route("/connect")]
[AllowAnonymous]
[ApiExplorerSettings(IgnoreApi = true)]
public sealed class AuthorizationController(
    IUserRepository userRepository,
    IOpenIddictAuthorizationManager authorizationManager,
    IOpenIddictTokenManager tokenManager,
    EnvironmentManager environmentManager,
    TimeProvider timeProvider) : ControllerBase
{
    /// <summary>
    /// Issues an authorization code to an app for a signed-in user who may use it, signing them in first if needed.
    /// </summary>
    [AcceptVerbs("GET", "POST")]
    [Route("authorize")]
    public async Task<IActionResult> AuthorizeAsync()
    {
        OpenIddictRequest request = HttpContext.GetOpenIddictServerRequest()
            ?? throw new InvalidOperationException("The OpenID Connect request could not be read.");
        AuthenticateResult session = await HttpContext.AuthenticateAsync(HubSession.Scheme);
        if (!HubSession.TryRead(session.Principal, out Guid userId, out DateTimeOffset signedInAt)
            || IsExpired(signedInAt)
            || request.HasPromptValue(PromptValues.Login))
        {
            string returnUrl = Request.PathBase + Request.Path + QueryString.Create(
                Request.HasFormContentType ? Request.Form.ToList() : Request.Query.ToList());
            return Challenge(
                new AuthenticationProperties { RedirectUri = returnUrl },
                environmentManager.UsesDevelopmentAuthentication ? HubSession.Scheme : HubAuthenticationDefaults.GoogleScheme);
        }

        return TryGetRole(userId, request.ClientId, out User? user, out string? role)
            ? SignIn(
                TokenPrincipal.Create(user, request.ClientId!, role, signedInAt, request.GetScopes()),
                OpenIddictServerAspNetCoreDefaults.AuthenticationScheme)
            : Refuse(Errors.AccessDenied, "The user has no access to this app.");
    }

    /// <summary>
    /// Exchanges a code or refresh token for new tokens, checking again that the user still has access.
    /// </summary>
    [HttpPost("token")]
    public async Task<IActionResult> TokenAsync()
    {
        OpenIddictRequest request = HttpContext.GetOpenIddictServerRequest()
            ?? throw new InvalidOperationException("The OpenID Connect request could not be read.");
        AuthenticateResult result = await HttpContext.AuthenticateAsync(OpenIddictServerAspNetCoreDefaults.AuthenticationScheme);
        if (!HubSession.TryRead(result.Principal, out Guid userId, out DateTimeOffset signedInAt)
            || IsExpired(signedInAt)
            || !TryGetRole(userId, request.ClientId, out User? user, out string? role))
        {
            return Refuse(Errors.InvalidGrant, "The sign-in is no longer valid.");
        }
        return SignIn(
            TokenPrincipal.Create(user, request.ClientId!, role, signedInAt, result.Principal!.GetScopes()),
            OpenIddictServerAspNetCoreDefaults.AuthenticationScheme);
    }

    /// <summary>
    /// Ends the suite session and revokes the user's tokens for every app.
    /// </summary>
    [AcceptVerbs("GET", "POST")]
    [Route("endsession")]
    public async Task<IActionResult> EndSessionAsync()
    {
        AuthenticateResult session = await HttpContext.AuthenticateAsync(HubSession.Scheme);
        if (HubSession.TryRead(session.Principal, out Guid userId, out _))
        {
            string subject = userId.ToString();
            await foreach (object authorization in authorizationManager.FindBySubjectAsync(subject))
            {
                _ = await authorizationManager.TryRevokeAsync(authorization);
            }
            await foreach (object token in tokenManager.FindBySubjectAsync(subject))
            {
                _ = await tokenManager.TryRevokeAsync(token);
            }
        }
        await HttpContext.SignOutAsync(HubSession.Scheme);
        return SignOut(new AuthenticationProperties { RedirectUri = "/" }, OpenIddictServerAspNetCoreDefaults.AuthenticationScheme);
    }

    /// <summary>
    /// Finds an active user and their role in the client's app. Every active user may use the launcher, as an
    /// administrator or a member; other apps need a grant.
    /// </summary>
    private bool TryGetRole(Guid userId, string? clientId, [NotNullWhen(true)] out User? user, [NotNullWhen(true)] out string? role)
    {
        role = null;
        if (!userRepository.TryGetById(userId, out user) || user.Status != UserStatus.Active || clientId == null)
        {
            return false;
        }
        role = clientId == ClientRegistration.LauncherClientId
            ? user.IsAdministrator ? LauncherRoles.Administrator : LauncherRoles.Member
            : user.GetGrant(clientId)?.Role;
        return role != null;
    }

    /// <summary>
    /// Determines whether a sign-in has outlived <see cref="HubSession.Lifetime"/>.
    /// </summary>
    private bool IsExpired(DateTimeOffset signedInAt) => signedInAt + HubSession.Lifetime <= timeProvider.GetUtcNow();

    /// <summary>
    /// Refuses the request with an OpenID Connect error that OpenIddict returns to the app.
    /// </summary>
    private ForbidResult Refuse(string error, string description) => Forbid(
        new AuthenticationProperties(new Dictionary<string, string?>
        {
            [OpenIddictServerAspNetCoreConstants.Properties.Error] = error,
            [OpenIddictServerAspNetCoreConstants.Properties.ErrorDescription] = description,
        }),
        OpenIddictServerAspNetCoreDefaults.AuthenticationScheme);
}
