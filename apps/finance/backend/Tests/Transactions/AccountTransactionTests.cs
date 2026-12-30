using System.Net;
using System.Net.Http.Json;
using Microsoft.AspNetCore.Mvc;
using Models.Accounts;
using Models.Transactions;
using Models.Transactions.Create;
using Models.Transactions.Types;

namespace Tests.Transactions;

/// <summary>
/// Covers how an account transaction's type follows from where the money comes from and goes to.
/// </summary>
public sealed class AccountTransactionTests
{
    private const string Cash = "Cash";
    private const string Card = "Card";
    private const string Loan = "Loan";
    private const string Escrow = "Escrow";
    private const string Shop = "Shop";
    private const string Bank = "Bank";

    /// <summary>
    /// The type is worked out from the accounts and locations on each side, plus what incoming money is.
    /// </summary>
    [Theory]
    [InlineData(Cash, Shop, null, null, TransactionTypeModel.Spending)]
    [InlineData(Cash, Loan, null, null, TransactionTypeModel.Spending)]
    [InlineData(Cash, Loan, Shop, null, TransactionTypeModel.Spending)]
    [InlineData(Cash, Card, null, null, TransactionTypeModel.Transfer)]
    [InlineData(Loan, Escrow, null, null, TransactionTypeModel.Transfer)]
    [InlineData(Escrow, Shop, null, null, TransactionTypeModel.Transfer)]
    [InlineData(Shop, Escrow, null, null, TransactionTypeModel.Transfer)]
    [InlineData(Shop, Cash, null, IncomingMoneyModel.Income, TransactionTypeModel.Income)]
    [InlineData(Shop, Cash, Loan, IncomingMoneyModel.Income, TransactionTypeModel.Income)]
    [InlineData(Escrow, Cash, null, IncomingMoneyModel.Income, TransactionTypeModel.Income)]
    [InlineData(Shop, Cash, null, IncomingMoneyModel.Refund, TransactionTypeModel.Refund)]
    [InlineData(Shop, Cash, Card, IncomingMoneyModel.Refund, TransactionTypeModel.Refund)]
    [InlineData(Escrow, Cash, null, IncomingMoneyModel.Refund, TransactionTypeModel.Refund)]
    public async Task CreateAsyncWorksOutTheType(
        string from,
        string to,
        string? alsoTo,
        IncomingMoneyModel? incomingMoney,
        TransactionTypeModel expected)
    {
        await using FinancialTrackerTestContext test = await FinancialTrackerTestContext.CreateAsync();
        Setup setup = await Setup.CreateAsync(test);
        bool isSpendingOrRefund = expected is TransactionTypeModel.Spending or TransactionTypeModel.Refund;
        bool HasFund(string name) => isSpendingOrRefund || (expected == TransactionTypeModel.Income && name is Cash or Card);

        TransactionHandle transaction = await setup.Move(from, [to, .. alsoTo is null ? Array.Empty<string>() : [alsoTo]], incomingMoney, HasFund).CreateAsync();

        AccountTransactionModel detail = await test.Api.GetAsync<AccountTransactionModel>($"/transactions/{transaction.Id}");
        Assert.Equal(expected, detail.TransactionType);
        Assert.Equal(alsoTo is null ? 1 : 2, detail.Destinations.Count);
    }

    /// <summary>
    /// Rejects transactions that aren't one transaction, or whose incoming money is missing or doesn't apply, naming the
    /// part of the request that is wrong.
    /// </summary>
    [Theory]
    [InlineData(Cash, Card, Shop, null, false, "Details.Destinations")]
    [InlineData(Shop, Bank, null, null, false, "Details.Destinations[0].Location")]
    [InlineData(Shop, Cash, null, null, false, "Details.IncomingMoney")]
    [InlineData(Cash, Shop, null, IncomingMoneyModel.Refund, true, "Details.IncomingMoney")]
    [InlineData(Shop, Cash, Loan, IncomingMoneyModel.Refund, true, "Details.Destinations")]
    [InlineData(Escrow, Cash, Shop, IncomingMoneyModel.Income, false, "Details.Destinations")]
    [InlineData(Cash, Card, null, null, true, "Details.Destinations[0].FundAssignments")]
    [InlineData(Cash, Shop, null, null, false, "Details.Destinations[0].Amount")]
    [InlineData(Cash, Cash, null, null, false, "Details.Destinations[0].Account")]
    [InlineData(Cash, Loan, Loan, null, true, "Details.Destinations[1].Account")]
    [InlineData(Cash, Shop, Shop, null, true, "Details.Destinations[1].Location")]
    public async Task CreateAsyncRejectsUnsupportedAccountTransactions(
        string from,
        string to,
        string? alsoTo,
        IncomingMoneyModel? incomingMoney,
        bool hasFunds,
        string expectedErrorKey)
    {
        await using FinancialTrackerTestContext test = await FinancialTrackerTestContext.CreateAsync();
        Setup setup = await Setup.CreateAsync(test);
        CreateTransactionModel request = setup
            .Move(from, [to, .. alsoTo is null ? Array.Empty<string>() : [alsoTo]], incomingMoney, _ => hasFunds).CreateRequest();

        using HttpResponseMessage response = await test.Api.PostResponseAsync("/transactions", request);

        Assert.Equal(HttpStatusCode.UnprocessableEntity, response.StatusCode);
        ValidationProblemDetails? problem = await response.Content.ReadFromJsonAsync<ValidationProblemDetails>();
        Assert.Contains(expectedErrorKey, problem!.Errors.Keys);
    }

    /// <summary>
    /// Rejects pay lines and an expected income source on anything that isn't income.
    /// </summary>
    [Fact]
    public async Task CreateAsyncRejectsIncomeDetailsOnOtherTypes()
    {
        await using FinancialTrackerTestContext test = await FinancialTrackerTestContext.CreateAsync();
        Setup setup = await Setup.CreateAsync(test);
        Guid employer = await test.Api.AddExpectedIncomeSourceAsync(setup.July, "Employer", 100m);

        using HttpResponseMessage pay = await test.Api.PostResponseAsync("/transactions",
            setup.Move(Cash, [Card], null, _ => false).WithPay([new CreateIncomeLineModel { Description = "Pay", Amount = 100m }], []).CreateRequest());
        using HttpResponseMessage planned = await test.Api.PostResponseAsync("/transactions",
            setup.Move(Shop, [Cash], IncomingMoneyModel.Refund, _ => true).PlannedAs(employer).CreateRequest());

        Assert.Equal(HttpStatusCode.UnprocessableEntity, pay.StatusCode);
        Assert.Equal(HttpStatusCode.UnprocessableEntity, planned.StatusCode);
    }

    /// <summary>
    /// Editing a transaction into each other type leaves balances as if it had been entered that way.
    /// </summary>
    [Fact]
    public async Task UpdateAsyncCanChangeTheType()
    {
        await using FinancialTrackerTestContext test = await FinancialTrackerTestContext.CreateAsync();
        Setup setup = await Setup.CreateAsync(test);
        AccountHandle cash = setup.Accounts[Cash];
        AccountHandle card = setup.Accounts[Card];
        AccountTransactionBuilder accountTransaction = setup.Move(Cash, [Shop], null, _ => true);
        TransactionHandle transaction = await accountTransaction.CreateAsync();
        await AssertAsync(TransactionTypeModel.Spending, 900m, 1000m, -100m);

        await accountTransaction.ToNowhere().To(card).UpdateAsync(transaction);
        await AssertAsync(TransactionTypeModel.Transfer, 900m, 1100m, 0m);

        await accountTransaction.From(Shop).ToNowhere().To(card, setup.Fund).As(IncomingMoneyModel.Refund).UpdateAsync(transaction);
        await AssertAsync(TransactionTypeModel.Refund, 1000m, 1100m, 100m);

        await accountTransaction.As(IncomingMoneyModel.Income).UpdateAsync(transaction);
        await AssertAsync(TransactionTypeModel.Income, 1000m, 1100m, 100m);

        await accountTransaction.From(cash).ToNowhere().To(Shop, setup.Fund).As(null).UpdateAsync(transaction);
        await AssertAsync(TransactionTypeModel.Spending, 900m, 1000m, -100m);

        await test.Transactions.PostAsync(transaction, cash, new DateOnly(2026, 7, 15));
        await test.AssertBalanceAsync(cash, 900m, 900m);
        await test.AssertBalanceAsync(setup.Fund, -100m, -100m);
        await test.Transactions.UnpostAsync(transaction);
        await test.Transactions.DeleteAsync(transaction);
        await test.AssertBalanceAsync(cash, 1000m, 1000m);
        await test.AssertBalanceAsync(card, 1000m, 1000m);
        await test.AssertBalanceAsync(setup.Fund, 0m, 0m);

        async Task AssertAsync(TransactionTypeModel type, decimal cashBalance, decimal cardBalance, decimal fundBalance)
        {
            Assert.Equal(type, (await test.Api.GetAsync<AccountTransactionModel>($"/transactions/{transaction.Id}")).TransactionType);
            await test.AssertBalanceAsync(cash, 1000m, cashBalance);
            await test.AssertBalanceAsync(card, 1000m, cardBalance);
            await test.AssertBalanceAsync(setup.Fund, 0m, fundBalance);
        }
    }

    /// <summary>
    /// Merging two locations that one transaction pays combines their amounts and fund assignments.
    /// </summary>
    [Fact]
    public async Task ConsolidatingLocationsCombinesDestinations()
    {
        await using FinancialTrackerTestContext test = await FinancialTrackerTestContext.CreateAsync();
        Setup setup = await Setup.CreateAsync(test);
        TransactionHandle transaction = await setup.Move(Cash, [Shop, Bank], null, _ => true).CreateAsync();
        AccountTransactionModel before = await test.Api.GetAsync<AccountTransactionModel>($"/transactions/{transaction.Id}");
        Guid shopId = before.Destinations.Single(destination => destination.Location!.Name == Shop).Location!.Id;
        Guid bankId = before.Destinations.Single(destination => destination.Location!.Name == Bank).Location!.Id;

        await test.Api.PostAsync(
            $"/locations/{bankId}/consolidate",
            new Models.Locations.ConsolidateLocationModel { TargetLocationId = shopId });

        AccountTransactionModel after = await test.Api.GetAsync<AccountTransactionModel>($"/transactions/{transaction.Id}");
        AccountTransactionDestinationModel destination = Assert.Single(after.Destinations);
        Assert.Equal(shopId, destination.Location!.Id);
        Assert.Equal(100m, destination.Amount);
        Assert.Equal(100m, Assert.Single(destination.FundAssignments).Amount);
        await test.AssertBalanceAsync(setup.Fund, 0m, -100m);
    }

    /// <summary>
    /// A period with one of each kind of account, where any other name is a location.
    /// </summary>
    private sealed class Setup(
        FinancialTrackerTestContext test,
        AccountingPeriodHandle july,
        FundHandle fund,
        Dictionary<string, AccountHandle> accounts)
    {
        public AccountingPeriodHandle July => july;

        public FundHandle Fund => fund;

        public Dictionary<string, AccountHandle> Accounts => accounts;

        public static async Task<Setup> CreateAsync(FinancialTrackerTestContext test)
        {
            var accounts = new Dictionary<string, AccountHandle>
            {
                [Cash] = await test.Accounts.Onboard(Cash).WithOpeningBalance(1000m).CreateAsync(),
                [Card] = await test.Accounts.Onboard(Card).WithOpeningBalance(1000m).CreateAsync(),
                [Loan] = await test.Accounts.Onboard(Loan).WithType(AccountTypeModel.Debt).WithOpeningBalance(1000m).CreateAsync(),
                [Escrow] = await test.Accounts.Onboard(Escrow).WithType(AccountTypeModel.Escrow).WithOpeningBalance(1000m).CreateAsync(),
            };
            AccountingPeriodHandle july = await test.Periods.Create(2026, 7).CreateAsync();
            return new Setup(test, july, await test.Funds.Create("Fund").In(july).CreateAsync(), accounts);
        }

        /// <summary>
        /// Moves $100 between named accounts and locations, split evenly between the destinations.
        /// </summary>
        public AccountTransactionBuilder Move(
            string from,
            IReadOnlyCollection<string> destinations,
            IncomingMoneyModel? incomingMoney,
            Func<string, bool> hasFund)
        {
            AccountTransactionBuilder builder = test.Transactions.Transfer().In(july).On(new DateOnly(2026, 7, 15)).For(100m).As(incomingMoney);
            _ = accounts.TryGetValue(from, out AccountHandle? source) ? builder.From(source) : builder.From(from);
            foreach (string to in destinations)
            {
                FundHandle? destinationFund = hasFund(to) ? fund : null;
                _ = accounts.TryGetValue(to, out AccountHandle? account)
                    ? builder.To(account, destinationFund, 100m / destinations.Count)
                    : builder.To(to, destinationFund, 100m / destinations.Count);
            }
            return builder;
        }
    }
}
