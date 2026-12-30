using Domain.AccountingPeriods;

namespace Domain.Accounts;

/// <summary>
/// Entity class representing an Account
/// </summary> 
public class Account : Entity<AccountId>
{
    /// <summary>
    /// Name for this Account
    /// </summary>
    public string Name { get; internal set; }

    /// <summary>
    /// Financial institution for this Account.
    /// </summary>
    public string? FinancialInstitution { get; internal set; }

    /// <summary>
    /// Type for this Account
    /// </summary>
    public AccountType Type { get; private set; }

    /// <summary>
    /// Accounting Period that this Account was opened in
    /// </summary>
    public AccountingPeriodId? OpeningAccountingPeriodId { get; private set; }

    /// <summary>
    /// Date that this Account was opened
    /// </summary>
    public DateOnly? DateOpened { get; private set; }

    /// <summary>
    /// Balance assigned during onboarding before accounting periods exist
    /// </summary>
    public decimal? OnboardedBalance { get; private set; }

    /// <summary>
    /// True if this Account was created during onboarding, false otherwise
    /// </summary>
    public bool IsOnboarded => OpeningAccountingPeriodId == null && DateOpened == null;

    /// <summary>
    /// Whether the user dismissed the suggestion that money goes to this Account regularly
    /// </summary>
    public bool IgnoresRecurringChargeSuggestions { get; private set; }

    /// <summary>
    /// Stops suggesting that money goes to this Account regularly
    /// </summary>
    public void DismissRecurringChargeSuggestions() => IgnoresRecurringChargeSuggestions = true;

    /// <summary>
    /// Constructs a new instance of this class
    /// </summary>
    internal Account(
        string name,
        string? financialInstitution,
        AccountType type,
        AccountingPeriodId openingAccountingPeriodId,
        DateOnly dateOpened)
        : base(new AccountId(Guid.NewGuid()))
    {
        Name = name;
        FinancialInstitution = financialInstitution;
        Type = type;
        OpeningAccountingPeriodId = openingAccountingPeriodId;
        DateOpened = dateOpened;
        OnboardedBalance = null;
    }

    /// <summary>
    /// Constructs a new onboarded instance of this class
    /// </summary>
    internal Account(string name, string? financialInstitution, AccountType type, decimal onboardedBalance)
        : base(new AccountId(Guid.NewGuid()))
    {
        Name = name;
        FinancialInstitution = financialInstitution;
        Type = type;
        OpeningAccountingPeriodId = null;
        DateOpened = null;
        OnboardedBalance = onboardedBalance;
    }

    /// <summary>
    /// Constructs a new default instance of this class
    /// </summary>
    private Account() : base()
    {
        Name = "";
        OpeningAccountingPeriodId = null;
    }
}

/// <summary>
/// Value object class representing the ID of an <see cref="Account"/>
/// </summary>
public record AccountId : EntityId
{
    /// <summary>
    /// Constructs a new instance of this class. 
    /// </summary>
    internal AccountId(Guid value)
        : base(value)
    {
    }
}
