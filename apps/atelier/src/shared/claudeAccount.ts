/**
 * Who a Claude account's login really is, as the accounts' list carries it (main/claudeAccounts.ts,
 * main/claudeIdentity.ts): the screen says when a row's token isn't the account it should be.
 */
export type AccountIdentity = {
  /** Where the row's email comes from: the token itself, or `claude auth status` (the folder's cache) when it couldn't be asked. */
  identity: 'token' | 'status'
  /** Another row whose token is the same login (its slug, '' for the Mac's own): both spend one quota. */
  sameAs: string | null
  /** The last login Jarvis ran on this row took another account than the one expected: kept, the person decides. */
  wrongAccount: { expected: string; got: string } | null
}

/** Why a login Jarvis ran didn't give what was asked: another account than the row's, or one already in the list. */
export type LoginProblem = { kind: 'wrongAccount'; expected: string; got: string } | { kind: 'duplicate'; got: string; sameAs: string }
