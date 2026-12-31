using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using System.Text.Json.Serialization;

namespace Tests.Support;

/// <summary>
/// Calls the identity service's API with a launcher access token, as the launcher's server would.
/// </summary>
internal sealed class AdminApiClient : IDisposable
{
    /// <summary>
    /// JSON settings matching the API's: camel case, with enums as names.
    /// </summary>
    public static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web) { Converters = { new JsonStringEnumConverter() } };

    private readonly HttpClient _client;

    private AdminApiClient(HttpClient client)
    {
        _client = client;
    }

    /// <summary>
    /// Signs in to the launcher as a development identity, and returns a client that uses the resulting token.
    /// </summary>
    public static async Task<AdminApiClient> SignInAsync(HubFactory factory, string subject)
    {
        using HttpClient browser = TestAppClient.CreateBrowser(factory);
        using TestAppClient launcher = new(factory, Rest.Apps.ClientRegistration.LauncherClientId, HubFactory.LauncherUrl, browser);
        TokenResult tokens = await launcher.SignInForTokensAsync(subject);
        Assert.Equal(HttpStatusCode.OK, tokens.Status);
        return WithToken(factory, tokens.AccessToken);
    }

    /// <summary>
    /// Returns a client that sends the given access token, or none.
    /// </summary>
    public static AdminApiClient WithToken(HubFactory factory, string? accessToken)
    {
        ArgumentNullException.ThrowIfNull(factory);
        HttpClient client = factory.CreateClient();
        if (accessToken != null)
        {
            client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", accessToken);
        }
        return new AdminApiClient(client);
    }

    /// <summary>
    /// Sends a GET request.
    /// </summary>
    public Task<HttpResponseMessage> GetAsync(string path) => _client.GetAsync(new Uri(path, UriKind.Relative));

    /// <summary>
    /// Sends a GET request and reads the JSON body.
    /// </summary>
    public async Task<T> GetJsonAsync<T>(string path)
    {
        using HttpResponseMessage response = await GetAsync(path);
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        return (await response.Content.ReadFromJsonAsync<T>(Json))!;
    }

    /// <summary>
    /// Sends a PUT request with a JSON body.
    /// </summary>
    public Task<HttpResponseMessage> PutAsync(string path, object body) =>
        _client.PutAsJsonAsync(new Uri(path, UriKind.Relative), body, Json);

    /// <summary>
    /// Sends a POST request with a JSON body.
    /// </summary>
    public Task<HttpResponseMessage> PostAsync(string path, object body) =>
        _client.PostAsJsonAsync(new Uri(path, UriKind.Relative), body, Json);

    /// <summary>
    /// Sends a DELETE request.
    /// </summary>
    public Task<HttpResponseMessage> DeleteAsync(string path) => _client.DeleteAsync(new Uri(path, UriKind.Relative));

    /// <inheritdoc/>
    public void Dispose() => _client.Dispose();
}
