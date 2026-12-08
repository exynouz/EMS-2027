import React from "react";
import { money, total } from "./rfe.js";

const monthLabel = (month, style = "short") => new Intl.DateTimeFormat("id-ID", { month: style }).format(new Date(2000, month, 1));
const compact = (value) => new Intl.NumberFormat("id-ID", { notation: "compact", maximumFractionDigits: 1 }).format(value);

/* Batas atas sumbu: angka bulat terdekat di atas nilai terbesar. */
function niceMax(value) {
  if (value <= 0) return 1;
  const unit = 10 ** Math.floor(Math.log10(value));
  return [1, 2, 4, 5, 8, 10].map((step) => step * unit).find((step) => step >= value) ?? value;
}

/* Jumlah dihitung per quotation DONE, bukan per produk. */
export function useQuotationStats(data, selectedYear) {
  const records = data.filter((r) => r.status === "DONE" && r.quote?.number);
  const years = [...new Set(records.map((r) => r.quote.date?.slice(0, 4)).filter(Boolean))].sort().reverse();
  const year = years.includes(selectedYear) ? selectedYear : years[0] || "";
  const quotes = new Map(), clients = new Map();
  const monthly = Array.from({ length: 12 }, () => ({ value: 0, quotes: new Set() }));
  records.filter((r) => year && r.quote.date?.slice(0, 4) === year).forEach((r) => {
    const key = r.quote.id ?? r.quote.number, value = total(r);
    const entry = quotes.get(key) || { value: 0, po: false };
    entry.value += value;
    entry.po ||= Boolean(r.quote.po?.trim());
    quotes.set(key, entry);
    const month = monthly[Number(r.quote.date.slice(5, 7)) - 1];
    if (month) { month.value += value; month.quotes.add(key); }
    clients.set(r.client, (clients.get(r.client) || 0) + value);
  });
  const values = [...quotes.values()];
  return {
    years, year, monthly,
    count: quotes.size,
    sum: values.reduce((s, q) => s + q.value, 0),
    withPo: values.filter((q) => q.po).length,
    topClients: [...clients].sort((a, b) => b[1] - a[1]).slice(0, 5),
  };
}

export function QuotationTrend({ stats, onYear }) {
  const { years, year, monthly, count, sum } = stats;
  const peak = Math.max(0, ...monthly.map((m) => m.value));
  const max = niceMax(peak);
  return (
    <section className="panel db-panel db-trend" aria-label="Nilai quotation DONE">
      <div className="db-head">
        <div><h2>Nilai quotation</h2><p>Quotation DONE, setelah diskon dan sebelum pajak</p></div>
        {years.length > 0 && <select aria-label="Tahun" value={year} onChange={(event) => onYear(event.target.value)}>{years.map((y) => <option key={y}>{y}</option>)}</select>}
      </div>
      {!count ? <p className="db-empty">Belum ada quotation DONE untuk dianalisis.</p> : <>
        <div className="db-figures">
          <div className="db-figure-main"><strong>{money(sum)}</strong><span>total {year}</span></div>
          <div><strong>{count}</strong><span>quotation</span></div>
          <div><strong>{money(Math.round(sum / count))}</strong><span>rata-rata per quotation</span></div>
        </div>
        <div className="db-chart">
          <div className="db-axis" aria-hidden="true">{[1, .5, 0].map((part) => <span key={part} style={{ bottom: `${part * 100}%` }}>{compact(max * part)}</span>)}</div>
          <div className="db-bars">
            {monthly.map((m, index) => (
              <div key={index} className="db-bar" tabIndex={0} role="img" aria-label={`${monthLabel(index, "long")}: ${money(m.value)}, ${m.quotes.size} quotation`}>
                <i style={{ height: `${m.value / max * 100}%` }}>{m.value > 0 && m.value === peak && <b>{compact(m.value)}</b>}</i>
                <span className="db-tip"><b>{money(m.value)}</b>{monthLabel(index, "long")} {year}, {m.quotes.size} quotation</span>
                <small>{monthLabel(index)}</small>
              </div>
            ))}
          </div>
        </div>
      </>}
    </section>
  );
}

export function TopCustomers({ stats, wide }) {
  const { topClients, withPo, count, year } = stats;
  const max = Math.max(1, ...topClients.map(([, value]) => value));
  const percent = count ? Math.round(withPo / count * 100) : 0;
  return (
    <section className={`panel db-panel${wide ? " db-wide" : ""}`}>
      <div className="db-head"><div><h2>Top 5 customer</h2><p>Nilai quotation DONE{year && ` tahun ${year}`}</p></div></div>
      {!count ? <p className="db-empty">Belum ada quotation DONE.</p> : <>
        <ul className="db-ranks">
          {topClients.map(([name, value]) => (
            <li key={name}><div><span title={name}>{name}</span><b>{money(value)}</b></div><i><em style={{ width: `${value / max * 100}%` }} /></i></li>
          ))}
        </ul>
        <div className="db-po">
          <div><h3>Kelengkapan PO</h3><p>{withPo} dari {count} quotation sudah ada nomor PO</p></div>
          <strong>{percent}%</strong>
          <i role="img" aria-label={`${percent}% quotation memiliki PO`}><em style={{ width: `${percent}%` }} /></i>
        </div>
      </>}
    </section>
  );
}
