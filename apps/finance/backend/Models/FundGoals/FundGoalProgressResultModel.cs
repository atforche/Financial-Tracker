namespace Models.FundGoals;

/// <summary>
/// Model pairing a Fund Goal with its progress for an Accounting Period.
/// </summary>
public sealed class FundGoalProgressResultModel
{
    /// <summary>
    /// Gets the Fund Goal.
    /// </summary>
    public required FundGoalModel FundGoal { get; init; }

    /// <summary>
    /// Gets the calculated progress for the Fund Goal.
    /// </summary>
    public required FundGoalProgressModel Progress { get; init; }

    /// <summary>
    /// Gets the amount assigned to the Fund by planned income that has not posted, which the progress excludes.
    /// </summary>
    public required decimal PendingContribution { get; init; }
}
