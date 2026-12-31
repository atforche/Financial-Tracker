using System.Net.Http.Headers;

namespace Tests.Logging;

/// <summary>
/// Tests that no access token reaches the Financial Tracker's logs.
/// </summary>
public sealed class LogSafetyTests
{
    /// <summary>
    /// Reads, changes, refused changes, and refused tokens are logged at every level without the token in them.
    /// </summary>
    [Fact]
    public async Task NoTokenReachesTheLogs()
    {
        using FinancialTrackerApplicationFactory factory = new(capturesLogs: true);
        await factory.InitializeDatabaseAsync();
        using HttpClient client = factory.CreateClient();
        string standard = factory.Tokens.Create();
        string readOnly = factory.Tokens.Create(role: "read-only");
        string otherApp = factory.Tokens.Create(audience: "hub");

        foreach ((string token, HttpMethod method, string path) in ((string, HttpMethod, string)[])[
            (standard, HttpMethod.Get, "/users/me"),
            (standard, HttpMethod.Get, "/locations"),
            (standard, HttpMethod.Post, "/funds"),
            (readOnly, HttpMethod.Post, "/funds"),
            (otherApp, HttpMethod.Get, "/locations"),
        ])
        {
            using HttpRequestMessage request = new(method, new Uri(path, UriKind.Relative));
            request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token);
            if (method == HttpMethod.Post)
            {
                request.Content = new StringContent("{}", System.Text.Encoding.UTF8, "application/json");
            }
            using HttpResponseMessage response = await client.SendAsync(request);
        }

        Assert.NotEmpty(factory.Logs.Messages);
        foreach (string token in (string[])[standard, readOnly, otherApp])
        {
            // A token's signature alone is enough to recognise it in a log line.
            string signature = token[(token.LastIndexOf('.') + 1)..];
            Assert.DoesNotContain(factory.Logs.Messages, message => message.Contains(signature, StringComparison.Ordinal));
        }
    }
}
