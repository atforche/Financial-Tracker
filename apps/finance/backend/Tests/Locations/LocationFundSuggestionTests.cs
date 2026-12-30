using Models.Accounts;
using Models.Funds;
using Models.Locations;

namespace Tests.Locations;

/// <summary>
/// Covers which Fund is suggested for the next spending at a Location.
/// </summary>
public sealed class LocationFundSuggestionTests
{
    /// <summary>
    /// Suggests a Fund that paid for at least four of the last five, or for all of them when there are fewer.
    /// </summary>
    [Theory]
    [InlineData("G", "G", "G")]
    [InlineData("GG", "G", "G")]
    [InlineData("DG", null, "GD")]
    [InlineData("GGGD", null, "DG")]
    [InlineData("GGGGD", "G", "DG")]
    [InlineData("GDGGG", "G", "GD")]
    [InlineData("GGGDD", null, "DG")]
    // Only the last five count
    [InlineData("DDDDDGGGG", "G", "GD")]
    [InlineData("GGGGGDDD", null, "DG")]
    // One that is split between both isn't a vote for either
    [InlineData("GGGGB", "G", "GD")]
    [InlineData("GB", null, "GD")]
    [InlineData("B", null, "GD")]
    public async Task SuggestsFundFromRecentSpending(string history, string? suggested, string recent)
    {
        await using FinancialTrackerTestContext test = await FinancialTrackerTestContext.CreateAsync();
        AccountHandle cash = await test.Accounts.Onboard("Cash").WithOpeningBalance(1000m).CreateAsync();
        AccountingPeriodHandle july = await test.Periods.Create(2026, 7).CreateAsync();
        FundHandle groceries = await test.Funds.Create("Groceries").In(july).CreateAsync();
        FundHandle dining = await test.Funds.Create("Dining").In(july).CreateAsync();
        // Entered latest first, so the dates decide the order
        foreach ((int index, char used) in history.Index().Reverse())
        {
            AccountTransactionBuilder spending = test.Transactions.Spending().In(july).On(new DateOnly(2026, 7, 1 + index)).For(10m).From(cash);
            _ = await (used == 'B'
                ? spending.ToSplit("Market", (groceries, 6m), (dining, 4m))
                : spending.To("Market", used == 'G' ? groceries : dining)).CreateAsync();
        }

        LocationFundSuggestionModel suggestion = Assert.Single(await GetSuggestionsAsync(test));

        Assert.Equal(suggested == null ? null : groceries.Id, suggestion.SuggestedFundId);
        Assert.Equal(
            recent.Select(fund => fund == 'G' ? groceries.Id : dining.Id).Order(),
            suggestion.RecentFundIds.Order());
        if (history[^1] != 'B')
        {
            Assert.Equal(recent[0] == 'G' ? groceries.Id : dining.Id, suggestion.RecentFundIds.First());
        }
    }

    /// <summary>
    /// Uses the order of entry on the same date, and keeps Locations apart.
    /// </summary>
    [Fact]
    public async Task OrdersSameDateSpendingAndSeparatesLocations()
    {
        await using FinancialTrackerTestContext test = await FinancialTrackerTestContext.CreateAsync();
        AccountHandle cash = await test.Accounts.Onboard("Cash").WithOpeningBalance(1000m).CreateAsync();
        AccountingPeriodHandle july = await test.Periods.Create(2026, 7).CreateAsync();
        FundHandle groceries = await test.Funds.Create("Groceries").In(july).CreateAsync();
        FundHandle dining = await test.Funds.Create("Dining").In(july).CreateAsync();
        var date = new DateOnly(2026, 7, 5);
        _ = await test.Transactions.Spending().In(july).On(date).For(10m).From(cash).To("Market", groceries).CreateAsync();
        _ = await test.Transactions.Spending().In(july).On(date).For(10m).From(cash).To("Market", dining).CreateAsync();
        _ = await test.Transactions.Spending().In(july).On(date).For(10m).From(cash).To("Cafe", dining).CreateAsync();

        IReadOnlyCollection<LocationFundSuggestionModel> suggestions = await GetSuggestionsAsync(test);

        Assert.Equal(2, suggestions.Count);
        Assert.Equal([dining.Id, groceries.Id], suggestions.Single(item => item.SuggestedFundId == null).RecentFundIds);
        Assert.Equal([dining.Id], suggestions.Single(item => item.SuggestedFundId == dining.Id).RecentFundIds);
    }

    /// <summary>
    /// Only learns from spending, so income, refunds, and spending at untracked Accounts don't count.
    /// </summary>
    [Fact]
    public async Task IgnoresOtherTransactions()
    {
        await using FinancialTrackerTestContext test = await FinancialTrackerTestContext.CreateAsync();
        AccountHandle cash = await test.Accounts.Onboard("Cash").WithOpeningBalance(1000m).CreateAsync();
        AccountHandle loan = await test.Accounts.Onboard("Loan").WithType(AccountTypeModel.Debt).WithOpeningBalance(1000m).CreateAsync();
        AccountingPeriodHandle july = await test.Periods.Create(2026, 7).CreateAsync();
        FundHandle groceries = await test.Funds.Create("Groceries").In(july).CreateAsync();
        _ = await test.Transactions.Income().In(july).On(new DateOnly(2026, 7, 5)).For(50m).From("Employer").To(cash, groceries).CreateAsync();
        _ = await test.Transactions.Refund().In(july).On(new DateOnly(2026, 7, 5)).For(5m).From("Market").To(cash, groceries).CreateAsync();
        _ = await test.Transactions.Spending().In(july).On(new DateOnly(2026, 7, 5)).For(20m).From(cash).To(loan, groceries).CreateAsync();

        Assert.Empty(await GetSuggestionsAsync(test));
    }

    /// <summary>
    /// Says when the suggested Fund starts, because it can't be used in earlier Accounting Periods.
    /// </summary>
    [Fact]
    public async Task IncludesWhenSuggestedFundStarts()
    {
        await using FinancialTrackerTestContext test = await FinancialTrackerTestContext.CreateAsync();
        AccountHandle cash = await test.Accounts.Onboard("Cash").WithOpeningBalance(1000m).CreateAsync();
        FundModel dining = await test.Api.PostAsync<OnboardFundModel, FundModel>(
            "/funds/onboard",
            new OnboardFundModel { Name = "Dining", Description = "", OnboardedBalance = 100m });
        _ = await test.Periods.Create(2026, 6).CreateAsync();
        AccountingPeriodHandle july = await test.Periods.Create(2026, 7).CreateAsync();
        FundHandle groceries = await test.Funds.Create("Groceries").In(july).CreateAsync();
        var date = new DateOnly(2026, 7, 5);
        _ = await test.Transactions.Spending().In(july).On(date).For(10m).From(cash).To("Market", groceries).CreateAsync();
        _ = await test.Transactions.Spending().In(july).On(date).For(10m).From(cash).To("Cafe", groceries with { Id = dining.Id }).CreateAsync();

        IReadOnlyCollection<LocationFundSuggestionModel> suggestions = await GetSuggestionsAsync(test);

        Assert.Equal(new DateOnly(2026, 7, 1), suggestions.Single(item => item.SuggestedFundId == groceries.Id).SuggestedFundStartDate);
        Assert.Null(suggestions.Single(item => item.SuggestedFundId == dining.Id).SuggestedFundStartDate);
    }

    private static Task<IReadOnlyCollection<LocationFundSuggestionModel>> GetSuggestionsAsync(FinancialTrackerTestContext test) =>
        test.Api.GetAsync<IReadOnlyCollection<LocationFundSuggestionModel>>("/locations/fund-suggestions");
}
