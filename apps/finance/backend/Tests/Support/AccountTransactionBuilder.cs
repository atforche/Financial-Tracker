using Models.Funds;
using Models.Locations;
using Models.Transactions;
using Models.Transactions.Create;
using Models.Transactions.Update;

namespace Tests.Support;

/// <summary>
/// Builds money moving from an account or location to one or more accounts or locations.
/// </summary>
internal sealed class AccountTransactionBuilder(TestApiClient apiClient, IncomingMoneyModel? incomingMoney = null)
    : TransactionBuilder<AccountTransactionBuilder>(apiClient)
{
    private readonly List<(AccountHandle? Account, string? Location, BuiltInPartyModel? BuiltInParty, decimal? Amount, IReadOnlyCollection<(FundHandle Fund, decimal? Amount)> Funds)> _destinations = [];
    private AccountHandle? _sourceAccount;
    private string? _sourceLocation;
    private BuiltInPartyModel? _sourceBuiltInParty;
    private IncomingMoneyModel? _incomingMoney = incomingMoney;
    private IReadOnlyCollection<CreateIncomeLineModel> _incomeLines = [];
    private IReadOnlyCollection<CreateIncomeDeductionModel> _incomeDeductions = [];
    private Guid? _expectedIncomeSourceId;
    private RecurringChargeLinkModel? _recurringCharge;
    private string? _note = "Account transaction";

    /// <summary>
    /// Sets the source account.
    /// </summary>
    public AccountTransactionBuilder From(AccountHandle account)
    {
        (_sourceAccount, _sourceLocation, _sourceBuiltInParty) = (account, null, null);
        return this;
    }

    /// <summary>
    /// Sets the source location.
    /// </summary>
    public AccountTransactionBuilder From(string location)
    {
        (_sourceAccount, _sourceLocation, _sourceBuiltInParty) = (null, location, null);
        return this;
    }

    /// <summary>
    /// Sets the built-in source.
    /// </summary>
    public AccountTransactionBuilder From(BuiltInPartyModel builtInParty)
    {
        (_sourceAccount, _sourceLocation, _sourceBuiltInParty) = (null, null, builtInParty);
        return this;
    }

    /// <summary>
    /// Adds a destination account and its fund, if any. It receives the transaction amount unless given its own amount, and
    /// assigns all of that to the fund unless given its own assigned amount.
    /// </summary>
    public AccountTransactionBuilder To(AccountHandle account, FundHandle? fund = null, decimal? amount = null, decimal? assigned = null)
    {
        _destinations.Add((account, null, null, amount, fund is null ? [] : [(fund, assigned)]));
        return this;
    }

    /// <summary>
    /// Adds a destination location and its fund, if any. It receives the transaction amount unless given its own amount.
    /// </summary>
    public AccountTransactionBuilder To(string location, FundHandle? fund = null, decimal? amount = null)
    {
        _destinations.Add((null, location, null, amount, fund is null ? [] : [(fund, null)]));
        return this;
    }

    /// <summary>
    /// Adds a built-in destination and its fund, if any. It receives the transaction amount unless given its own amount.
    /// </summary>
    public AccountTransactionBuilder To(BuiltInPartyModel builtInParty, FundHandle? fund = null, decimal? amount = null)
    {
        _destinations.Add((null, null, builtInParty, amount, fund is null ? [] : [(fund, null)]));
        return this;
    }

    /// <summary>
    /// Adds a destination location that receives the transaction amount, split across several funds.
    /// </summary>
    public AccountTransactionBuilder ToSplit(string location, params (FundHandle Fund, decimal? Amount)[] funds)
    {
        _destinations.Add((null, location, null, null, funds));
        return this;
    }

    /// <summary>
    /// Removes every destination, so that an update can send the money somewhere else.
    /// </summary>
    public AccountTransactionBuilder ToNowhere()
    {
        _destinations.Clear();
        return this;
    }

    /// <summary>
    /// Sets whether money coming into a tracked account is income or a refund.
    /// </summary>
    public AccountTransactionBuilder As(IncomingMoneyModel? incomingMoney)
    {
        _incomingMoney = incomingMoney;
        return this;
    }

    /// <summary>
    /// Sets the income lines and deductions that the amount is made up of.
    /// </summary>
    public AccountTransactionBuilder WithPay(
        IReadOnlyCollection<CreateIncomeLineModel> lines,
        IReadOnlyCollection<CreateIncomeDeductionModel> deductions)
    {
        (_incomeLines, _incomeDeductions) = (lines, deductions);
        return this;
    }

    /// <summary>
    /// Plans the income as the Expected Income Source with the provided ID, so its fund assignments count toward Fund Goals.
    /// </summary>
    public AccountTransactionBuilder PlannedAs(Guid expectedIncomeSourceId)
    {
        _expectedIncomeSourceId = expectedIncomeSourceId;
        return this;
    }

    /// <summary>
    /// Links the spending to a date that the recurring charge with the provided ID is due, or to none.
    /// </summary>
    public AccountTransactionBuilder Paying(Guid? recurringChargeId, DateOnly? date = null)
    {
        _recurringCharge = recurringChargeId is Guid id ? new RecurringChargeLinkModel { RecurringChargeId = id, Date = date ?? Date } : null;
        return this;
    }

    /// <summary>
    /// Sets the note.
    /// </summary>
    public AccountTransactionBuilder WithNote(string? note)
    {
        _note = note;
        return this;
    }

    /// <inheritdoc/>
    public override CreateTransactionModel CreateRequest() => new CreateAccountTransactionModel
    {
        AccountingPeriodId = PeriodId,
        Date = Date,
        Note = _note,
        Amount = Amount,
        Details = CreateDetails(),
    };

    /// <inheritdoc/>
    public override UpdateTransactionModel UpdateRequest() => new UpdateAccountTransactionModel
    {
        Date = Date,
        Note = _note,
        Amount = Amount,
        Details = CreateDetails(),
    };

    private CreateAccountTransactionDetailsModel CreateDetails() => new()
    {
        Source = new CreateAccountTransactionSourceModel
        {
            AccountId = _sourceAccount?.Id,
            Location = ToLocation(_sourceLocation),
            BuiltInParty = _sourceBuiltInParty,
        },
        Destinations = _destinations.Select(destination => new CreateAccountTransactionDestinationModel
        {
            AccountId = destination.Account?.Id,
            Location = ToLocation(destination.Location),
            BuiltInParty = destination.BuiltInParty,
            Amount = destination.Amount ?? Amount,
            FundAssignments = destination.Funds.Select(assignment => new CreateFundAmountModel
            {
                FundId = assignment.Fund.Id,
                Amount = assignment.Amount ?? destination.Amount ?? Amount,
            }).ToList(),
        }).ToList(),
        IncomingMoney = _incomingMoney,
        IncomeLines = _incomeLines,
        IncomeDeductions = _incomeDeductions,
        ExpectedIncomeSourceId = _expectedIncomeSourceId,
        RecurringCharge = _recurringCharge,
    };

    private static LocationInputModel? ToLocation(string? name) => name is null ? null : new LocationInputModel { NewLocationName = name };
}
