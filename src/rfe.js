const today = () => (/* @__PURE__ */ new Date()).toLocaleDateString("sv-SE");
const money = (n) => new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR" }).format(n);
const net = (i) => i.qty * i.price * (1 - i.discount / 100), total = (r) => r.items.reduce((s, i) => s + net(i), 0);
const estimationStatuses = ["OUTSTANDING", "SWG-TOBE-DONE", "NO QUOTE", "DONE", "CLOSE"];
const openStatuses = ["OUTSTANDING", "SWG-TOBE-DONE"];
const lockedStatuses = ["NO QUOTE", "DONE", "CLOSE"];
const isLocked = (r) => lockedStatuses.includes(r.status);
const itemPce = (r, item) => item?.estimationDetails?.pce || (r.estimate?.pce && (r.items.length === 1 || item?.price > 0) ? r.estimate.pce : "");
const itemDt = (r, item) => item?.estimationDetails?.dt || r.estimate?.dt || "";
const itemDone = (r, item) => typeof item?.estimationDetails?.done === "boolean" ? item.estimationDetails.done : Boolean(r.estimate?.done);
const stage = (r, item) => {
  if (["NO QUOTE", "CLOSE"].includes(r.status)) return r.status;
  if (item) {
    if (!itemPce(r, item)) return "Pending";
    if (!itemDone(r, item)) return "Proses";
    if (r.status === "DONE") return "DONE";
    if (r.quote?.number && openStatuses.includes(r.status)) return r.status;
    if (r.status === "SWG-TOBE-DONE") return "SWG-TOBE-DONE";
    return "Ready to Quotation";
  }
  if (r.status === "DONE") return "DONE";
  if (r.quote?.number && openStatuses.includes(r.status)) return r.status;
  if (r.status === "SWG-TOBE-DONE") return "SWG-TOBE-DONE";
  return r.estimate?.done ? "Ready to Quotation" : r.estimate ? "Proses" : "Pending";
};
const ageDays = (date) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date || "")) return 0;
  const diff = Math.floor((Date.parse(`${today()}T00:00:00Z`) - Date.parse(`${date}T00:00:00Z`)) / 86400000);
  return Math.max(0, diff);
};
export { today, money, net, total, stage, estimationStatuses, openStatuses, lockedStatuses, isLocked, itemPce, itemDt, itemDone, ageDays };
