// Turns any axios/network error into a user-facing message.
export function getErrorMessage(err) {
  if (err?.response?.data?.error?.message) return err.response.data.error.message;
  if (err?.code === 'ECONNABORTED') return 'The request timed out. Please try again.';
  if (err?.request && !err.response) return 'Cannot reach the server. Check your connection and try again.';
  return err?.message || 'Something went wrong. Please try again.';
}

// Maps server validation details ([{ field, message }]) to { field: message }.
export function getFieldErrors(err) {
  const details = err?.response?.data?.error?.details;
  if (!Array.isArray(details)) return {};
  return Object.fromEntries(details.filter((d) => d.field).map((d) => [d.field, d.message]));
}

export const isNetworkError = (err) => Boolean(err?.request && !err.response);
export const isConcurrentModification = (err) =>
  err?.response?.status === 409 && err?.response?.data?.error?.code === 'CONCURRENT_MODIFICATION';
