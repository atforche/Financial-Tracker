using System.Globalization;
using Models.RecurringCharges;

namespace Tests.RecurringCharges;

/// <summary>
/// Covers which spending looks like a recurring charge that isn't set up yet.
/// </summary>
public sealed class RecurringChargeSuggestionTests
{
    /// <summary>
    /// Goes by the dates and amounts of a place's payments. A suggestion reads as its amount, interval, next date, and
    /// number of payments.
    /// </summary>
    [Theory]
    [InlineData("4/10:20 5/10:20", "20 1 Month 6/10 2")]
    // Up to five days apart, including across the end of a month
    [InlineData("4/10:20 5/15:20", "20 1 Month 6/15 2")]
    [InlineData("4/10:20 5/16:20", "")]
    [InlineData("3/31:20 5/1:20", "20 1 Month 6/1 2")]
    // One new price, amounts that keep changing, and amounts that can't tell the difference yet
    [InlineData("3/10:20 4/10:20 5/10:22", "22 1 Month 6/10 3")]
    [InlineData("3/10:50 4/10:71 5/10:64", "varies 1 Month 6/10 3")]
    [InlineData("4/10:50 5/10:71", "varies 1 Month 6/10 2")]
    [InlineData("3/10:117 4/10:118 5/10:120", "120 1 Month 6/10 3")]
    [InlineData("1/10:117 2/10:117 3/10:117 4/10:118 5/10:120", "120 1 Month 6/10 5")]
    // Weekly, with and without missed weeks
    [InlineData("4/30:31 5/7:31 5/14:31 5/21:31", "31 1 Week 5/28 4")]
    [InlineData("4/9:31 4/23:31 4/30:31 5/21:31", "31 1 Week 5/28 4")]
    [InlineData("4/9:31 4/23:31 4/30:31 5/22:31", "")]
    // One of enough payments was a day off, which doesn't move the day to expect
    [InlineData("4/9:31 4/16:31 4/23:31 4/30:31 5/7:31 5/22:31", "31 1 Week 5/28 6")]
    [InlineData("4/9:31 4/16:31 4/23:31 4/30:31 5/7:31 5/23:31", "")]
    [InlineData("2/26:15 3/26:15 4/23:15 5/21:15", "15 4 Week 6/18 4")]
    [InlineData("1/31:15 2/26:15 3/26:15 4/23:15 5/21:15", "15 4 Week 6/18 4")]
    // Two charges at one place, and one among other spending there
    [InlineData("3/8:9 3/20:83 4/8:9 4/20:83 5/8:9 5/20:83", "9 1 Month 6/8 3;83 1 Month 6/20 3")]
    [InlineData("3/8:9 3/20:4 4/8:9 4/2:13 5/8:9 5/9:6", "9 1 Month 6/8 3")]
    // The day moves around, but nothing else is that amount
    [InlineData("2/10:53 3/7:53 4/12:53 4/20:90 5/6:53", "53 1 Month 6/6 4")]
    // Places that are just visited often
    [InlineData("3/6:9 3/9:9 4/14:5 4/16:9 5/2:7 5/15:9", "")]
    [InlineData("4/2:61 4/9:48 4/17:75 5/3:52 5/12:66 5/20:40", "")]
    [InlineData("4/10:20 5/1:35 5/10:20", "")]
    [InlineData("3/28:20 4/10:20 5/10:20", "")]
    // Once, and one that stopped
    [InlineData("5/10:20", "")]
    [InlineData("3/10:20 4/10:20", "")]
    public Task FindsCharges(string payments, string expected) => AssertFindsAsync(5, payments, expected);

    /// <summary>
    /// Needs only two payments of a charge that is every few months where nothing else is paid, but three elsewhere.
    /// </summary>
    [Theory]
    [InlineData("9/1:247 12/3:247", "247 3 Month 3/3 2")]
    [InlineData("6/1:50 12/1:50", "50 6 Month 6/1 2")]
    [InlineData("6/1:50 9/1:50 12/1:55", "55 3 Month 3/1 3")]
    [InlineData("6/1:50 7/20:12 9/1:50 12/1:50", "50 3 Month 3/1 3")]
    [InlineData("9/1:247 12/3:240", "")]
    [InlineData("9/1:247 10/20:31 12/3:247", "")]
    [InlineData("3/1:50 6/1:50", "")]
    // Next to a monthly charge at the same place, whose older payments don't count
    [InlineData("1/5:9 2/5:9 3/5:9 4/5:9 5/5:9 6/5:9 7/5:9 8/5:9 9/5:9 10/5:9 11/5:9 12/5:9 6/20:80 12/20:80", "9 1 Month 1/5 6;80 6 Month 6/20 2")]
    public Task FindsInfrequentCharges(string payments, string expected) => AssertFindsAsync(12, payments, expected);

    /// <summary>
    /// Finds a yearly fee at a place that also charges monthly, though its price went up.
    /// </summary>
    [Fact]
    public async Task FindsYearlyFee()
    {
        await using FinancialTrackerTestContext test = await FinancialTrackerTestContext.CreateAsync();
        AccountHandle cash = await test.Accounts.Onboard("Cash").WithOpeningBalance(10000m).CreateAsync();
        List<AccountingPeriodHandle> periods = [];
        for (int month = 0; month <= 12; month++)
        {
            DateOnly start = new DateOnly(2025, 12, 1).AddMonths(month);
            periods.Add(await test.Periods.Create(start.Year, start.Month).CreateAsync());
        }
        FundHandle fund = await test.Funds.Create("Health").In(periods[0]).CreateAsync();
        async Task PayAsync(int month, int day, decimal amount) => _ = await test.Transactions.Spending()
            .In(periods[month]).On(new DateOnly(2025, 12, day).AddMonths(month)).For(amount).From(cash).To("Gym", fund).CreateAsync();
        await PayAsync(0, 20, 59m);
        await PayAsync(12, 18, 62m);
        foreach (int month in new[] { 9, 10, 11, 12 })
        {
            await PayAsync(month, 14, 17.49m);
        }

        IReadOnlyCollection<RecurringChargeSuggestionModel> suggestions = await new RecurringChargeTestData(test, cash, fund, periods)
            .GetSuggestionsAsync(new DateOnly(2026, 12, 27));

        Assert.Equal(
            [(17.49m, 1, new DateOnly(2027, 1, 14)), (62m, 12, new DateOnly(2027, 12, 18))],
            suggestions.OrderBy(suggestion => suggestion.Amount)
                .Select(suggestion => (suggestion.Amount!.Value, suggestion.IntervalCount, suggestion.NextDate)));
    }

    /// <summary>
    /// Finds a payment that is split across the user's own accounts, apart from extra payments to one of them.
    /// </summary>
    [Fact]
    public async Task FindsSplitPayments()
    {
        await using FinancialTrackerTestContext test = await FinancialTrackerTestContext.CreateAsync();
        RecurringChargeTestData data = await RecurringChargeTestData.CreateAsync(test, 5);
        (AccountHandle mortgage, AccountHandle escrow) = await data.CreateMortgageAsync();
        DateOnly today = new(2026, 5, 27);
        foreach (int month in new[] { 2, 3, 4, 5 })
        {
            _ = await data.PayMortgage(mortgage, escrow, month, month == 5 ? 130m : 90m).CreateAsync();
        }
        _ = await data.Test.Transactions.Spending().In(data.Periods[3]).On(new DateOnly(2026, 4, 20)).For(64m)
            .From(data.Cash).To(mortgage, data.Fund).CreateAsync();

        RecurringChargeSuggestionModel suggestion = Assert.Single(await data.GetSuggestionsAsync(today));

        Assert.Equal([("Mortgage", 270m), ("Escrow", 130m)], suggestion.Destinations.Select(destination => (destination.Name, destination.Amount!.Value)));
        Assert.Equal((400m, new DateOnly(2026, 6, 1), 4), (suggestion.Amount, suggestion.NextDate, suggestion.TransactionIds.Count));
        await test.Api.PostAsync("/recurring-charges/suggestions/dismiss", new DismissRecurringChargeSuggestionModel { AccountIds = [mortgage.Id, escrow.Id] });
        Assert.Empty(await data.GetSuggestionsAsync(today));
    }

    private static async Task AssertFindsAsync(int monthCount, string payments, string expected)
    {
        await using FinancialTrackerTestContext test = await FinancialTrackerTestContext.CreateAsync();
        RecurringChargeTestData data = await RecurringChargeTestData.CreateAsync(test, monthCount);
        foreach (string payment in payments.Split(' '))
        {
            string[] parts = payment.Split(':', '/');
            _ = await data.Pay(
                new DateOnly(2026, int.Parse(parts[0], CultureInfo.InvariantCulture), int.Parse(parts[1], CultureInfo.InvariantCulture)),
                decimal.Parse(parts[2], CultureInfo.InvariantCulture)).CreateAsync();
        }

        IReadOnlyCollection<RecurringChargeSuggestionModel> suggestions = await data.GetSuggestionsAsync(new DateOnly(2026, monthCount, 27));

        Assert.Equal(
            expected.Split(';', StringSplitOptions.RemoveEmptyEntries).Order(),
            suggestions.Select(suggestion => string.Create(
                CultureInfo.InvariantCulture,
                $"{suggestion.Amount?.ToString("0", CultureInfo.InvariantCulture) ?? "varies"} {suggestion.IntervalCount} {suggestion.IntervalUnit} {suggestion.NextDate.Month}/{suggestion.NextDate.Day} {suggestion.TransactionIds.Count}")).Order());
    }

    /// <summary>
    /// Setting up a suggestion links its payments, counts the weeks without one, and stops the suggestion.
    /// </summary>
    [Fact]
    public async Task SetsUpWithPastPayments()
    {
        await using FinancialTrackerTestContext test = await FinancialTrackerTestContext.CreateAsync();
        RecurringChargeTestData data = await RecurringChargeTestData.CreateAsync(test, 5);
        DateOnly today = new(2026, 5, 27);
        foreach (int days in new[] { 0, 14, 21, 49 })
        {
            _ = await data.Pay(new DateOnly(2026, 4, 2).AddDays(days), 30m).CreateAsync();
        }
        RecurringChargeSuggestionModel suggestion = Assert.Single(await data.GetSuggestionsAsync(today));

        RecurringChargeModel charge = await data.SetUpAsync(RecurringChargeTestData.CreateRequest(suggestion));

        // Four of the eight weeks had a payment
        Assert.Equal(65m, charge.AverageMonthlyAmount);
        RecurringChargeDetailModel detail = await data.GetAsync(charge.Id, today.AddDays(7));
        Assert.Equal([new(2026, 5, 28)], detail.OutstandingDates);
        Assert.Equal(suggestion.TransactionIds.Reverse(), detail.Payments.Select(payment => payment.TransactionId));
        // They came before the schedule, so there is nothing to undo
        Assert.Empty(detail.SkippedDates);
        Assert.Empty(await data.GetSuggestionsAsync(today));
    }

    /// <summary>
    /// Suggests nothing for a charge that was already set up or a place that the user dismissed.
    /// </summary>
    [Fact]
    public async Task LeavesOutKnownPlaces()
    {
        await using FinancialTrackerTestContext test = await FinancialTrackerTestContext.CreateAsync();
        RecurringChargeTestData data = await RecurringChargeTestData.CreateAsync(test, 5);
        DateOnly today = new(2026, 5, 27);
        foreach (int month in new[] { 3, 4, 5 })
        {
            _ = await data.Pay(new DateOnly(2026, month, 10)).CreateAsync();
            _ = await data.Pay(new DateOnly(2026, month, 20), 80m).CreateAsync();
        }
        Assert.Equal(2, (await data.GetSuggestionsAsync(today)).Count);

        // Its payments aren't linked, and the price is a bit different
        _ = await data.SetUpAsync(data.CreateRequest(new DateOnly(2026, 6, 10), 22m));
        RecurringChargeSuggestionModel other = Assert.Single(await data.GetSuggestionsAsync(today));
        Assert.Equal(80m, other.Amount);

        await test.Api.PostAsync("/recurring-charges/suggestions/dismiss", new DismissRecurringChargeSuggestionModel { LocationIds = [other.Destinations[0].LocationId!.Value] });
        Assert.Empty(await data.GetSuggestionsAsync(today));
    }
}
