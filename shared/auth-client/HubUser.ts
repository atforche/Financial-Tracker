/**
 * The signed-in user, as the hub describes them.
 */
interface HubUser {
  /**
   * The user's display name.
   */
  readonly name: string;

  /**
   * The user's email address.
   */
  readonly email: string;
}

export type { HubUser };
