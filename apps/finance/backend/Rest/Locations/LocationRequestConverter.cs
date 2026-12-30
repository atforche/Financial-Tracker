using Domain.Locations;
using Domain.Validation;
using Models.Locations;

namespace Rest.Locations;

/// <summary>
/// Resolves Locations that requests refer to.
/// </summary>
public sealed class LocationRequestConverter(ILocationRepository locationRepository, LocationService locationService)
{
    /// <summary>
    /// Gets the Location that a request refers to, creating it when it is new. Returns null, along with an error, when it
    /// can't be, or without one when the request doesn't refer to a Location.
    /// </summary>
    public Location? GetLocation(
        LocationInputModel? model,
        string errorKey,
        Dictionary<string, string[]> errors)
    {
        if (model == null)
        {
            return null;
        }
        bool hasLocationId = model.LocationId != null;
        bool hasNewLocationName = !string.IsNullOrWhiteSpace(model.NewLocationName);
        if (hasLocationId == hasNewLocationName)
        {
            errors.Add(errorKey, ["Select an existing Location or explicitly add a new Location"]);
            return null;
        }
        if (model.LocationId != null)
        {
            if (locationRepository.TryGetById(model.LocationId.Value, out Location? existingLocation))
            {
                return existingLocation;
            }
            errors.Add($"{errorKey}.LocationId", [$"Location with ID {model.LocationId.Value} was not found."]);
            return null;
        }
        string normalizedName = LocationService.NormalizeName(model.NewLocationName!);
        if (locationRepository.TryGetByNormalizedName(normalizedName, out Location? matchingLocation))
        {
            return matchingLocation;
        }
        if (locationService.TryCreate(
            new CreateLocationRequest { Name = model.NewLocationName! },
            out Location? newLocation,
            out IEnumerable<ValidationError> validationErrors))
        {
            return newLocation;
        }
        errors.Add(errorKey, validationErrors.Select(error => error.Message).ToArray());
        return null;
    }
}
