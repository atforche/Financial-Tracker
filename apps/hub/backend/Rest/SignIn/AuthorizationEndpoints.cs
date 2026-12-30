using Domain.Users;
using Microsoft.AspNetCore;
using Microsoft.AspNetCore.Authentication;
using OpenIddict.Abstractions;
using OpenIddict.Server.AspNetCore;
using static OpenIddict.Abstractions.OpenIddictConstants;

namespace Rest.SignIn;

/// <summary>
/// The OpenID Connect endpoints. OpenIddict validates each request first, then hands it here to apply the suite's rules.
/// </summary>
public static class AuthorizationEndpoints
{
    /// <summary>
    /// Authentication scheme of the Google sign-in.
    /// </summary>
    public const string GoogleScheme = "Google";

    /// <summary>
    /// Maps the authorization, token, and end-session endpoints.
    /// </summary>
    public static void Map(WebApplication app)
    {
        ArgumentNullException.ThrowIfNull(app);
        _ = app.MapMethods("/connect/authorize", [HttpMethods.Get, HttpMethods.Post], AuthorizeAsync);
        _ = app.MapPost("/connect/token", TokenAsync);
        _ = app.MapMethods("/connect/endsession", [HttpMethods.Get, HttpMethods.Post], EndSessionAsync);
    }

    /// <summary>
    /// Issues an authorization code to an app for a signed-in user who has a grant for it, signing them in first if needed.
    /// </summary>
    private static async Task<IResult> AuthorizeAsync(
        HttpContext context,
        IUserRepository users,
        SignInSettings settings,
        TimeProvider timeProvider)
    {
        OpenIddictRequest request = context.GetOpenIddictServerRequest()
            ?? throw new InvalidOperationException("The OpenID Connect request could not be read.");
        AuthenticateResult session = await context.AuthenticateAsync(HubSession.Scheme);
        if (!HubSession.TryRead(session.Principal, out Guid userId, out DateTimeOffset signedInAt)
            || IsExpired(signedInAt, timeProvider)
            || request.HasPromptValue(PromptValues.Login))
        {
            string returnUrl = context.Request.PathBase + context.Request.Path + QueryString.Create(
                context.Request.HasFormContentType
                    ? context.Request.Form.ToList()
                    : context.Request.Query.ToList());
            return Results.Challenge(
                new AuthenticationProperties { RedirectUri = returnUrl },
                [settings.IsDevelopment ? HubSession.Scheme : GoogleScheme]);
        }

        return TryGetGrant(users, userId, request.ClientId, out User? user, out AppGrant? grant)
            ? Results.SignIn(
                TokenPrincipal.Create(user, grant, signedInAt, request.GetScopes()),
                authenticationScheme: OpenIddictServerAspNetCoreDefaults.AuthenticationScheme)
            : Refuse(Errors.AccessDenied, "The user has no access to this app.");
    }

    /// <summary>
    /// Exchanges a code or refresh token for new tokens, checking again that the user still has access.
    /// </summary>
    private static async Task<IResult> TokenAsync(HttpContext context, IUserRepository users, TimeProvider timeProvider)
    {
        OpenIddictRequest request = context.GetOpenIddictServerRequest()
            ?? throw new InvalidOperationException("The OpenID Connect request could not be read.");
        AuthenticateResult result = await context.AuthenticateAsync(OpenIddictServerAspNetCoreDefaults.AuthenticationScheme);
        if (!HubSession.TryRead(result.Principal, out Guid userId, out DateTimeOffset signedInAt)
            || IsExpired(signedInAt, timeProvider)
            || !TryGetGrant(users, userId, request.ClientId, out User? user, out AppGrant? grant))
        {
            return Refuse(Errors.InvalidGrant, "The sign-in is no longer valid.");
        }
        return Results.SignIn(
            TokenPrincipal.Create(user, grant, signedInAt, result.Principal!.GetScopes()),
            authenticationScheme: OpenIddictServerAspNetCoreDefaults.AuthenticationScheme);
    }

    /// <summary>
    /// Ends the suite session and revokes the user's tokens for every app.
    /// </summary>
    private static async Task<IResult> EndSessionAsync(
        HttpContext context,
        IOpenIddictAuthorizationManager authorizations,
        IOpenIddictTokenManager tokens)
    {
        AuthenticateResult session = await context.AuthenticateAsync(HubSession.Scheme);
        if (HubSession.TryRead(session.Principal, out Guid userId, out _))
        {
            string subject = userId.ToString();
            await foreach (object authorization in authorizations.FindBySubjectAsync(subject))
            {
                _ = await authorizations.TryRevokeAsync(authorization);
            }
            await foreach (object token in tokens.FindBySubjectAsync(subject))
            {
                _ = await tokens.TryRevokeAsync(token);
            }
        }
        await context.SignOutAsync(HubSession.Scheme);
        return Results.SignOut(
            new AuthenticationProperties { RedirectUri = "/" },
            [OpenIddictServerAspNetCoreDefaults.AuthenticationScheme]);
    }

    /// <summary>
    /// Finds an active user and their grant for the app a client belongs to.
    /// </summary>
    private static bool TryGetGrant(
        IUserRepository users,
        Guid userId,
        string? clientId,
        [System.Diagnostics.CodeAnalysis.NotNullWhen(true)] out User? user,
        [System.Diagnostics.CodeAnalysis.NotNullWhen(true)] out AppGrant? grant)
    {
        grant = null;
        if (!users.TryGetById(userId, out user) || user.Status != UserStatus.Active || clientId == null)
        {
            return false;
        }
        grant = user.GetGrant(clientId);
        return grant != null;
    }

    /// <summary>
    /// Determines whether a sign-in has outlived <see cref="HubSession.Lifetime"/>.
    /// </summary>
    private static bool IsExpired(DateTimeOffset signedInAt, TimeProvider timeProvider) =>
        signedInAt + HubSession.Lifetime <= timeProvider.GetUtcNow();

    /// <summary>
    /// Refuses the request with an OpenID Connect error that OpenIddict returns to the app.
    /// </summary>
    private static IResult Refuse(string error, string description) => Results.Forbid(
        new AuthenticationProperties(new Dictionary<string, string?>
        {
            [OpenIddictServerAspNetCoreConstants.Properties.Error] = error,
            [OpenIddictServerAspNetCoreConstants.Properties.ErrorDescription] = description,
        }),
        [OpenIddictServerAspNetCoreDefaults.AuthenticationScheme]);
}
