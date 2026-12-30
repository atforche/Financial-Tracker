using Models;
using Models.Accounts;
using Models.Transactions;
using Models.Transactions.Types;

namespace Tests.Transactions;

/// <summary>
/// Covers transaction list and date-range filtering, sorting, paging, and typed detail contracts.
/// </summary>
public sealed class TransactionQueryTests
{
    /// <summary>
    /// Distinguishes fully posted transactions and orders them through the public query contract.
    /// </summary>
    [Fact]
    public async Task TransactionListSortsByFullyPostedAndReturnsTypedDetails()
    {
        await using FinancialTrackerTestContext test = await FinancialTrackerTestContext.CreateAsync();
        AccountHandle cash = await test.Accounts.Onboard("Cash").WithOpeningBalance(100m).CreateAsync();
        AccountHandle savings = await test.Accounts.Onboard("Savings").CreateAsync();
        AccountingPeriodHandle july = await test.Periods.Create(2026, 7).CreateAsync();
        TransactionHandle pending = await test.Transactions.Spending().In(july).On(new DateOnly(2026, 7, 15)).For(20m).From(cash).To("Market", await test.Funds.Create("Groceries").In(july).CreateAsync()).CreateAsync();
        TransactionHandle posted = await test.Transactions.Transfer().In(july).On(new DateOnly(2026, 7, 16)).For(10m).From(cash).To(savings).CreateAsync();
        await test.Transactions.PostAsync(posted, cash, new DateOnly(2026, 7, 16));
        await test.Transactions.PostAsync(posted, savings, new DateOnly(2026, 7, 16));

        CollectionModel<TransactionModel> transactions = await test.Api.GetAsync<CollectionModel<TransactionModel>>(
            "/transactions?sort=FullyPostedDescending&limit=1");
        AccountTransactionModel detail = await test.Api.GetAsync<AccountTransactionModel>($"/transactions/{posted.Id}");

        TransactionModel first = Assert.Single(transactions.Items);
        Assert.Equal(posted.Id, first.Id);
        Assert.True(first.FullyPosted);
        _ = Assert.Single(detail.Destinations);
        Assert.Equal("Cash", detail.Source.Account!.Account.Name);
        Assert.Equal("Savings", Assert.Single(detail.Destinations).Account!.Account.Name);
        Assert.NotEqual(posted.Id, pending.Id);
    }

    /// <summary>
    /// Filters to Transactions that are, or are not, posted to every Account they affect, counting a Transaction
    /// posted to only some of its Accounts as not fully posted.
    /// </summary>
    [Fact]
    public async Task TransactionListFiltersByFullyPosted()
    {
        await using FinancialTrackerTestContext test = await FinancialTrackerTestContext.CreateAsync();
        AccountHandle cash = await test.Accounts.Onboard("Cash").WithOpeningBalance(100m).CreateAsync();
        AccountHandle savings = await test.Accounts.Onboard("Savings").CreateAsync();
        AccountingPeriodHandle july = await test.Periods.Create(2026, 7).CreateAsync();
        FundHandle groceries = await test.Funds.Create("Groceries").In(july).CreateAsync();
        TransactionHandle unposted = await test.Transactions.Spending().In(july).On(new DateOnly(2026, 7, 15)).For(20m).From(cash).To("Market", groceries).CreateAsync();
        TransactionHandle partiallyPosted = await test.Transactions.Transfer().In(july).On(new DateOnly(2026, 7, 16)).For(10m).From(cash).To(savings).CreateAsync();
        await test.Transactions.PostAsync(partiallyPosted, cash, new DateOnly(2026, 7, 16));
        TransactionHandle posted = await test.Transactions.Transfer().In(july).On(new DateOnly(2026, 7, 17)).For(5m).From(cash).To(savings).CreateAsync();
        await test.Transactions.PostAsync(posted, cash, new DateOnly(2026, 7, 17));
        await test.Transactions.PostAsync(posted, savings, new DateOnly(2026, 7, 17));

        CollectionModel<TransactionModel> notFullyPosted = await test.Api.GetAsync<CollectionModel<TransactionModel>>(
            "/transactions?filter.fullyPosted=false");
        CollectionModel<TransactionModel> fullyPosted = await test.Api.GetAsync<CollectionModel<TransactionModel>>(
            "/transactions?filter.fullyPosted=true");

        Assert.Equal(
            new[] { unposted.Id, partiallyPosted.Id }.Order(),
            notFullyPosted.Items.Select(transaction => transaction.Id).Order());
        Assert.Equal(posted.Id, Assert.Single(fullyPosted.Items).Id);
    }

    /// <summary>
    /// Returns Transactions that affect a Location through either supported endpoint shape.
    /// </summary>
    [Fact]
    public async Task TransactionListFiltersByLocation()
    {
        await using FinancialTrackerTestContext test = await FinancialTrackerTestContext.CreateAsync();
        AccountHandle cash = await test.Accounts.Onboard("Cash").WithOpeningBalance(100m).CreateAsync();
        AccountHandle savings = await test.Accounts.Onboard("Savings").CreateAsync();
        AccountingPeriodHandle july = await test.Periods.Create(2026, 7).CreateAsync();
        FundHandle groceries = await test.Funds.Create("Groceries").In(july).CreateAsync();
        TransactionHandle spending = await test.Transactions.Spending().In(july).On(new DateOnly(2026, 7, 15)).For(20m).From(cash).To("Market", groceries).CreateAsync();
        TransactionHandle income = await test.Transactions.Income().In(july).On(new DateOnly(2026, 7, 16)).For(100m).From("Employer").To(savings, groceries).CreateAsync();

        AccountTransactionModel spendingDetail = await test.Api.GetAsync<AccountTransactionModel>($"/transactions/{spending.Id}");
        AccountTransactionModel incomeDetail = await test.Api.GetAsync<AccountTransactionModel>($"/transactions/{income.Id}");
        Guid marketId = Assert.Single(spendingDetail.Destinations).Location!.Id;
        Guid employerId = incomeDetail.Source.Location!.Id;

        CollectionModel<TransactionModel> marketTransactions = await test.Api.GetAsync<CollectionModel<TransactionModel>>(
            $"/transactions?filter.locationIds={marketId}");
        CollectionModel<TransactionModel> employerTransactions = await test.Api.GetAsync<CollectionModel<TransactionModel>>(
            $"/transactions?filter.locationIds={employerId}");

        Assert.Equal(spending.Id, Assert.Single(marketTransactions.Items).Id);
        Assert.Equal(income.Id, Assert.Single(employerTransactions.Items).Id);
    }

    /// <summary>
    /// Matches a refund through its source account and through each of the accounts it goes to.
    /// </summary>
    [Fact]
    public async Task RefundFiltersMatchSourceAndEveryDestination()
    {
        await using FinancialTrackerTestContext test = await FinancialTrackerTestContext.CreateAsync();
        AccountHandle credit = await test.Accounts.Onboard("Merchant Credit").WithType(AccountTypeModel.Investment).CreateAsync();
        AccountHandle cash = await test.Accounts.Onboard("Cash").CreateAsync();
        AccountHandle card = await test.Accounts.Onboard("Card").CreateAsync();
        AccountingPeriodHandle july = await test.Periods.Create(2026, 7).CreateAsync();
        FundHandle groceries = await test.Funds.Create("Groceries").In(july).CreateAsync();
        TransactionHandle refund = await test.Transactions.Refund().In(july).On(new DateOnly(2026, 7, 15)).For(25m)
            .From(credit).To(cash, groceries, 10m).To(card, groceries, 15m).CreateAsync();

        AccountTransactionModel detail = await test.Api.GetAsync<AccountTransactionModel>($"/transactions/{refund.Id}");
        Assert.Equal("Merchant Credit", detail.Source.Account!.Account.Name);
        Assert.Equal(["Cash", "Card"], detail.Destinations.Select(destination => destination.Account!.Account.Name));
        foreach (AccountHandle account in new[] { credit, cash, card })
        {
            CollectionModel<TransactionModel> transactions = await test.Api.GetAsync<CollectionModel<TransactionModel>>(
                $"/transactions?filter.accountIds={account.Id}");
            Assert.Equal(refund.Id, Assert.Single(transactions.Items).Id);
        }
    }

    /// <summary>
    /// Applies Account, Fund, period, and type filters before sorting the Transaction page.
    /// </summary>
    [Fact]
    public async Task TransactionListCombinesFiltersAndSortsByDestination()
    {
        await using FinancialTrackerTestContext test = await FinancialTrackerTestContext.CreateAsync();
        AccountHandle cash = await test.Accounts.Onboard("Cash").WithOpeningBalance(100m).CreateAsync();
        AccountHandle savings = await test.Accounts.Onboard("Savings").CreateAsync();
        AccountingPeriodHandle july = await test.Periods.Create(2026, 7).CreateAsync();
        FundHandle groceries = await test.Funds.Create("Groceries").In(july).CreateAsync();
        FundHandle travel = await test.Funds.Create("Travel").In(july).CreateAsync();
        TransactionHandle groceriesTransaction = await test.Transactions.Spending().In(july).On(new DateOnly(2026, 7, 15)).For(20m).From(cash).To("Market", groceries).CreateAsync();
        _ = await test.Transactions.Spending().In(july).On(new DateOnly(2026, 7, 16)).For(30m).From(cash).To("Trip", travel).CreateAsync();
        _ = await test.Transactions.Transfer().In(july).On(new DateOnly(2026, 7, 17)).For(10m).From(cash).To(savings).CreateAsync();

        CollectionModel<TransactionModel> result = await test.Api.GetAsync<CollectionModel<TransactionModel>>(
            $"/transactions?filter.accountIds={cash.Id}&filter.fundIds={groceries.Id}&filter.accountingPeriodIds={july.Id}&filter.types=Spending&sort=Destination");

        TransactionModel transaction = Assert.Single(result.Items);
        Assert.Equal(groceriesTransaction.Id, transaction.Id);
        Assert.Equal(1, result.TotalCount);
    }

    /// <summary>
    /// Applies date sorting and limits after filtering while retaining the unpaged total count.
    /// </summary>
    [Fact]
    public async Task TransactionListSortAndLimitPreserveFilteredTotalCount()
    {
        await using FinancialTrackerTestContext test = await FinancialTrackerTestContext.CreateAsync();
        AccountHandle cash = await test.Accounts.Onboard("Cash").WithOpeningBalance(100m).CreateAsync();
        AccountingPeriodHandle july = await test.Periods.Create(2026, 7).CreateAsync();
        FundHandle groceries = await test.Funds.Create("Groceries").In(july).CreateAsync();
        _ = await test.Transactions.Spending().In(july).On(new DateOnly(2026, 7, 10)).For(10m).From(cash).To("Market", groceries).WithNote("First").CreateAsync();
        _ = await test.Transactions.Spending().In(july).On(new DateOnly(2026, 7, 20)).For(10m).From(cash).To("Market", groceries).WithNote("Second").CreateAsync();
        _ = await test.Transactions.Spending().In(july).On(new DateOnly(2026, 7, 30)).For(10m).From(cash).To("Market", groceries).WithNote("Third").CreateAsync();

        CollectionModel<TransactionModel> response = await test.Api.GetAsync<CollectionModel<TransactionModel>>(
            $"/transactions?filter.accountIds={cash.Id}&filter.accountingPeriodIds={july.Id}&sort=DateDescending&limit=2");

        Assert.Equal(3, response.TotalCount);
        Assert.Equal(2, response.Items.Count);
        Assert.Equal(["Third", "Second"], response.Items.Select(item => item.Note));
    }

    /// <summary>
    /// Includes transactions on both date-range boundaries and excludes adjacent activity.
    /// </summary>
    [Fact]
    public async Task TransactionDateRangeIncludesBothBoundaries()
    {
        await using FinancialTrackerTestContext test = await FinancialTrackerTestContext.CreateAsync();
        AccountHandle cash = await test.Accounts.Onboard("Cash").WithOpeningBalance(100m).CreateAsync();
        AccountingPeriodHandle july = await test.Periods.Create(2026, 7).CreateAsync();
        AccountingPeriodHandle august = await test.Periods.Create(2026, 8).CreateAsync();
        FundHandle groceries = await test.Funds.Create("Groceries").In(july).CreateAsync();
        _ = await test.Transactions.Spending().In(july).On(new DateOnly(2026, 7, 1)).For(10m).From(cash).To("Market", groceries).WithNote("Start").CreateAsync();
        _ = await test.Transactions.Spending().In(july).On(new DateOnly(2026, 7, 31)).For(15m).From(cash).To("Market", groceries).WithNote("End").CreateAsync();
        _ = await test.Transactions.Spending().In(august).On(new DateOnly(2026, 8, 1)).For(20m).From(cash).To("Market", groceries).WithNote("Outside").CreateAsync();

        TransactionsInDateRangeModel transactions = await test.Api.GetAsync<TransactionsInDateRangeModel>(
            "/transactions/date-range?range.start=2026-07-01&range.end=2026-07-31");

        Assert.Equal(2, transactions.Transactions.TotalCount);
        Assert.Contains(transactions.Transactions.Items, item => item.Note == "Start");
        Assert.Contains(transactions.Transactions.Items, item => item.Note == "End");
        Assert.DoesNotContain(transactions.Transactions.Items, item => item.Note == "Outside");
    }

    /// <summary>
    /// Allows either date-range endpoint to constrain Transaction results.
    /// </summary>
    [Fact]
    public async Task TransactionDateRangeEndpointAllowsSingleEndpoints()
    {
        await using FinancialTrackerTestContext test = await FinancialTrackerTestContext.CreateAsync();
        AccountHandle cash = await test.Accounts.Onboard("Cash").WithOpeningBalance(100m).CreateAsync();
        AccountingPeriodHandle july = await test.Periods.Create(2026, 7).CreateAsync();
        FundHandle groceries = await test.Funds.Create("Groceries").In(july).CreateAsync();
        _ = await test.Transactions.Spending().In(july).On(new DateOnly(2026, 7, 1)).For(10m).From(cash).To("Market", groceries).WithNote("Early").CreateAsync();
        _ = await test.Transactions.Spending().In(july).On(new DateOnly(2026, 7, 15)).For(15m).From(cash).To("Market", groceries).WithNote("Middle").CreateAsync();
        _ = await test.Transactions.Spending().In(july).On(new DateOnly(2026, 7, 31)).For(20m).From(cash).To("Market", groceries).WithNote("Late").CreateAsync();

        TransactionsInDateRangeModel throughMiddle = await test.Api.GetAsync<TransactionsInDateRangeModel>(
            "/transactions/date-range?range.end=2026-07-15");
        TransactionsInDateRangeModel fromMiddle = await test.Api.GetAsync<TransactionsInDateRangeModel>(
            "/transactions/date-range?range.start=2026-07-15");

        Assert.Equal(["Middle", "Early"], throughMiddle.Transactions.Items.Select(item => item.Note));
        Assert.Equal(["Late", "Middle"], fromMiddle.Transactions.Items.Select(item => item.Note));
    }
}
