using System.Globalization;
using System.Net;
using Models.Locations;
using Models.RecurringCharges;
using Models.Transactions.Create;
using Models.Transactions.Types;

namespace Tests.RecurringCharges;

/// <summary>
/// Covers when recurring charges are expected, and what paying, skipping, and ending them does.
/// </summary>
public sealed class RecurringChargeTests
{
    /// <summary>
    /// Expects a charge every so many weeks or months, going back to the 31st after a shorter month.
    /// </summary>
    [Theory]
    [InlineData(1, RecurringChargeIntervalUnitModel.Week, "2026-01-31 2026-02-07 2026-02-14 2026-02-21 2026-02-28")]
    [InlineData(2, RecurringChargeIntervalUnitModel.Week, "2026-01-31 2026-02-14 2026-02-28")]
    [InlineData(1, RecurringChargeIntervalUnitModel.Month, "2026-01-31 2026-02-28 2026-03-31 2026-04-30")]
    [InlineData(3, RecurringChargeIntervalUnitModel.Month, "2026-01-31 2026-04-30")]
    [InlineData(36, RecurringChargeIntervalUnitModel.Month, "2026-01-31 2029-01-31")]
    public async Task FollowsSchedule(int count, RecurringChargeIntervalUnitModel unit, string expected)
    {
        await using FinancialTrackerTestContext test = await FinancialTrackerTestContext.CreateAsync();
        RecurringChargeTestData data = await RecurringChargeTestData.CreateAsync(test, 1);
        var dates = expected.Split(' ').Select(date => DateOnly.Parse(date, CultureInfo.InvariantCulture)).ToList();

        RecurringChargeModel charge = await data.SetUpAsync(data.CreateRequest(dates[0], count: count, unit: unit));

        Assert.Equal(dates[0], charge.NextDate);
        Assert.Equal(dates, (await data.GetAsync(charge.Id, dates[^1])).OutstandingDates);
        IReadOnlyCollection<RecurringChargeOccurrenceModel> outstanding = await test.Api.GetAsync<IReadOnlyCollection<RecurringChargeOccurrenceModel>>(
            $"/recurring-charges/outstanding?through={dates[^1]:yyyy-MM-dd}");
        Assert.Equal(dates, outstanding.Select(occurrence => occurrence.Date));
        Assert.All(outstanding, occurrence => Assert.Equal(charge.Id, occurrence.RecurringCharge.Id));
    }

    /// <summary>
    /// Stops expecting a date once it is paid or skipped, whatever the order, and expects it again once that is undone.
    /// </summary>
    [Fact]
    public async Task PayingAndSkippingSettleDates()
    {
        await using FinancialTrackerTestContext test = await FinancialTrackerTestContext.CreateAsync();
        RecurringChargeTestData data = await RecurringChargeTestData.CreateAsync(test);
        (DateOnly january, DateOnly february, DateOnly march) = (new(2026, 1, 10), new(2026, 2, 10), new(2026, 3, 10));
        RecurringChargeModel charge = await data.SetUpAsync(data.CreateRequest(january));

        // Paid two days after it was due
        TransactionHandle payment = await data.Pay(new DateOnly(2026, 2, 12)).Paying(charge.Id, february).CreateAsync();
        await data.ChangeAsync(charge.Id, "skip", january);

        RecurringChargeDetailModel detail = await data.GetAsync(charge.Id, march);
        Assert.Equal([march], detail.OutstandingDates);
        Assert.Equal(march, detail.NextDate);
        Assert.Equal([january], detail.SkippedDates);
        Assert.Equal((payment.Id, february, new DateOnly(2026, 2, 12)), (detail.LastPayment!.TransactionId, detail.LastPayment.DueDate, detail.LastPayment.Date));
        await data.AssertCannotChangeAsync(charge.Id, "skip", january);
        await data.AssertCannotChangeAsync(charge.Id, "skip", february);
        await data.AssertCannotChangeAsync(charge.Id, "skip", march.AddDays(1));
        await data.AssertCannotChangeAsync(charge.Id, "unskip", march);

        await data.ChangeAsync(charge.Id, "unskip", january);
        await test.Api.DeleteAsync($"/transactions/{payment.Id}");

        detail = await data.GetAsync(charge.Id, march);
        Assert.Equal([january, february, march], detail.OutstandingDates);
        Assert.Empty(detail.Payments);
    }

    /// <summary>
    /// Only lets spending at the charge's place pay it, once for each date that is still expected.
    /// </summary>
    [Fact]
    public async Task ValidatesPayments()
    {
        await using FinancialTrackerTestContext test = await FinancialTrackerTestContext.CreateAsync();
        RecurringChargeTestData data = await RecurringChargeTestData.CreateAsync(test);
        (DateOnly january, DateOnly february, DateOnly march) = (new(2026, 1, 10), new(2026, 2, 10), new(2026, 3, 10));
        RecurringChargeModel charge = await data.SetUpAsync(data.CreateRequest(january));
        TransactionHandle payment = await data.Pay(january).Paying(charge.Id).CreateAsync();
        await data.ChangeAsync(charge.Id, "skip", february);

        await data.AssertCannotPayAsync(data.Pay(january).Paying(charge.Id));
        await data.AssertCannotPayAsync(data.Pay(february).Paying(charge.Id));
        await data.AssertCannotPayAsync(data.Pay(march.AddDays(1)).Paying(charge.Id));
        await data.AssertCannotPayAsync(data.Pay(march, location: "Market").Paying(charge.Id));
        await data.AssertCannotPayAsync(data.Pay(march).Paying(Guid.NewGuid()));
        await data.AssertCannotPayAsync(test.Transactions.Refund().In(data.Periods[2]).On(march).For(20m)
            .From("Gym").To(data.Cash, data.Fund).Paying(charge.Id));

        // A payment can be changed without losing its date, or stop paying the charge
        await data.Pay(january).WithNote("Changed").Paying(charge.Id).UpdateAsync(payment);
        Assert.Equal(march, (await data.GetAsync(charge.Id)).NextDate);
        await data.Pay(january).Paying(null).UpdateAsync(payment);
        Assert.Equal(january, (await data.GetAsync(charge.Id)).NextDate);
    }

    /// <summary>
    /// Expects what the latest date's payment came to, unless the user said the amount is different every time.
    /// </summary>
    [Fact]
    public async Task FollowsLatestAmount()
    {
        await using FinancialTrackerTestContext test = await FinancialTrackerTestContext.CreateAsync();
        RecurringChargeTestData data = await RecurringChargeTestData.CreateAsync(test);
        (DateOnly january, DateOnly february, DateOnly march) = (new(2026, 1, 10), new(2026, 2, 10), new(2026, 3, 10));
        RecurringChargeModel charge = await data.SetUpAsync(data.CreateRequest(january));
        RecurringChargeModel varying = await data.SetUpAsync(data.CreateRequest(january, amount: null, location: "Electric"));
        Assert.Null(varying.AverageMonthlyAmount);

        _ = await test.Api.PostAsync<CreateTransactionModel, AccountTransactionModel>(
            "/transactions/preview", data.Pay(february, 99m).Paying(charge.Id).CreateRequest());
        Assert.Equal(20m, (await data.GetAsync(charge.Id)).Amount);

        TransactionHandle payment = await data.Pay(february, 22m).Paying(charge.Id).CreateAsync();
        Assert.Equal(22m, (await data.GetAsync(charge.Id)).Amount);

        // An earlier date's payment says nothing about the next one
        _ = await data.Pay(january, 21m).Paying(charge.Id).CreateAsync();
        Assert.Equal(22m, (await data.GetAsync(charge.Id)).Amount);

        await data.Pay(february, 23m).Paying(charge.Id).UpdateAsync(payment);
        Assert.Equal(23m, (await data.GetAsync(charge.Id)).Amount);

        // Changing something else about the payment keeps the amount that the user set since
        await UpdateAsync(data, charge.Id, march, amount: 30m);
        await data.Pay(february, 23m).WithNote("Changed").Paying(charge.Id).UpdateAsync(payment);
        Assert.Equal(30m, (await data.GetAsync(charge.Id)).Amount);

        _ = await data.Pay(january, 50m, "Electric").Paying(varying.Id).CreateAsync();
        _ = await data.Pay(february, 71m, "Electric").Paying(varying.Id).CreateAsync();
        RecurringChargeDetailModel detail = await data.GetAsync(varying.Id);
        Assert.Null(detail.Amount);
        Assert.Equal(60.5m, detail.AverageMonthlyAmount);
        Assert.Equal(71m, detail.LastPayment!.Amount);
    }

    /// <summary>
    /// Takes one payment to every account that a charge is split across, and follows what each of them got.
    /// </summary>
    [Fact]
    public async Task PaysSeveralAccounts()
    {
        await using FinancialTrackerTestContext test = await FinancialTrackerTestContext.CreateAsync();
        RecurringChargeTestData data = await RecurringChargeTestData.CreateAsync(test, 3);
        (AccountHandle mortgage, AccountHandle escrow) = await data.CreateMortgageAsync();
        CreateRecurringChargeModel gym = data.CreateRequest(new DateOnly(2026, 1, 1));
        CreateRecurringChargeModel CreateRequest(params (Guid AccountId, decimal? Amount)[] destinations) => new()
        {
            AccountId = gym.AccountId,
            Destinations = destinations.Select(destination => new RecurringChargeDestinationInputModel
            {
                AccountId = destination.AccountId,
                FundId = data.Fund.Id,
                Amount = destination.Amount,
            }).ToList(),
            IntervalCount = 1,
            IntervalUnit = gym.IntervalUnit,
            NextDate = gym.NextDate,
        };
        foreach (CreateRecurringChargeModel invalid in new[]
        {
            CreateRequest(),
            CreateRequest((mortgage.Id, 270m), (mortgage.Id, 90m)),
            CreateRequest((mortgage.Id, 270m), (escrow.Id, null)),
            CreateRequest((data.Cash.Id, 270m)),
            CreateRequest((Guid.NewGuid(), 270m)),
        })
        {
            Assert.Equal(HttpStatusCode.UnprocessableEntity, (await test.Api.PostResponseAsync("/recurring-charges", invalid)).StatusCode);
        }
        RecurringChargeModel charge = await data.SetUpAsync(CreateRequest((mortgage.Id, 270m), (escrow.Id, 90m)));
        Assert.Equal((360m, 360m), (charge.Amount, charge.AverageMonthlyAmount));

        await data.AssertCannotPayAsync(test.Transactions.Spending().In(data.Periods[0]).On(gym.NextDate).For(270m)
            .From(data.Cash).To(mortgage, data.Fund).Paying(charge.Id));
        _ = await data.PayMortgage(mortgage, escrow, 1, 130m).Paying(charge.Id).CreateAsync();

        RecurringChargeDetailModel detail = await data.GetAsync(charge.Id);
        Assert.Equal([270m, 130m], detail.Destinations.Select(destination => destination.Amount));
        Assert.Equal((400m, 400m), (detail.Amount, detail.LastPayment!.Amount));
        Assert.Equal(new DateOnly(2026, 2, 1), detail.NextDate);
    }

    /// <summary>
    /// Keeps the payments of a charge that goes somewhere else from now on, which can still be changed.
    /// </summary>
    [Fact]
    public async Task ChangesDestinations()
    {
        await using FinancialTrackerTestContext test = await FinancialTrackerTestContext.CreateAsync();
        RecurringChargeTestData data = await RecurringChargeTestData.CreateAsync(test, 2);
        (DateOnly january, DateOnly february) = (new(2026, 1, 10), new(2026, 2, 10));
        RecurringChargeModel charge = await data.SetUpAsync(data.CreateRequest(january));
        TransactionHandle payment = await data.Pay(january).Paying(charge.Id).CreateAsync();

        CreateRecurringChargeModel moved = data.CreateRequest(february, 25m, location: "Health Club");
        await test.Api.PostAsync($"/recurring-charges/{charge.Id}", new UpdateRecurringChargeModel
        {
            AccountId = moved.AccountId,
            Destinations = moved.Destinations,
            IntervalCount = moved.IntervalCount,
            IntervalUnit = moved.IntervalUnit,
            NextDate = moved.NextDate,
        });

        await data.Pay(january).WithNote("Changed").Paying(charge.Id).UpdateAsync(payment);
        await data.AssertCannotPayAsync(data.Pay(february).Paying(charge.Id));
        _ = await data.Pay(february, 25m, "Health Club").Paying(charge.Id).CreateAsync();
        RecurringChargeDetailModel detail = await data.GetAsync(charge.Id);
        Assert.Equal([25m, 20m], detail.Payments.Select(paid => paid.Amount));
        Assert.Equal("Health Club", Assert.Single(detail.Destinations).Name);
    }

    /// <summary>
    /// Works out the average per month from the interval, less the share of dates that are skipped once there are enough.
    /// </summary>
    [Fact]
    public async Task AveragesByMonth()
    {
        await using FinancialTrackerTestContext test = await FinancialTrackerTestContext.CreateAsync();
        RecurringChargeTestData data = await RecurringChargeTestData.CreateAsync(test, 2);
        DateOnly start = new(2026, 1, 1);
        RecurringChargeModel yearly = await data.SetUpAsync(data.CreateRequest(start, 139m, 12, location: "Shop"));
        RecurringChargeModel weekly = await data.SetUpAsync(data.CreateRequest(start, 30m, unit: RecurringChargeIntervalUnitModel.Week));
        Assert.Equal(11.58m, yearly.AverageMonthlyAmount);
        Assert.Equal(130m, weekly.AverageMonthlyAmount);

        _ = await data.Pay(start, 30m).Paying(weekly.Id).CreateAsync();
        await data.ChangeAsync(weekly.Id, "skip", start.AddDays(7));
        await data.ChangeAsync(weekly.Id, "skip", start.AddDays(14));
        Assert.Equal(130m, (await data.GetAsync(weekly.Id)).AverageMonthlyAmount);

        _ = await data.Pay(start.AddDays(21), 30m).Paying(weekly.Id).CreateAsync();
        Assert.Equal(65m, (await data.GetAsync(weekly.Id)).AverageMonthlyAmount);
    }

    /// <summary>
    /// Works out what each fund pays of a split charge, from its amounts or from past payments when they vary.
    /// </summary>
    [Theory]
    [InlineData(false, 90, 30)]
    [InlineData(true, 110, 36.67)]
    public async Task SplitsAcrossFunds(bool isVarying, double expected, double monthly)
    {
        await using FinancialTrackerTestContext test = await FinancialTrackerTestContext.CreateAsync();
        RecurringChargeTestData data = await RecurringChargeTestData.CreateAsync(test, 4);
        (AccountHandle mortgage, AccountHandle escrow) = await data.CreateMortgageAsync();
        FundHandle taxes = await test.Funds.Create("Taxes").In(data.Periods[0]).CreateAsync();
        CreateRecurringChargeModel request = data.CreateRequest(new DateOnly(2026, 1, 1), count: 3);
        RecurringChargeDestinationInputModel To(Guid? accountId, LocationInputModel? location, FundHandle fund, decimal amount) =>
            new() { AccountId = accountId, Location = location, FundId = fund.Id, Amount = isVarying ? null : amount };
        RecurringChargeModel charge = await data.SetUpAsync(new CreateRecurringChargeModel
        {
            AccountId = request.AccountId,
            Destinations =
            [
                To(mortgage.Id, null, data.Fund, 270m),
                To(escrow.Id, null, taxes, 90m),
                To(null, new LocationInputModel { NewLocationName = "Insurer" }, data.Fund, 30m),
            ],
            IntervalCount = request.IntervalCount,
            IntervalUnit = request.IntervalUnit,
            NextDate = request.NextDate,
        });
        Assert.Equal(isVarying ? null : 300m, charge.Funds.Single(fund => fund.FundId == data.Fund.Id).ExpectedAmount);

        if (isVarying)
        {
            _ = await data.PayMortgage(mortgage, escrow, 1, 90m).For(390m).To("Insurer", data.Fund, 30m).Paying(charge.Id).CreateAsync();
            _ = await data.PayMortgage(mortgage, escrow, 4, 130m).For(430m).To("Insurer", data.Fund, 30m).Paying(charge.Id).CreateAsync();
        }

        RecurringChargeDetailModel detail = await data.GetAsync(charge.Id);
        Assert.Equal(
            [(data.Fund.Id, 300m, 100m), (taxes.Id, (decimal)expected, (decimal)monthly)],
            detail.Funds.Select(fund => (fund.FundId, fund.ExpectedAmount!.Value, fund.MonthlyAmount!.Value)));
    }

    /// <summary>
    /// Keeps the schedule when the next date wasn't changed, and starts a new one when it was.
    /// </summary>
    [Fact]
    public async Task UpdatesSchedule()
    {
        await using FinancialTrackerTestContext test = await FinancialTrackerTestContext.CreateAsync();
        RecurringChargeTestData data = await RecurringChargeTestData.CreateAsync(test);
        RecurringChargeModel charge = await data.SetUpAsync(data.CreateRequest(new DateOnly(2026, 1, 31)));
        _ = await data.Pay(new DateOnly(2026, 1, 31)).Paying(charge.Id).CreateAsync();

        await UpdateAsync(data, charge.Id, new DateOnly(2026, 2, 28), amount: 25m);
        Assert.Equal([new(2026, 2, 28), new(2026, 3, 31)], (await data.GetAsync(charge.Id, new DateOnly(2026, 4, 1))).OutstandingDates);

        await UpdateAsync(data, charge.Id, new DateOnly(2026, 2, 5), amount: 25m);
        RecurringChargeDetailModel detail = await data.GetAsync(charge.Id, new DateOnly(2026, 3, 31));
        Assert.Equal([new(2026, 2, 5), new(2026, 3, 5)], detail.OutstandingDates);
        _ = Assert.Single(detail.Payments);
    }

    /// <summary>
    /// Expects a charge on the date that the user enters, even if it was skipped then or the charge had ended, unless it
    /// was already paid.
    /// </summary>
    [Fact]
    public async Task StartsFromEnteredDate()
    {
        await using FinancialTrackerTestContext test = await FinancialTrackerTestContext.CreateAsync();
        RecurringChargeTestData data = await RecurringChargeTestData.CreateAsync(test);
        (DateOnly january, DateOnly february, DateOnly march, DateOnly april) =
            (new(2026, 1, 10), new(2026, 2, 10), new(2026, 3, 10), new(2026, 4, 10));
        RecurringChargeModel charge = await data.SetUpAsync(data.CreateRequest(january));
        _ = await data.Pay(january).Paying(charge.Id).CreateAsync();
        TransactionHandle unlinked = await data.Pay(january).CreateAsync();

        await data.ChangeAsync(charge.Id, "skip", february);
        await UpdateAsync(data, charge.Id, february);
        RecurringChargeDetailModel detail = await data.GetAsync(charge.Id, march);
        Assert.Equal([february, march], detail.OutstandingDates);
        Assert.Empty(detail.SkippedDates);

        foreach (DateOnly date in new[] { january, new(202, 1, 10), new(2101, 1, 1) })
        {
            Assert.Equal(HttpStatusCode.UnprocessableEntity, (await PostUpdateAsync(data, charge.Id, date)).StatusCode);
            Assert.Equal(HttpStatusCode.UnprocessableEntity, (await test.Api.PostResponseAsync(
                "/recurring-charges",
                WithPayments(data.CreateRequest(date), unlinked.Id))).StatusCode);
        }

        // Undoing a skip from before it ended makes it due again, and then it goes on from the date entered
        await data.ChangeAsync(charge.Id, "skip", february);
        await test.Api.PostAsync($"/recurring-charges/{charge.Id}/end");
        await data.ChangeAsync(charge.Id, "unskip", february);
        await UpdateAsync(data, charge.Id, april);
        Assert.Equal([april, april.AddMonths(1)], (await data.GetAsync(charge.Id, april.AddMonths(1))).OutstandingDates);
    }

    /// <summary>
    /// Expects nothing from a charge that ended, until it resumes on a later date.
    /// </summary>
    [Fact]
    public async Task EndsAndResumes()
    {
        await using FinancialTrackerTestContext test = await FinancialTrackerTestContext.CreateAsync();
        RecurringChargeTestData data = await RecurringChargeTestData.CreateAsync(test);
        (DateOnly january, DateOnly february, DateOnly april) = (new(2026, 1, 10), new(2026, 2, 10), new(2026, 4, 3));
        RecurringChargeModel charge = await data.SetUpAsync(data.CreateRequest(january));
        _ = await data.Pay(january).Paying(charge.Id).CreateAsync();
        await data.AssertCannotChangeAsync(charge.Id, "resume", april);

        await test.Api.PostAsync($"/recurring-charges/{charge.Id}/end");

        RecurringChargeDetailModel detail = await data.GetAsync(charge.Id);
        Assert.Null(detail.NextDate);
        Assert.Empty(detail.OutstandingDates);
        _ = Assert.Single(detail.Payments);
        await data.AssertCannotPayAsync(data.Pay(february).Paying(charge.Id));
        await data.AssertCannotChangeAsync(charge.Id, "end", april);
        await data.AssertCannotChangeAsync(charge.Id, "resume", january);

        await data.ChangeAsync(charge.Id, "resume", april);
        Assert.Equal([april, new(2026, 5, 3)], (await data.GetAsync(charge.Id, new DateOnly(2026, 5, 31))).OutstandingDates);
    }

    /// <summary>
    /// Deleting a charge leaves its payments, which can then pay another one.
    /// </summary>
    [Fact]
    public async Task DeletingUnlinksPayments()
    {
        await using FinancialTrackerTestContext test = await FinancialTrackerTestContext.CreateAsync();
        RecurringChargeTestData data = await RecurringChargeTestData.CreateAsync(test, 1);
        DateOnly january = new(2026, 1, 10);
        RecurringChargeModel charge = await data.SetUpAsync(data.CreateRequest(january));
        TransactionHandle payment = await data.Pay(january).Paying(charge.Id).CreateAsync();

        await test.Api.DeleteAsync($"/recurring-charges/{charge.Id}");

        Assert.Empty(await data.GetAllAsync());
        AccountTransactionModel transaction = await test.Api.GetAsync<AccountTransactionModel>($"/transactions/{payment.Id}");
        Assert.Null(transaction.RecurringCharge);
        RecurringChargeModel replacement = await data.SetUpAsync(WithPayments(data.CreateRequest(january.AddMonths(1)), payment.Id));
        Assert.Equal(payment.Id, replacement.LastPayment!.TransactionId);
    }

    /// <summary>
    /// Rejects charges that can't be spending from one of the user's accounts.
    /// </summary>
    [Fact]
    public async Task ValidatesCharges()
    {
        await using FinancialTrackerTestContext test = await FinancialTrackerTestContext.CreateAsync();
        RecurringChargeTestData data = await RecurringChargeTestData.CreateAsync(test, 1);
        DateOnly january = new(2026, 1, 10);
        TransactionHandle elsewhere = await data.Pay(january, location: "Market").CreateAsync();

        foreach (CreateRecurringChargeModel request in new[]
        {
            data.CreateRequest(january, amount: 0m),
            data.CreateRequest(january, count: 0),
            data.CreateRequest(january, count: 121),
            data.CreateRequest(january, location: " "),
            WithPayments(data.CreateRequest(january), elsewhere.Id),
            WithPayments(data.CreateRequest(january), Guid.NewGuid()),
        })
        {
            Assert.Equal(HttpStatusCode.UnprocessableEntity, (await test.Api.PostResponseAsync("/recurring-charges", request)).StatusCode);
        }
        Assert.Empty(await data.GetAllAsync());
        Assert.Equal(HttpStatusCode.NotFound, (await test.Api.GetResponseAsync($"/recurring-charges/{Guid.NewGuid()}?through=2026-01-01")).StatusCode);
    }

    /// <summary>
    /// Keeps the account, fund, and place that a charge uses, and moves the charge when places are merged.
    /// </summary>
    [Fact]
    public async Task ProtectsWhatChargesUse()
    {
        await using FinancialTrackerTestContext test = await FinancialTrackerTestContext.CreateAsync();
        RecurringChargeTestData data = await RecurringChargeTestData.CreateAsync(test, 1);
        AccountHandle card = await test.Accounts.Create("Card", data.Periods[0]).CreateAsync();
        CreateRecurringChargeModel request = data.CreateRequest(new DateOnly(2026, 1, 10));
        RecurringChargeModel charge = await data.SetUpAsync(new CreateRecurringChargeModel
        {
            AccountId = card.Id,
            Destinations = request.Destinations,
            IntervalCount = request.IntervalCount,
            IntervalUnit = request.IntervalUnit,
            NextDate = request.NextDate,
        });
        TransactionHandle elsewhere = await data.Pay(new DateOnly(2026, 1, 10), location: "Health Club").CreateAsync();

        foreach (string uri in new[] { $"/accounts/{card.Id}", $"/funds/{data.Fund.Id}", $"/locations/{charge.Destinations[0].LocationId}" })
        {
            HttpResponseMessage response = await test.Api.DeleteResponseAsync(uri);
            Assert.Equal(HttpStatusCode.UnprocessableEntity, response.StatusCode);
            Assert.Contains("Recurring Charges", await response.Content.ReadAsStringAsync(), StringComparison.Ordinal);
        }

        AccountTransactionModel transaction = await test.Api.GetAsync<AccountTransactionModel>($"/transactions/{elsewhere.Id}");
        Guid targetId = Assert.Single(transaction.Destinations).Location!.Id;
        await test.Api.PostAsync($"/locations/{charge.Destinations[0].LocationId}/consolidate", new ConsolidateLocationModel { TargetLocationId = targetId });
        Assert.Equal("Health Club", Assert.Single(Assert.Single(await data.GetAllAsync()).Destinations).Name);
    }

    /// <summary>
    /// Adds up what a charge sends to two places once they are merged, and keeps the larger one's fund.
    /// </summary>
    [Theory]
    [InlineData(0, 1)]
    [InlineData(1, 0)]
    public async Task MergesDestinations(int source, int target)
    {
        await using FinancialTrackerTestContext test = await FinancialTrackerTestContext.CreateAsync();
        RecurringChargeTestData data = await RecurringChargeTestData.CreateAsync(test, 1);
        FundHandle home = await test.Funds.Create("Home").In(data.Periods[0]).CreateAsync();
        DateOnly january = new(2026, 1, 10);
        CreateRecurringChargeModel request = data.CreateRequest(january);
        RecurringChargeModel charge = await data.SetUpAsync(new CreateRecurringChargeModel
        {
            AccountId = request.AccountId,
            Destinations =
            [
                new() { Location = new LocationInputModel { NewLocationName = "Insurer" }, FundId = home.Id, Amount = 30m },
                new() { Location = new LocationInputModel { NewLocationName = "Insurer Inc" }, FundId = data.Fund.Id, Amount = 20m },
            ],
            IntervalCount = request.IntervalCount,
            IntervalUnit = request.IntervalUnit,
            NextDate = request.NextDate,
        });
        var places = charge.Destinations.OrderByDescending(destination => destination.Amount).ToList();

        await test.Api.PostAsync(
            $"/locations/{places[source].LocationId}/consolidate",
            new ConsolidateLocationModel { TargetLocationId = places[target].LocationId!.Value });

        RecurringChargeDestinationModel merged = Assert.Single(Assert.Single(await data.GetAllAsync()).Destinations);
        Assert.Equal((places[target].LocationId, home.Id, 50m), (merged.LocationId, merged.FundId, merged.Amount));
        _ = await data.Pay(january, 55m, places[target].Name).Paying(charge.Id).CreateAsync();
        Assert.Equal(55m, Assert.Single(await data.GetAllAsync()).Amount);
    }

    private static CreateRecurringChargeModel WithPayments(CreateRecurringChargeModel request, params Guid[] transactionIds) => new()
    {
        AccountId = request.AccountId,
        Destinations = request.Destinations,
        IntervalCount = request.IntervalCount,
        IntervalUnit = request.IntervalUnit,
        NextDate = request.NextDate,
        TransactionIds = transactionIds,
    };

    private static async Task UpdateAsync(RecurringChargeTestData data, Guid id, DateOnly nextDate, decimal amount = 20m) =>
        Assert.True((await PostUpdateAsync(data, id, nextDate, amount)).IsSuccessStatusCode);

    private static async Task<HttpResponseMessage> PostUpdateAsync(RecurringChargeTestData data, Guid id, DateOnly nextDate, decimal amount = 20m) =>
        await data.Test.Api.PostResponseAsync($"/recurring-charges/{id}", new UpdateRecurringChargeModel
        {
            AccountId = data.Cash.Id,
            Destinations = (await data.GetAsync(id)).Destinations.Select(destination => new RecurringChargeDestinationInputModel
            {
                AccountId = destination.AccountId,
                Location = destination.LocationId == null ? null : new LocationInputModel { LocationId = destination.LocationId },
                FundId = destination.FundId,
                Amount = amount,
            }).ToList(),
            IntervalCount = 1,
            IntervalUnit = RecurringChargeIntervalUnitModel.Month,
            NextDate = nextDate,
        });
}
