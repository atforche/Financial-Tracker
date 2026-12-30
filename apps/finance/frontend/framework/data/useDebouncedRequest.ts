"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Delay after the last change before sending a request, so typing does not send a request per keystroke.
 */
const requestDelayMilliseconds = 300;

/**
 * A result and the key of the request it answers. The value is null when the request failed.
 */
interface RequestResult<T> {
  readonly key: string;
  readonly value: T | null;
}

/**
 * Options for the useDebouncedRequest hook.
 */
interface DebouncedRequestOptions<T> {
  /**
   * Identifies everything the request depends on, so a change sends a new one. Null when there is nothing to request.
   */
  readonly key: string | null;

  /**
   * Sends the request for the current key. Resolves to null when it fails.
   */
  readonly request: () => Promise<T | null>;

  /**
   * The result already known for the initial key, which is then not requested.
   */
  readonly initialValue?: T | null;

  /**
   * Whether a failed request leaves the last result in place, as stale, rather than replacing it with null.
   */
  readonly keepsLastOnFailure?: boolean;

  /**
   * Whether to send the first request without a delay.
   */
  readonly startsImmediately?: boolean;
}

/**
 * Sends a request shortly after its key stops changing, ignoring answers to outdated requests. The last result stays
 * available, as stale, while the next one loads and while there is nothing to request. It is null until a request has
 * been answered.
 */
const useDebouncedRequest = function <T>({
  key,
  request,
  initialValue = null,
  keepsLastOnFailure = false,
  startsImmediately = false,
}: DebouncedRequestOptions<T>): {
  readonly result: RequestResult<T> | null;
  readonly isStale: boolean;
} {
  const [result, setResult] = useState<RequestResult<T> | null>(() =>
    key === null || initialValue === null ? null : { key, value: initialValue },
  );
  const latestRequest = useRef(request);
  const answeredKey = useRef<string | null>(null);
  const skipsDelay = useRef(startsImmediately);

  useEffect(() => {
    latestRequest.current = request;
    answeredKey.current = result?.value === null ? null : (result?.key ?? null);
  });

  useEffect(() => {
    if (key === null || answeredKey.current === key) {
      return undefined;
    }
    let cancelled = false;
    const handleFailure = (): void => {
      if (!cancelled && !keepsLastOnFailure) {
        setResult({ key, value: null });
      }
    };
    const timeout = setTimeout(
      () => {
        skipsDelay.current = false;
        latestRequest
          .current()
          .then((value) => {
            if (value === null) {
              handleFailure();
            } else if (!cancelled) {
              setResult({ key, value });
            }
          })
          .catch(handleFailure);
      },
      skipsDelay.current ? 0 : requestDelayMilliseconds,
    );
    return (): void => {
      cancelled = true;
      clearTimeout(timeout);
    };
  }, [keepsLastOnFailure, key]);

  return { result, isStale: result !== null && result.key !== key };
};

export default useDebouncedRequest;
