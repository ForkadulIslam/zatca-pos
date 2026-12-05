import type { Account } from '~/types/account'

/**
 * Chart-of-accounts tree helpers.
 *
 * The API returns a flat list with no `parent_id`, but codes are hierarchical
 * concatenations: a child's code starts with its parent's code. So the tree can be
 * rebuilt from codes alone — no extra request or stored state.
 */

/** Length of the parent code for each child level. */
const PARENT_CODE_LENGTH: Record<number, number> = { 2: 1, 3: 2, 4: 4 }

/** Levels in the chart: 1 = class, 4 = postable ledger account. */
export const ACCOUNT_LEVELS = [1, 2, 3, 4]

/** Parent code of `account`, or `''` for a level-1 class. */
export function parentCodeOf(account: Account): string {
  const length = PARENT_CODE_LENGTH[account.level]
  return length ? account.code.slice(0, length) : ''
}

/** Code order is tree order, because a parent's code precedes its children's. */
export function sortByCode(accounts: Account[]): Account[] {
  return [...accounts].sort((a, b) => (a.code < b.code ? -1 : a.code > b.code ? 1 : 0))
}

/** Keeps levels 1..`maxLevel`; `null` means every level. */
export function limitToLevel(accounts: Account[], maxLevel: number | null): Account[] {
  return maxLevel === null ? accounts : accounts.filter((account) => account.level <= maxLevel)
}

/** Codes of the accounts in `accounts` that have at least one child there. */
export function collectParentCodes(accounts: Account[]): Set<string> {
  const codes = new Set<string>()
  for (const account of accounts) {
    const parentCode = parentCodeOf(account)
    if (parentCode) codes.add(parentCode)
  }
  return codes
}

/**
 * Rows to render: drops the subtrees hidden behind a collapsed parent.
 * A parent always comes before its descendants in code order, so a single pass
 * can hide a whole subtree by remembering the hidden codes.
 */
export function hideCollapsed(accounts: Account[], collapsedCodes: Set<string>): Account[] {
  const hidden = new Set<string>()
  const rows: Account[] = []

  for (const account of accounts) {
    const parentCode = parentCodeOf(account)
    if (parentCode && (hidden.has(parentCode) || collapsedCodes.has(parentCode))) {
      hidden.add(account.code)
      continue
    }
    rows.push(account)
  }

  return rows
}

/** Collapsed codes with every ancestor of `account` removed, so it is visible. */
export function expandAncestors(collapsedCodes: Set<string>, account: Account): Set<string> {
  const next = new Set(collapsedCodes)
  for (let level = 2; level <= account.level; level++) {
    next.delete(account.code.slice(0, PARENT_CODE_LENGTH[level]))
  }
  return next
}
