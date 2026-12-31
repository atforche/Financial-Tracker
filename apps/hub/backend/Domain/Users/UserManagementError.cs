namespace Domain.Users;

/// <summary>
/// Describes why a user management change was refused.
/// </summary>
/// <param name="Kind">Category of the failure.</param>
/// <param name="Field">Input field the failure concerns, or <see langword="null"/> when it concerns the whole request.</param>
/// <param name="Message">Message describing the failure.</param>
public sealed record UserManagementError(UserManagementErrorKind Kind, string? Field, string Message);
