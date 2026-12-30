import { isApiError } from "@/framework/data/apiError";
import mapApiValidationError from "@/framework/forms/mapApiValidationError";

/**
 * Describes why a request failed, using the API's messages when it sent any. Server actions return this rather than
 * throwing, because production builds hide a thrown error's message.
 */
const describeActionFailure = function (
  error: unknown,
  fallback: string,
): string {
  if (!isApiError(error)) {
    return fallback;
  }
  const { errorTitle, unmappedErrors } = mapApiValidationError(error, {});
  return unmappedErrors ?? errorTitle ?? fallback;
};

export default describeActionFailure;
