// Dates come from the API as ISO strings; <input type="date"> needs YYYY-MM-DD.
export const toDateInput = (iso) => (iso ? iso.slice(0, 10) : '');

export const formatDate = (iso) =>
  iso ? new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }) : '—';
