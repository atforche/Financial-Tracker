/**
 * Returns how a role is shown, from the name the hub's app list gives it: "read-only" becomes "Read-only".
 */
const roleLabel = function (role: string): string {
  return role === "" ? role : `${role.charAt(0).toUpperCase()}${role.slice(1)}`;
};

export default roleLabel;
