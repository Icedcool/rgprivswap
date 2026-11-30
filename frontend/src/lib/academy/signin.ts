/** The exact text an admin signs. The timestamp stops an old signature being replayed. */
export const signInMessage = (address: string, issuedAt: string) =>
  `Privacy Academy admin sign-in\naddress: ${address.toLowerCase()}\nissued: ${issuedAt}`;
