/**
 * 12-Hour Edit Rule: Transactions can only be edited within 12 hours of creation.
 * Uses createdAt from MongoDB timestamps.
 */
const EDIT_WINDOW_HOURS = 12;
const EDIT_WINDOW_MS = EDIT_WINDOW_HOURS * 60 * 60 * 1000;

export const canEditTransaction = (createdAt) => {
  if (!createdAt) return false;
  const created = new Date(createdAt).getTime();
  const now = Date.now();
  return now - created < EDIT_WINDOW_MS;
};

export const getRemainingEditTime = (createdAt) => {
  if (!createdAt) return 0;
  const created = new Date(createdAt).getTime();
  const elapsed = Date.now() - created;
  const remaining = EDIT_WINDOW_MS - elapsed;
  return Math.max(0, Math.floor(remaining / 1000)); // seconds remaining
};
