using Data;
using Domain.Accounts;
using Domain.Locations;
using Domain.RecurringCharges;
using Domain.RecurringCharges.Queries;
using Domain.Validation;
using Microsoft.AspNetCore.Mvc;
using Models.RecurringCharges;

namespace Rest.RecurringCharges;

/// <summary>
/// REST endpoints for Recurring Charges.
/// </summary>
[ApiController]
[Route("/recurring-charges")]
public sealed class RecurringChargeController(
    UnitOfWork unitOfWork,
    IAccountRepository accountRepository,
    ILocationRepository locationRepository,
    IRecurringChargeRepository recurringChargeRepository,
    RecurringChargeService recurringChargeService,
    RecurringChargeQueryService recurringChargeQueryService,
    RecurringChargeConverter recurringChargeConverter) : ControllerBase
{
    /// <summary>
    /// Gets every Recurring Charge, by when it is expected next, with those that ended last.
    /// </summary>
    [HttpGet("")]
    [ProducesResponseType(typeof(IReadOnlyCollection<RecurringChargeModel>), StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyCollection<RecurringChargeModel>>> GetAllAsync(CancellationToken cancellationToken) =>
        Ok((await recurringChargeQueryService.GetAllAsync(cancellationToken)).Select(recurringChargeConverter.ToModel).ToList());

    /// <summary>
    /// Gets the dates that Recurring Charges are still expected on up to the provided one, earliest first.
    /// </summary>
    [HttpGet("outstanding")]
    [ProducesResponseType(typeof(IReadOnlyCollection<RecurringChargeOccurrenceModel>), StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyCollection<RecurringChargeOccurrenceModel>>> GetOutstandingAsync(
        [FromQuery] DateOnly through,
        CancellationToken cancellationToken) =>
        Ok((await recurringChargeQueryService.GetOutstandingAsync(through, cancellationToken)).Select(recurringChargeConverter.ToModel).ToList());

    /// <summary>
    /// Gets the charges that recent spending looks like but that aren't set up yet, by name.
    /// </summary>
    [HttpGet("suggestions")]
    [ProducesResponseType(typeof(IReadOnlyCollection<RecurringChargeSuggestionModel>), StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyCollection<RecurringChargeSuggestionModel>>> GetSuggestionsAsync(
        [FromQuery] DateOnly today,
        CancellationToken cancellationToken) =>
        Ok((await recurringChargeQueryService.GetSuggestionsAsync(today, cancellationToken)).Select(recurringChargeConverter.ToModel).ToList());

    /// <summary>
    /// Gets a Recurring Charge with its history and the dates it is still expected on up to the provided one.
    /// </summary>
    [HttpGet("{recurringChargeId:guid}")]
    [ProducesResponseType(typeof(RecurringChargeDetailModel), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<RecurringChargeDetailModel>> GetAsync(
        Guid recurringChargeId,
        [FromQuery] DateOnly through,
        CancellationToken cancellationToken)
    {
        RecurringChargeDetails? details = (await recurringChargeQueryService.GetAllAsync(cancellationToken))
            .SingleOrDefault(candidate => candidate.RecurringCharge.Id.Value == recurringChargeId);
        return details == null ? NotFound() : Ok(recurringChargeConverter.ToDetailModel(details, through));
    }

    /// <summary>
    /// Creates a Recurring Charge.
    /// </summary>
    [HttpPost("")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(typeof(ValidationProblemDetails), StatusCodes.Status422UnprocessableEntity)]
    public async Task<IActionResult> CreateAsync(CreateRecurringChargeModel model)
    {
        const string title = "Unable to create recurring charge.";
        Dictionary<string, string[]> errors = [];
        CreateRecurringChargeRequest? request = recurringChargeConverter.ToCreateRequest(model, errors);
        if (request == null)
        {
            return Problem(title, errors);
        }
        return recurringChargeService.TryCreate(request, out _, out IEnumerable<ValidationError> validationErrors)
            ? await SaveAsync()
            : Problem(title, validationErrors);
    }

    /// <summary>
    /// Updates a Recurring Charge.
    /// </summary>
    [HttpPost("{recurringChargeId:guid}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(typeof(ValidationProblemDetails), StatusCodes.Status422UnprocessableEntity)]
    public Task<IActionResult> UpdateAsync(Guid recurringChargeId, UpdateRecurringChargeModel model) =>
        ChangeAsync(recurringChargeId, "Unable to update recurring charge.", (recurringCharge, title) =>
        {
            Dictionary<string, string[]> errors = [];
            UpdateRecurringChargeRequest? request = recurringChargeConverter.ToUpdateRequest(model, errors);
            if (request == null)
            {
                return Problem(title, errors);
            }
            return recurringChargeService.TryUpdate(recurringCharge, request, out IEnumerable<ValidationError> validationErrors)
                ? null
                : Problem(title, validationErrors);
        });

    /// <summary>
    /// Records that a Recurring Charge didn't happen on one of its dates.
    /// </summary>
    [HttpPost("{recurringChargeId:guid}/skip")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(typeof(ValidationProblemDetails), StatusCodes.Status422UnprocessableEntity)]
    public Task<IActionResult> SkipAsync(Guid recurringChargeId, RecurringChargeDateModel model) =>
        ChangeAsync(recurringChargeId, "Unable to skip recurring charge.", (recurringCharge, title) =>
            recurringChargeService.TrySkip(recurringCharge, model.Date, out IEnumerable<ValidationError> errors) ? null : Problem(title, errors));

    /// <summary>
    /// Makes a Recurring Charge expected again on a date that was skipped.
    /// </summary>
    [HttpPost("{recurringChargeId:guid}/unskip")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(typeof(ValidationProblemDetails), StatusCodes.Status422UnprocessableEntity)]
    public Task<IActionResult> UnskipAsync(Guid recurringChargeId, RecurringChargeDateModel model) =>
        ChangeAsync(recurringChargeId, "Unable to undo skipping recurring charge.", (recurringCharge, title) =>
            RecurringChargeService.TryUnskip(recurringCharge, model.Date, out IEnumerable<ValidationError> errors) ? null : Problem(title, errors));

    /// <summary>
    /// Ends a Recurring Charge, so it isn't expected anymore.
    /// </summary>
    [HttpPost("{recurringChargeId:guid}/end")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(typeof(ValidationProblemDetails), StatusCodes.Status422UnprocessableEntity)]
    public Task<IActionResult> EndAsync(Guid recurringChargeId) =>
        ChangeAsync(recurringChargeId, "Unable to end recurring charge.", (recurringCharge, title) =>
            recurringChargeService.TryEnd(recurringCharge, out IEnumerable<ValidationError> errors) ? null : Problem(title, errors));

    /// <summary>
    /// Starts a Recurring Charge that ended again, from the provided date.
    /// </summary>
    [HttpPost("{recurringChargeId:guid}/resume")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(typeof(ValidationProblemDetails), StatusCodes.Status422UnprocessableEntity)]
    public Task<IActionResult> ResumeAsync(Guid recurringChargeId, RecurringChargeDateModel model) =>
        ChangeAsync(recurringChargeId, "Unable to resume recurring charge.", (recurringCharge, title) =>
            recurringChargeService.TryResume(recurringCharge, model.Date, out IEnumerable<ValidationError> errors) ? null : Problem(title, errors));

    /// <summary>
    /// Deletes a Recurring Charge, leaving the Transactions that paid it.
    /// </summary>
    [HttpDelete("{recurringChargeId:guid}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(typeof(ValidationProblemDetails), StatusCodes.Status422UnprocessableEntity)]
    public Task<IActionResult> DeleteAsync(Guid recurringChargeId) =>
        ChangeAsync(recurringChargeId, "Unable to delete recurring charge.", (recurringCharge, _) =>
        {
            recurringChargeService.Delete(recurringCharge);
            return null;
        });

    /// <summary>
    /// Stops suggesting that money goes to accounts or locations regularly.
    /// </summary>
    [HttpPost("suggestions/dismiss")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(typeof(ValidationProblemDetails), StatusCodes.Status422UnprocessableEntity)]
    public async Task<IActionResult> DismissSuggestionAsync(DismissRecurringChargeSuggestionModel model)
    {
        foreach (Guid accountId in model.AccountIds)
        {
            if (!accountRepository.TryGetById(accountId, out Account? account))
            {
                return NotFoundProblem(nameof(model.AccountIds), $"Account with ID {accountId} was not found.");
            }
            account.DismissRecurringChargeSuggestions();
        }
        foreach (Guid locationId in model.LocationIds)
        {
            if (!locationRepository.TryGetById(locationId, out Location? location))
            {
                return NotFoundProblem(nameof(model.LocationIds), $"Location with ID {locationId} was not found.");
            }
            location.DismissRecurringChargeSuggestions();
        }
        return await SaveAsync();
    }

    /// <summary>
    /// Finds a Recurring Charge and saves a change to it, unless the change returns a problem.
    /// </summary>
    private async Task<IActionResult> ChangeAsync(
        Guid recurringChargeId,
        string title,
        Func<RecurringCharge, string, UnprocessableEntityObjectResult?> change) =>
        recurringChargeRepository.TryGetById(recurringChargeId, out RecurringCharge? recurringCharge)
            ? change(recurringCharge, title) ?? await SaveAsync()
            : Problem(title, new Dictionary<string, string[]>
            {
                [nameof(recurringChargeId)] = [$"Recurring charge with ID {recurringChargeId} was not found."],
            });

    private UnprocessableEntityObjectResult NotFoundProblem(string field, string message) =>
        Problem("Unable to dismiss suggestion.", new Dictionary<string, string[]> { [field] = [message] });

    private async Task<IActionResult> SaveAsync()
    {
        await unitOfWork.SaveChangesAsync();
        return NoContent();
    }

    private UnprocessableEntityObjectResult Problem(string title, IEnumerable<ValidationError> errors) =>
        Problem(title, ValidationErrorHelper.GroupValidationErrors(errors));

    private UnprocessableEntityObjectResult Problem(string title, IDictionary<string, string[]> errors) =>
        UnprocessableEntity(new ValidationProblemDetails(errors)
        {
            Title = title,
            Status = StatusCodes.Status422UnprocessableEntity,
        });
}
