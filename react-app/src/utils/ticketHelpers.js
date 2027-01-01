/**
 * gallery.json helpers. Gallery is read-only.
 *
 * date is YYYY-MM-DD, or "14 Feb" when the year is unknown, or null.
 */

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const FULL_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

const fullDate = (ticket) => (ticket?.date || '').match(FULL_DATE);

export const extractYear = (ticket) => fullDate(ticket)?.[1] || null;

export const formatShowDate = (ticket) => {
  if (!ticket?.date) return 'Date unknown';
  const match = fullDate(ticket);
  if (!match) return `${ticket.date}, year unknown`;
  const [, year, month, day] = match;
  return `${Number(day)} ${MONTHS[Number(month) - 1]} ${year}`;
};

export const hallLabel = (ticket) => ticket?.hall || 'Cinema unknown';

export const sortTickets = (tickets, sortBy) => {
  const copy = [...tickets];
  if (sortBy === 'title') {
    return copy.sort((a, b) => (a.title || '').localeCompare(b.title || ''));
  }
  if (sortBy === 'hall') {
    return copy.sort((a, b) => hallLabel(a).localeCompare(hallLabel(b)));
  }
  const sortable = (ticket) => fullDate(ticket)?.[0] || '';
  return copy.sort((a, b) => sortable(b).localeCompare(sortable(a)));
};

export const uniqueValues = (tickets, getter) => {
  const values = new Set();
  tickets.forEach((ticket) => {
    const value = getter(ticket);
    if (value) values.add(value);
  });
  return Array.from(values).sort();
};
