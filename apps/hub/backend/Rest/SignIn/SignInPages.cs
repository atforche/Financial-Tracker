using System.Globalization;
using System.Text;
using System.Text.Encodings.Web;
using Data.Users;
using Domain.Users;
using Microsoft.AspNetCore.Authentication;

namespace Rest.SignIn;

/// <summary>
/// The identity service's own pages: the refused sign-in page, and the development sign-in page.
/// </summary>
public static class SignInPages
{
    /// <summary>
    /// Path of the page shown when a sign-in is refused.
    /// </summary>
    public const string RefusedPath = "/sign-in/refused";

    /// <summary>
    /// Path of the development sign-in page.
    /// </summary>
    public const string DevelopmentPath = "/development/sign-in";

    /// <summary>
    /// Maps the refused page, and the development page when signing in with development identities.
    /// </summary>
    public static void Map(WebApplication app, SignInSettings settings)
    {
        ArgumentNullException.ThrowIfNull(app);
        ArgumentNullException.ThrowIfNull(settings);
        _ = app.MapGet(RefusedPath, () => Page(
            "You can't sign in",
            "<p>This account can't sign in. If you were invited, check that you signed in with the invited email address, "
            + "or ask the person who invited you.</p>"));
        if (!settings.IsDevelopment)
        {
            return;
        }

        _ = app.MapGet(DevelopmentPath, (string? returnUrl) =>
        {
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
        });

        // Development only: signs in as a fixed identity without Google. The form needs no antiforgery token, because
        // nothing but local development can reach it.
        _ = app.MapPost(DevelopmentPath, async (HttpContext context, IUserRepository users, TimeProvider timeProvider) =>
        {
            IFormCollection form = await context.Request.ReadFormAsync();
            string returnUrl = form["returnUrl"].ToString();
            User? user = users.GetByGoogleSubject(form["subject"].ToString());
            if (user == null || user.Status != UserStatus.Active)
            {
                return Results.Redirect(RefusedPath);
            }
            await context.SignInAsync(HubSession.Scheme, HubSession.CreatePrincipal(user.Id, timeProvider.GetUtcNow()));
            return Results.LocalRedirect(IsLocal(returnUrl) ? returnUrl : "/");
        }).DisableAntiforgery();
    }

    /// <summary>
    /// Determines whether a return address stays on the identity service.
    /// </summary>
    private static bool IsLocal(string url) => url.StartsWith('/') && !url.StartsWith("//", StringComparison.Ordinal)
        && !url.StartsWith("/\\", StringComparison.Ordinal);

    /// <summary>
    /// Renders a minimal page with a title and body.
    /// </summary>
    private static IResult Page(string title, string body) => Results.Content(
        $"<!DOCTYPE html><html lang=\"en\"><head><meta charset=\"utf-8\"><title>{title}</title></head>"
        + $"<body><h1>{title}</h1>{body}</body></html>",
        "text/html");
}
