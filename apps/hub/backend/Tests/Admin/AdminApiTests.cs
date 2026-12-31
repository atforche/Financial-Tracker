using System.Net;
using System.Net.Http.Json;
using Microsoft.AspNetCore.Mvc;
using Models;
using Models.Activity;
using Models.Apps;
using Models.Invitations;
using Models.Users;

namespace Tests.Admin;

/// <summary>
/// Tests of the admin API and <c>GET /users/me</c>, called with real launcher tokens.
/// </summary>
public sealed class AdminApiTests
{
    /// <summary>
    /// Only administrators' launcher tokens reach the admin API; any launcher token reaches <c>/users/me</c>, and app
    /// tokens reach neither.
    /// </summary>
    [Fact]
    public async Task OnlyAdministratorsLauncherTokensAreAccepted()
    {
        await using HubFactory factory = new();
        using AdminApiClient administrator = await AdminApiClient.SignInAsync(factory, "local-developer");
        using AdminApiClient member = await AdminApiClient.SignInAsync(factory, "local-read-only");
        using var anonymous = AdminApiClient.WithToken(factory, null);
        using HttpClient browser = TestAppClient.CreateBrowser(factory);
        using TestAppClient finance = new(factory, "finance", HubFactory.FinanceUrl, browser);
        using var financeToken = AdminApiClient.WithToken(factory, (await finance.SignInForTokensAsync("local-developer")).AccessToken);

        Assert.Equal(HttpStatusCode.OK, (await administrator.GetAsync("/users")).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await member.GetAsync("/users")).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await anonymous.GetAsync("/users")).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await financeToken.GetAsync("/users")).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await financeToken.GetAsync("/users/me")).StatusCode);

        CurrentUserModel me = await member.GetJsonAsync<CurrentUserModel>("/users/me");
        Assert.Equal("local-read-only@example.test", me.User.Email);
        Assert.Equal("read-only", Assert.Single(me.Apps).Role);
    }

    /// <summary>
    /// An administrator can grant, change, and remove apps, and refused changes come back as problems.
    /// </summary>
    [Fact]
    public async Task AdministratorManagesGrants()
    {
        await using HubFactory factory = new();
        using AdminApiClient administrator = await AdminApiClient.SignInAsync(factory, "local-developer");
        UserModel reader = await FindUserAsync(administrator, "local-read-only");

        using HttpResponseMessage granted = await administrator.PutAsync($"/users/{reader.Id}/grants/notes", new { role = "editor" });
        Assert.Equal(HttpStatusCode.OK, granted.StatusCode);
        Assert.Contains((await granted.Content.ReadFromJsonAsync<UserModel>(AdminApiClient.Json))!.Grants, grant => grant is { AppId: "notes", Role: "editor" });

        using HttpResponseMessage invalid = await administrator.PutAsync($"/users/{reader.Id}/grants/notes", new { role = "owner" });
        Assert.Equal(HttpStatusCode.UnprocessableEntity, invalid.StatusCode);
        Assert.Contains("role", (await invalid.Content.ReadFromJsonAsync<ValidationProblemDetails>())!.Errors.Keys);

        Assert.Equal(HttpStatusCode.OK, (await administrator.DeleteAsync($"/users/{reader.Id}/grants/notes")).StatusCode);
        Assert.Equal(HttpStatusCode.Conflict, (await administrator.DeleteAsync($"/users/{reader.Id}/grants/notes")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await administrator.DeleteAsync($"/users/{Guid.NewGuid()}/grants/notes")).StatusCode);

        UserDetailModel detail = await administrator.GetJsonAsync<UserDetailModel>($"/users/{reader.Id}");
        Assert.Contains(detail.Activity, audit => audit.Action == AuditActionModel.GrantAdded && audit.AppId == "notes");
        Assert.Contains(detail.Activity, audit => audit.Action == AuditActionModel.GrantRemoved && audit.AppId == "notes");
        Assert.Equal(HttpStatusCode.NotFound, (await administrator.GetAsync($"/users/{Guid.NewGuid()}")).StatusCode);
    }

    /// <summary>
    /// An administrator can change the administrator flag and status, but not leave the suite without an administrator.
    /// </summary>
    [Fact]
    public async Task AdministratorManagesFlagsAndStatus()
    {
        await using HubFactory factory = new();
        using AdminApiClient administrator = await AdminApiClient.SignInAsync(factory, "local-developer");
        UserModel self = await FindUserAsync(administrator, "local-developer");
        UserModel standard = await FindUserAsync(administrator, "local-standard");

        Assert.Equal(HttpStatusCode.Conflict, (await administrator.PutAsync($"/users/{self.Id}/administrator", new { isAdministrator = false })).StatusCode);
        Assert.Equal(HttpStatusCode.Conflict, (await administrator.PutAsync($"/users/{self.Id}/status", new { status = "Disabled" })).StatusCode);

        Assert.Equal(HttpStatusCode.OK, (await administrator.PutAsync($"/users/{standard.Id}/administrator", new { isAdministrator = true })).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await administrator.PutAsync($"/users/{standard.Id}/status", new { status = "Disabled" })).StatusCode);
        Assert.Equal(UserStatusModel.Disabled, (await FindUserAsync(administrator, "local-standard")).Status);
        Assert.Equal(HttpStatusCode.OK, (await administrator.PutAsync($"/users/{standard.Id}/status", new { status = "Active" })).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await administrator.PutAsync($"/users/{self.Id}/administrator", new { isAdministrator = false })).StatusCode);

        // The token still says administrator, but the identity service checks the database too.
        Assert.Equal(HttpStatusCode.Forbidden, (await administrator.PutAsync($"/users/{standard.Id}/status", new { status = "Disabled" })).StatusCode);
    }

    /// <summary>
    /// An administrator can create, list, and revoke invitations.
    /// </summary>
    [Fact]
    public async Task AdministratorManagesInvitations()
    {
        await using HubFactory factory = new();
        using AdminApiClient administrator = await AdminApiClient.SignInAsync(factory, "local-developer");
        object request = new { email = "new@example.com", isAdministrator = false, grants = new[] { new { appId = "finance", role = "standard" } } };

        using HttpResponseMessage created = await administrator.PostAsync("/invitations", request);
        Assert.Equal(HttpStatusCode.Created, created.StatusCode);
        InvitationModel invitation = (await created.Content.ReadFromJsonAsync<InvitationModel>(AdminApiClient.Json))!;
        Assert.Equal("finance:standard", string.Join(",", invitation.Grants.Select(grant => $"{grant.AppId}:{grant.Role}")));
        Assert.Equal(HttpStatusCode.Conflict, (await administrator.PostAsync("/invitations", request)).StatusCode);
        Assert.Equal(HttpStatusCode.UnprocessableEntity, (await administrator.PostAsync("/invitations", new { email = "bad" })).StatusCode);
        Assert.Contains((await administrator.GetJsonAsync<CollectionModel<InvitationModel>>("/invitations")).Items, candidate => candidate.Id == invitation.Id);

        Assert.Equal(HttpStatusCode.NoContent, (await administrator.DeleteAsync($"/invitations/{invitation.Id}")).StatusCode);
        Assert.Equal(HttpStatusCode.Conflict, (await administrator.DeleteAsync($"/invitations/{invitation.Id}")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await administrator.DeleteAsync($"/invitations/{Guid.NewGuid()}")).StatusCode);
    }

    /// <summary>
    /// The apps list and the filtered activity log.
    /// </summary>
    [Fact]
    public async Task AppsAndActivityCanBeRead()
    {
        await using HubFactory factory = new();
        using AdminApiClient administrator = await AdminApiClient.SignInAsync(factory, "local-developer");
        UserModel reader = await FindUserAsync(administrator, "local-read-only");
        _ = await administrator.PutAsync($"/users/{reader.Id}/grants/notes", new { role = "editor" });

        Assert.Equal(["finance", "notes", "photos"], (await administrator.GetJsonAsync<CollectionModel<AppModel>>("/apps")).Items.Select(app => app.Id).Order());
        IReadOnlyCollection<AuditEventModel> notes = (await administrator.GetJsonAsync<CollectionModel<AuditEventModel>>("/activity?appId=notes")).Items;
        Assert.Equal(AuditActionModel.GrantAdded, Assert.Single(notes).Action);
        IReadOnlyCollection<AuditEventModel> bootstrapped = (await administrator.GetJsonAsync<CollectionModel<AuditEventModel>>($"/activity?action=DevelopmentUserBootstrapped&userId={reader.Id}")).Items;
        _ = Assert.Single(bootstrapped);
    }

    private static async Task<UserModel> FindUserAsync(AdminApiClient client, string subject) =>
        (await client.GetJsonAsync<CollectionModel<UserModel>>("/users")).Items.Single(user => user.Email == $"{subject}@example.test");
}
