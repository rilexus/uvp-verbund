/** The portal answered with an HTTP error, after any retries. */
export class UvpHttpError extends Error {
  override name = "UvpHttpError";

  constructor(readonly status: number) {
    super(status === 429 ? "The portal's rate limit was exceeded (HTTP 429)" : `The portal returned HTTP ${status}`);
  }
}

/** The portal's answer doesn't have the expected structure. */
export class UvpParseError extends Error {
  override name = "UvpParseError";
}
