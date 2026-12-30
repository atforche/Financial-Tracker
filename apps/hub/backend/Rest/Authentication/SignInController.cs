using System.Globalization;
using System.Text;
using System.Text.Encodings.Web;
using Data.Users;
using Domain.Users;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Rest.Authentication;

/// <summary>
/// The identity service's own pages: the refused sign-in page, and the development sign-in page.
/// </summary>
// Not an [ApiController]: these are browser endpoints, and since .NET 10 the cookie handler answers API endpoints
// with 401 instead of redirecting to sign in.
[AllowAnonymous]
[ApiExplorerSettings(IgnoreApi = true)]
// A return address here is a local path, which System.Uri cannot hold without a base address.
[System.Diagnostics.CodeAnalysis.SuppressMessage("Design", "CA1054:URI-like parameters should not be strings", Justification = "Local paths.")]
public sealed class SignInController(
    IUserRepository userRepository,
    EnvironmentManager environmentManager,
    TimeProvider timeProvider) : ControllerBase
{
    /// <summary>
    /// Shows that a sign-in was refused, without saying which check failed.
    /// </summary>
    [HttpGet(HubAuthenticationDefaults.RefusedPath)]
    public ContentResult Refused() => Page(
        "You can't sign in",
        "<p>This account can't sign in. If you were invited, check that you signed in with the invited email address, "
        + "or ask the person who invited you.</p>");

    /// <summary>
    /// Shows the development identities to sign in as.
    /// </summary>
    [HttpGet(HubAuthenticationDefaults.DevelopmentPath)]
    public IActionResult DevelopmentSignIn(string? returnUrl)
    {
        if (!environmentManager.UsesDevelopmentAuthentication)
        {
            return NotFound();
        }
        StringBuilder buttons = new();
        foreach (DevelopmentIdentity identity in DevelopmentUsers.Identities)
        {
            _ = buttons.Append(
                CultureInfo.InvariantCulture,
                $"<button name=\"subject\" value=\"{HtmlEncoder.Default.Encode(identity.Subject)}\">"
                + $"{HtmlEncoder.Default.Encode(identity.DisplayName)}</button>");
        }
        return Page(
            "Sign in for development",
            $"<form method=\"post\"><input type=\"hidden\" name=\"returnUrl\" value=\"{HtmlEncoder.Default.Encode(returnUrl ?? "/")}\">"
            + $"{buttons}</form>");
    }

    /// <summary>
    /// Signs in as a development identity without Google. The form needs no antiforgery token, because only local
    /// development offers it.
    /// </summary>
    [HttpPost(HubAuthenticationDefaults.DevelopmentPath)]
    [Consumes("application/x-www-form-urlencoded")]
    public async Task<IActionResult> DevelopmentSignInAsync([FromForm] string? subject, [FromForm] string? returnUrl)
    {
        if (!environmentManager.UsesDevelopmentAuthentication)
        {
            return NotFound();
        }
        User? user = userRepository.GetByGoogleSubject(subject ?? "");
        if (user == null || user.Status != UserStatus.Active)
        {
            return Redirect(HubAuthenticationDefaults.RefusedPath);
        }
        await HttpContext.SignInAsync(HubSession.Scheme, HubSession.CreatePrincipal(user.Id, timeProvider.GetUtcNow()));
        return LocalRedirect(IsLocal(returnUrl) ? returnUrl! : "/");
    }

    /// <summary>
    /// Determines whether a return address stays on the identity service.
    /// </summary>
    private static bool IsLocal(string? url) => url != null && url.StartsWith('/')
        && !url.StartsWith("//", StringComparison.Ordinal) && !url.StartsWith("/\\", StringComparison.Ordinal);

    /// <summary>
    /// Renders a minimal page with a title and body.
    /// </summary>
    private ContentResult Page(string title, string body) => Content(
        $"<!DOCTYPE html><html lang=\"en\"><head><meta charset=\"utf-8\"><title>{title}</title></head>"
        + $"<body><h1>{title}</h1>{body}</body></html>",
        "text/html");
}
