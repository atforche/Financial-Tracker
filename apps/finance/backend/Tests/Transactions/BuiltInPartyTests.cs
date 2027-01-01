using System.Net;
using Models;
using Models.Accounts;
using Models.Locations;
using Models.Transactions;
using Models.Transactions.Types;

namespace Tests.Transactions;

/// <summary>
/// Covers transactions whose money has no real account or location on one side.
/// </summary>
public sealed class BuiltInPartyTests
{
    private static readonly DateOnly Date = new(2026, 7, 15);

    /// <summary>
    /// Interest, cash back, and gifts into a tracked account are income, without having to say so or naming a location.
    /// </summary>
    [Theory]
    [InlineData(BuiltInPartyModel.InterestOrDividends, IncomingMoneyModel.Income)]
    [InlineData(BuiltInPartyModel.CashBack, null)]
    [InlineData(BuiltInPartyModel.Gift, null)]
    public async Task MoneyIntoTrackedAccountIsIncome(BuiltInPartyModel party, IncomingMoneyModel? incomingMoney)
    {
        await using FinancialTrackerTestContext test = await FinancialTrackerTestContext.CreateAsync();
        AccountHandle savings = await test.Accounts.Onboard("Savings").WithOpeningBalance(100m).CreateAsync();
        AccountingPeriodHandle july = await test.Periods.Create(2026, 7).CreateAsync();
        FundHandle reserve = await test.Funds.Create("Reserve").In(july).CreateAsync();
        TransactionHandle transaction = await test.Transactions.Income().As(incomingMoney).In(july).On(Date).For(5m)
            .From(party).To(savings, reserve).CreateAsync();
        await test.Transactions.PostAsync(transaction, savings, Date);

        AccountTransactionModel saved = await GetTransactionAsync(test);
        Assert.Equal(TransactionTypeModel.Income, saved.TransactionType);
        Assert.Equal(party, saved.Source.BuiltInParty);
        Assert.Null(saved.Source.Location);
        await test.AssertBalanceAsync(savings, 105m, 105m);
        await test.AssertBalanceAsync(reserve, 5m, 5m);
        Assert.Empty((await test.Api.GetAsync<CollectionModel<LocationModel>>("/locations")).Items);
    }

    /// <summary>
    /// Dividends into an untracked account and fees out of one are transfers, which leave funds alone.
    /// </summary>
    [Fact]
    public async Task MoneyInAndOutOfUntrackedAccountIsTransfer()
    {
        await using FinancialTrackerTestContext test = await FinancialTrackerTestContext.CreateAsync();
        AccountHandle retirement = await test.Accounts.Onboard("Retirement").WithType(AccountTypeModel.Retirement).WithOpeningBalance(100m).CreateAsync();
        AccountingPeriodHandle july = await test.Periods.Create(2026, 7).CreateAsync();
        TransactionHandle dividends = await test.Transactions.Transfer().In(july).On(Date).For(20m)
            .From(BuiltInPartyModel.InterestOrDividends).To(retirement).CreateAsync();
        await test.Transactions.PostAsync(dividends, retirement, Date);
        Assert.Equal(TransactionTypeModel.Transfer, (await GetTransactionAsync(test)).TransactionType);

        TransactionHandle fees = await test.Transactions.Transfer().In(july).On(Date).For(3m)
            .From(retirement).To(BuiltInPartyModel.Fees).CreateAsync();
        await test.Transactions.PostAsync(fees, retirement, Date);

        await test.AssertBalanceAsync(retirement, 117m, 117m);
        CollectionModel<TransactionModel> transactions = await test.Api.GetAsync<CollectionModel<TransactionModel>>("/transactions");
        Assert.All(transactions.Items, transaction => Assert.Equal(TransactionTypeModel.Transfer, transaction.TransactionType));
    }

    /// <summary>
    /// Fees out of a tracked account are spending from a fund.
    /// </summary>
    [Fact]
    public async Task FeesFromTrackedAccountAreSpending()
    {
        await using FinancialTrackerTestContext test = await FinancialTrackerTestContext.CreateAsync();
        AccountHandle checking = await test.Accounts.Onboard("Checking").WithOpeningBalance(100m).CreateAsync();
        AccountingPeriodHandle july = await test.Periods.Create(2026, 7).CreateAsync();
        FundHandle reserve = await test.Funds.Create("Reserve").In(july).CreateAsync();
        TransactionHandle fees = await test.Transactions.Spending().In(july).On(Date).For(3m)
            .From(checking).To(BuiltInPartyModel.Fees, reserve).CreateAsync();
        await test.Transactions.PostAsync(fees, checking, Date);

        AccountTransactionModel saved = await GetTransactionAsync(test);
        Assert.Equal(TransactionTypeModel.Spending, saved.TransactionType);
        Assert.Equal(BuiltInPartyModel.Fees, Assert.Single(saved.Destinations).BuiltInParty);
        await test.AssertBalanceAsync(checking, 97m, 97m);
        await test.AssertBalanceAsync(reserve, -3m, -3m);
    }

    /// <summary>
    /// Each built-in party only makes sense on one side, and with one of the user's accounts on the other.
    /// </summary>
    [Fact]
    public async Task CreateRejectsPartiesThatDoNotFit()
    {
        await using FinancialTrackerTestContext test = await FinancialTrackerTestContext.CreateAsync();
        AccountHandle checking = await test.Accounts.Onboard("Checking").WithOpeningBalance(100m).CreateAsync();
        AccountHandle loan = await test.Accounts.Onboard("Loan").WithType(AccountTypeModel.Debt).WithOpeningBalance(100m).CreateAsync();
        AccountHandle card = await test.Accounts.Onboard("Card").WithType(AccountTypeModel.CreditCard).WithOpeningBalance(100m).CreateAsync();
        AccountingPeriodHandle july = await test.Periods.Create(2026, 7).CreateAsync();
        FundHandle reserve = await test.Funds.Create("Reserve").In(july).CreateAsync();

        await AssertRejectedAsync(test.Transactions.Transfer().From(BuiltInPartyModel.InterestOrDividends).To(loan));
        await AssertRejectedAsync(test.Transactions.Income().From(BuiltInPartyModel.InterestOrDividends).To(card, reserve));
        await AssertRejectedAsync(test.Transactions.Refund().From(BuiltInPartyModel.Gift).To(checking, reserve));
        await AssertRejectedAsync(test.Transactions.Income().From(BuiltInPartyModel.Fees).To(checking, reserve));
        await AssertRejectedAsync(test.Transactions.Spending().From(checking).To(BuiltInPartyModel.Gift, reserve));
        await AssertRejectedAsync(test.Transactions.Transfer().From(BuiltInPartyModel.Gift).To("Market"));
        await AssertRejectedAsync(test.Transactions.Transfer().From(BuiltInPartyModel.Gift).To(BuiltInPartyModel.Fees));
        await AssertRejectedAsync(test.Transactions.Spending().From(checking)
            .To(BuiltInPartyModel.Fees, reserve, 4m).To(BuiltInPartyModel.Fees, reserve, 6m));

        async Task AssertRejectedAsync(AccountTransactionBuilder transaction)
        {
            using HttpResponseMessage response = await test.Api.PostResponseAsync(
                "/transactions",
                transaction.In(july).On(Date).For(10m).CreateRequest());
            Assert.Equal(HttpStatusCode.UnprocessableEntity, response.StatusCode);
        }
    }

    private static async Task<AccountTransactionModel> GetTransactionAsync(FinancialTrackerTestContext test) =>
        Assert.IsType<AccountTransactionModel>(
            Assert.Single((await test.Api.GetAsync<CollectionModel<TransactionModel>>("/transactions")).Items));
}
