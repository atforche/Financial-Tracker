using System.Globalization;
using System.Net;
using Models.Locations;

namespace Tests.Locations;

/// <summary>
/// Covers which payments an Accounting Period is expected to have, going by the two before it.
/// </summary>
public sealed class UsualSpendingTests
{
    /// <summary>
    /// Lists a Location that was paid once in each of the last two Accounting Periods, at most five days apart.
    /// </summary>
    [Theory]
    [InlineData("2026-05-10", "2026-06-10", "2026-07-10")]
    [InlineData("2026-05-10", "2026-06-15", "2026-07-15")]
    [InlineData("2026-05-10", "2026-06-16", null)]
    [InlineData("2026-05-10", "2026-06-05", "2026-07-05")]
    [InlineData("2026-05-10", "2026-06-04", null)]
    // The 31st comes right before the 1st
    [InlineData("2026-05-31", "2026-07-01", "2026-08-01")]
    [InlineData("2026-05-01", "2026-05-31", "2026-06-30")]
    public async Task ExpectsPaymentsAroundTheSameDay(string may, string june, string? expected)
    {
        await using FinancialTrackerTestContext test = await FinancialTrackerTestContext.CreateAsync();
        TestData data = await CreateDataAsync(test);
        _ = await PayAsync(test, data, data.May, DateOnly.Parse(may, CultureInfo.InvariantCulture), 20m);
        TransactionHandle last = await PayAsync(test, data, data.June, DateOnly.Parse(june, CultureInfo.InvariantCulture), 20m);

        IReadOnlyCollection<UsualSpendingModel> spending = await GetAsync(test, data.July);

        if (expected == null)
        {
            Assert.Empty(spending);
            return;
        }
        UsualSpendingModel item = Assert.Single(spending);
        Assert.Equal(DateOnly.Parse(expected, CultureInfo.InvariantCulture), item.ExpectedDate);
        Assert.Equal("Gym", item.Location.Name);
        Assert.Equal(data.Cash.Id, item.AccountId);
        Assert.Equal("Cash", item.AccountName);
        Assert.Equal(last.Id, item.LastTransactionId);
        Assert.Equal(20m, item.LastAmount);
        Assert.True(item.IsAmountRepeated);
    }

    /// <summary>
    /// Lists a payment whose amount changes, and goes by the last one's Account and amount.
    /// </summary>
    [Fact]
    public async Task ExpectsPaymentsWithChangingAmounts()
    {
        await using FinancialTrackerTestContext test = await FinancialTrackerTestContext.CreateAsync();
        TestData data = await CreateDataAsync(test);
        _ = await PayAsync(test, data, data.May, new DateOnly(2026, 5, 10), 20m);
        _ = await PayAsync(test, data with { Cash = data.Card }, data.June, new DateOnly(2026, 6, 10), 25m);

        UsualSpendingModel item = Assert.Single(await GetAsync(test, data.July));

        Assert.Equal(data.Card.Id, item.AccountId);
        Assert.Equal(25m, item.LastAmount);
        Assert.False(item.IsAmountRepeated);
    }

    /// <summary>
    /// Leaves out a payment once anything was paid there in the Accounting Period, whatever the Account or amount.
    /// </summary>
    [Fact]
    public async Task LeavesOutPaymentsAlreadyEntered()
    {
        await using FinancialTrackerTestContext test = await FinancialTrackerTestContext.CreateAsync();
        TestData data = await CreateDataAsync(test);
        _ = await PayAsync(test, data, data.May, new DateOnly(2026, 5, 10), 20m);
        _ = await PayAsync(test, data, data.June, new DateOnly(2026, 6, 10), 20m);
        _ = Assert.Single(await GetAsync(test, data.July));

        _ = await PayAsync(test, data with { Cash = data.Card }, data.July, new DateOnly(2026, 7, 2), 5m);

        Assert.Empty(await GetAsync(test, data.July));
    }

    /// <summary>
    /// Leaves out places paid more than once in a month, in only one of the months, or as part of a split payment.
    /// </summary>
    [Fact]
    public async Task LeavesOutIrregularPayments()
    {
        await using FinancialTrackerTestContext test = await FinancialTrackerTestContext.CreateAsync();
        TestData data = await CreateDataAsync(test);
        var may = new DateOnly(2026, 5, 10);
        var june = new DateOnly(2026, 6, 10);
        _ = await PayAsync(test, data, data.May, may, 20m, "Market");
        _ = await PayAsync(test, data, data.June, june, 20m, "Market");
        _ = await PayAsync(test, data, data.June, june, 20m, "Market");
        _ = await PayAsync(test, data, data.May, may, 20m, "Stopped");
        _ = await PayAsync(test, data, data.June, june, 20m, "Started");
        _ = await PayAsync(test, data, data.May, may, 20m, "Cafe");
        _ = await test.Transactions.Spending().In(data.June).On(june).For(20m).From(data.Cash)
            .To("Cafe", data.Fund, 15m).To("Bakery", data.Fund, 5m).CreateAsync();

        Assert.Empty(await GetAsync(test, data.July));
    }

    /// <summary>
    /// Expects nothing without two Accounting Periods right before, and reports one that doesn't exist.
    /// </summary>
    [Fact]
    public async Task NeedsTwoEarlierPeriods()
    {
        await using FinancialTrackerTestContext test = await FinancialTrackerTestContext.CreateAsync();
        TestData data = await CreateDataAsync(test);
        _ = await PayAsync(test, data, data.May, new DateOnly(2026, 5, 10), 20m);

        Assert.Empty(await GetAsync(test, data.June));
        Assert.Equal(
            HttpStatusCode.NotFound,
            (await test.Api.GetResponseAsync($"/locations/usual-spending?accountingPeriodId={Guid.NewGuid()}")).StatusCode);
    }

    private static async Task<TestData> CreateDataAsync(FinancialTrackerTestContext test)
    {
        AccountHandle cash = await test.Accounts.Onboard("Cash").WithOpeningBalance(1000m).CreateAsync();
        AccountHandle card = await test.Accounts.Onboard("Card").WithOpeningBalance(1000m).CreateAsync();
        AccountingPeriodHandle may = await test.Periods.Create(2026, 5).CreateAsync();
        AccountingPeriodHandle june = await test.Periods.Create(2026, 6).CreateAsync();
        AccountingPeriodHandle july = await test.Periods.Create(2026, 7).CreateAsync();
        return new TestData(cash, card, await test.Funds.Create("Health").In(may).CreateAsync(), may, june, july);
    }

    private static Task<TransactionHandle> PayAsync(
        FinancialTrackerTestContext test,
        TestData data,
        AccountingPeriodHandle period,
        DateOnly date,
        decimal amount,
        string location = "Gym") =>
        test.Transactions.Spending().In(period).On(date).For(amount).From(data.Cash).To(location, data.Fund).CreateAsync();

    private static Task<IReadOnlyCollection<UsualSpendingModel>> GetAsync(FinancialTrackerTestContext test, AccountingPeriodHandle period) =>
        test.Api.GetAsync<IReadOnlyCollection<UsualSpendingModel>>($"/locations/usual-spending?accountingPeriodId={period.Id}");

    private sealed record TestData(
        AccountHandle Cash,
        AccountHandle Card,
        FundHandle Fund,
        AccountingPeriodHandle May,
        AccountingPeriodHandle June,
        AccountingPeriodHandle July);
}
