export const monitoringStatuses = ["Follow Up", "Negotiation", "Waiting for PO", "Won", "Lost / Cancelled"];
export const lostReasons = ["Harga terlalu tinggi", "Kalah dari kompetitor", "Project ditunda", "Project dibatalkan", "Spesifikasi tidak sesuai", "Customer tidak memberikan respons", "Barang tidak tersedia", "Alasan lainnya"];
export function monitoringUrgency(status, next) {
  if (monitoringClosed(status)) return "CLOSED";
  if (!next) return "NO SCHEDULE";
  if (next.urgency === "OVERDUE") return "OVERDUE";
  return next.due <= addDays(jakartaToday(), 3) ? "DUE SOON" : "ON TRACK";
}
export const monitoringProbabilities = { "Follow Up": 0.4, "Negotiation": 0.6, "Waiting for PO": 0.9, "Won": 1, "Lost / Cancelled": 0 };
export function monitoringValues(status, total) {
  const probability = monitoringProbabilities[status] ?? 0;
  return { probability, weightedValue: Math.round(Number(total) * probability * 100) / 100 };
}
export const followUpIntervals = [3, 3, 7];
export const monitoringClosed = status => ["Won", "Lost / Cancelled"].includes(status);
export const jakartaToday = () => new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Jakarta" }).format(new Date());
export function addDays(date, days) {
  return new Date(Date.parse(date + "T00:00:00Z") + days * 86400000).toISOString().slice(0, 10);
}
export function nextFollowUp(enteredDate, followups, status, today = jakartaToday()) {
  if (monitoringClosed(status)) return null;
  const sequence = followups.length + 1;
  if (sequence > 3) return null;
  const due = addDays(followups.at(-1)?.date || enteredDate, followUpIntervals[sequence - 1]);
  return { sequence, due, urgency: due < today ? "OVERDUE" : due === today ? "TODAY" : "UPCOMING" };
}
