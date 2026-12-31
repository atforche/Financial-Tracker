/**
 * A validation problem, as every app backend returns it for a refused change: RFC 9457 problem details, with errors
 * by field.
 */
interface ApiError {
  readonly type?: string | null;
  readonly title?: string | null;
  readonly status?: number | null;
  readonly detail?: string | null;
  readonly instance?: string | null;
  readonly errors?: Readonly<Record<string, string[]>>;
}

/**
 * Checks whether a value is a validation problem returned by the API.
 */
const isApiError = function (obj: unknown): obj is ApiError {
  if (typeof obj !== "object" || obj === null) {
    return false;
  }
  if (!("errors" in obj)) {
    return true;
  }

  const { errors } = obj;
  return (
    typeof errors === "object" &&
    errors !== null &&
    !Array.isArray(errors) &&
    Object.values(errors).every(
      (details) =>
        Array.isArray(details) &&
        details.every((detail) => typeof detail === "string"),
    )
  );
};

export { isApiError, type ApiError };
