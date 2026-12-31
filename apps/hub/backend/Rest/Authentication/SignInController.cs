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
                + $"<strong>{HtmlEncoder.Default.Encode(identity.DisplayName)}</strong>"
                + $"<span>{Describe(identity)}</span></button>");
        }
        return Page(
            "Sign in for development",
            "<p>Choose a development user. Google sign-in is used everywhere else.</p>"
            + $"<form method=\"post\"><input type=\"hidden\" name=\"returnUrl\" value=\"{HtmlEncoder.Default.Encode(returnUrl ?? "/")}\">"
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
    /// Describes what a development identity may do.
    /// </summary>
    private static string Describe(DevelopmentIdentity identity) => identity switch
    {
        { IsAdministrator: true } => "Administrator, with standard access to every app",
        { ReadOnly: true } => "Read-only access to every app",
        _ => "Standard access to every app",
    };

    /// <summary>
    /// Renders a page in the suite's look: a centred card on the shared theme's colours, light or dark as the system
    /// prefers. The values copy the shared UI theme (Material defaults), which these pages can't import.
    /// </summary>
    private ContentResult Page(string title, string body) => Content(
        $"<!DOCTYPE html><html lang=\"en\"><head><meta charset=\"utf-8\">"
        + "<meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">"
        + $"<title>{title} · Forche Apps</title><style>{Styles}</style></head>"
        + $"<body><main><p class=\"suite\">Forche Apps</p><h1>{title}</h1>{body}</main></body></html>",
        "text/html");

    /// <summary>
    /// The pages' styles.
    /// </summary>
    private const string Styles =
        ":root{color-scheme:light dark;--text:rgba(0,0,0,.87);--muted:rgba(0,0,0,.6);--divider:rgba(0,0,0,.12);"
        + "--paper:#fff;--background:#f5f5f5;--primary:#1976d2;--hover:rgba(25,118,210,.04)}"
        + "@media (prefers-color-scheme:dark){:root{--text:#fff;--muted:rgba(255,255,255,.7);"
        + "--divider:rgba(255,255,255,.12);--paper:#1e1e1e;--background:#121212;--primary:#90caf9;"
        + "--hover:rgba(144,202,249,.08)}}"
        + "*{box-sizing:border-box}"
        + "body{margin:0;min-height:100vh;display:grid;place-items:center;padding:24px;background:var(--background);"
        + "color:var(--text);font:400 1rem/1.5 Roboto,'Helvetica Neue',Arial,sans-serif}"
        + "main{width:100%;max-width:420px;background:var(--paper);border:1px solid var(--divider);border-radius:8px;"
        + "padding:32px}"
        + ".suite{margin:0 0 8px;color:var(--primary);font-weight:500;letter-spacing:.02em}"
        + "h1{margin:0 0 8px;font-size:1.5rem;font-weight:400}"
        + "p{margin:0 0 24px;color:var(--muted)}main>p:last-child{margin-bottom:0}"
        + "form{display:grid;gap:12px}"
        + "button{display:grid;gap:2px;width:100%;padding:12px 16px;text-align:left;font:inherit;color:inherit;"
        + "background:none;border:1px solid var(--divider);border-radius:4px;cursor:pointer}"
        + "button:hover,button:focus-visible{border-color:var(--primary);background:var(--hover);outline:none}"
        + "button strong{font-weight:500}"
        + "button span{font-size:.875rem;color:var(--muted)}";
}
