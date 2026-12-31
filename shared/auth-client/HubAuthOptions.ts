/**
 * What an app supplies to sign in through the hub.
 */
interface HubAuthOptions {
  /**
   * The app's client id at the hub, which is also its scope and the audience of its tokens.
   */
  readonly appId: string;

  /**
   * The app's client secret at the hub.
   */
  readonly clientSecret: string;

  /**
   * The hub's public issuer URL, such as `https://auth.example.test/`.
   */
  readonly hubUrl: string;

  /**
   * The app's public URL, where the hub returns after sign-in and sign-out.
   */
  readonly appUrl: string;

  /**
   * The secret that encrypts the app's session cookies.
   */
  readonly secret: string;

  /**
   * The public path that explains a refused sign-in, which receives the hub's `error` code.
   */
  readonly accessDeniedPath: string;
}

export type { HubAuthOptions };
