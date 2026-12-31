/**
 * The signed-in user, as the application shell shows them.
 */
interface ShellUser {
  readonly name: string;
  readonly email: string;
}

export type { ShellUser };
