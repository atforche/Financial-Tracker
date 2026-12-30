using System.Net;
using Models.Accounts;
using Models.Locations;
using Models.RecurringCharges;

namespace Tests.RecurringCharges;

/// <summary>
/// An open year with an account and a fund, and the requests that tests of recurring charges make.
/// </summary>
internal sealed record RecurringChargeTestData(
    FinancialTrackerTestContext Test,
    AccountHandle Cash,
    FundHandle Fund,
    IReadOnlyList<AccountingPeriodHandle> Periods)
{
    /// <summary>
    /// Date late enough to list everything outstanding that a test cares about.
    /// </summary>
    private static readonly DateOnly EndOfYear = new(2026, 12, 31);

    public static async Task<RecurringChargeTestData> CreateAsync(FinancialTrackerTestContext test, int monthCount = 6)
    {
        AccountHandle cash = await test.Accounts.Onboard("Cash").WithOpeningBalance(10000m).CreateAsync();
        List<AccountingPeriodHandle> periods = [];
        for (int month = 1; month <= monthCount; month++)
        {
            periods.Add(await test.Periods.Create(2026, month).CreateAsync());
        }
        return new RecurringChargeTestData(test, cash, await test.Funds.Create("Subscriptions").In(periods[0]).CreateAsync(), periods);
    }

    public CreateRecurringChargeModel CreateRequest(
        DateOnly nextDate,
        decimal? amount = 20m,
        int count = 1,
        RecurringChargeIntervalUnitModel unit = RecurringChargeIntervalUnitModel.Month,
        string location = "Gym") => new()
        {
            AccountId = Cash.Id,
            Destinations = [new() { Location = new LocationInputModel { NewLocationName = location }, FundId = Fund.Id, Amount = amount }],
            IntervalCount = count,
            IntervalUnit = unit,
            NextDate = nextDate,
        };

    /// <summary>
    /// Creates the request to set up a suggestion as it is.
    /// </summary>
    public static CreateRecurringChargeModel CreateRequest(RecurringChargeSuggestionModel suggestion) => new()
    {
        AccountId = suggestion.AccountId,
        Destinations = suggestion.Destinations.Select(destination => new RecurringChargeDestinationInputModel
        {
            AccountId = destination.AccountId,
            Location = destination.LocationId == null ? null : new LocationInputModel { LocationId = destination.LocationId },
            FundId = destination.FundId,
            Amount = destination.Amount,
        }).ToList(),
        IntervalCount = suggestion.IntervalCount,
        IntervalUnit = suggestion.IntervalUnit,
        NextDate = suggestion.NextDate,
        TransactionIds = suggestion.TransactionIds,
    };

    public async Task<RecurringChargeModel> SetUpAsync(CreateRecurringChargeModel request)
    {
        var existing = (await GetAllAsync()).Select(charge => charge.Id).ToHashSet();
        await Test.Api.PostAsync("/recurring-charges", request);
        return Assert.Single(await GetAllAsync(), charge => !existing.Contains(charge.Id));
    }

    public AccountTransactionBuilder Pay(DateOnly date, decimal amount = 20m, string location = "Gym") => Test.Transactions.Spending()
        .In(Periods[date.Month - 1]).On(date).For(amount).From(Cash).To(location, Fund);

    /// <summary>
    /// Creates the two accounts that a mortgage payment is split across.
    /// </summary>
    public async Task<(AccountHandle Mortgage, AccountHandle Escrow)> CreateMortgageAsync() => (
        await Test.Accounts.Create("Mortgage", Periods[0]).WithType(AccountTypeModel.Debt).CreateAsync(),
        await Test.Accounts.Create("Escrow", Periods[0]).WithType(AccountTypeModel.Escrow).CreateAsync());

    /// <summary>
    /// Starts a mortgage payment on the first of the month.
    /// </summary>
    public AccountTransactionBuilder PayMortgage(AccountHandle mortgage, AccountHandle escrow, int month, decimal escrowAmount) =>
        Test.Transactions.Spending().In(Periods[month - 1]).On(new DateOnly(2026, month, 1)).For(270m + escrowAmount)
            .From(Cash).To(mortgage, Fund, 270m).To(escrow, Fund, escrowAmount);

    public async Task AssertCannotPayAsync(AccountTransactionBuilder payment) => Assert.Equal(
        HttpStatusCode.UnprocessableEntity,
        (await Test.Api.PostResponseAsync("/transactions", payment.CreateRequest())).StatusCode);

    public Task<IReadOnlyCollection<RecurringChargeModel>> GetAllAsync() =>
        Test.Api.GetAsync<IReadOnlyCollection<RecurringChargeModel>>("/recurring-charges");

    public Task<RecurringChargeDetailModel> GetAsync(Guid id, DateOnly? through = null) =>
        Test.Api.GetAsync<RecurringChargeDetailModel>($"/recurring-charges/{id}?through={through ?? EndOfYear:yyyy-MM-dd}");

    public Task ChangeAsync(Guid id, string action, DateOnly date) =>
        Test.Api.PostAsync($"/recurring-charges/{id}/{action}", new RecurringChargeDateModel { Date = date });

    public async Task AssertCannotChangeAsync(Guid id, string action, DateOnly date) => Assert.Equal(
        HttpStatusCode.UnprocessableEntity,
        (await Test.Api.PostResponseAsync($"/recurring-charges/{id}/{action}", new RecurringChargeDateModel { Date = date })).StatusCode);

    public Task<IReadOnlyCollection<RecurringChargeSuggestionModel>> GetSuggestionsAsync(DateOnly today) =>
        Test.Api.GetAsync<IReadOnlyCollection<RecurringChargeSuggestionModel>>($"/recurring-charges/suggestions?today={today:yyyy-MM-dd}");
}
