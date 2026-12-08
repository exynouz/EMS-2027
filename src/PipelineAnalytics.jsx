import React, { useEffect, useState } from "react";
import { api } from "./api.js";
import { money } from "./rfe.js";
import { monitoringStatuses, monitoringValues, monitoringClosed } from "../shared/monitoring.js";

export function PipelineAnalytics({ data }) {
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [refresh, setRefresh] = useState(0);
  const [view, setView] = useState("status");
  useEffect(() => {
    let active = true;
    setError(""); setResult(null);
    api("/monitoring-analytics").then(value => { if (active) setResult(value.rows); }).catch(err => { if (active) setError(err.message); });
    return () => { active = false; };
  }, [data, refresh]);
  const rows = result || [];
  const statuses = monitoringStatuses.map(status => {
    const matching = rows.filter(r => r.status === status);
    const value = matching.reduce((sum, r) => sum + Number(r.value), 0);
    return { status, count: matching.reduce((sum, r) => sum + Number(r.count), 0), value, weighted: monitoringValues(status, value).weightedValue };
  });
  const sum = key => statuses.reduce((s, r) => s + r[key], 0);
  const won = statuses.find(r => r.status === "Won");
  const lost = statuses.find(r => r.status === "Lost / Cancelled");
  const activeValue = statuses.filter(r => !monitoringClosed(r.status)).reduce((s, r) => s + r.value, 0);
  const winRate = won.count + lost.count ? `${(won.count / (won.count + lost.count) * 100).toLocaleString("id-ID", { maximumFractionDigits: 1 })}%` : "—";
  const sales = new Map();
  rows.forEach(r => {
    const entry = sales.get(r.sales) || { name: r.sales, value: 0, weighted: 0, won: 0 };
    const value = Number(r.value);
    entry.value += value;
    if (!monitoringClosed(r.status)) entry.weighted += monitoringValues(r.status, value).weightedValue;
    if (r.status === "Won") entry.won += value;
    sales.set(r.sales, entry);
  });
  const ranked = [...sales.values()].sort((a, b) => b.weighted - a.weighted || b.value - a.value).slice(0, 8);
  const max = Math.max(1, ...statuses.map(r => r.value));
  return (
    <section className="panel db-panel" aria-busy={!result && !error}>
      <div className="db-head">
        <div><h2>Pipeline penjualan</h2><p>Semua periode, status dari Monitoring</p></div>
        <div className="db-head-tools">
          <div className="db-seg" role="group" aria-label="Tampilkan pipeline">
            {[["status", "Per status"], ["sales", "Per sales"]].map(([key, label]) => <button type="button" key={key} aria-pressed={view === key} onClick={() => setView(key)}>{label}</button>)}
          </div>
          <button type="button" className="db-link" onClick={() => setRefresh(r => r + 1)}>Muat ulang</button>
        </div>
      </div>
      {error ? <p className="error" role="alert">{error}</p> : !result ? <p className="db-empty" role="status">Memuat pipeline…</p> : <>
        <div className="db-figures">
          <div><strong>{money(activeValue)}</strong><span>pipeline aktif</span></div>
          <div><strong>{money(sum("weighted"))}</strong><span>weighted, termasuk Won</span></div>
          <div><strong>{winRate}</strong><span>win rate</span></div>
        </div>
        <div className="db-scroll">
          {view === "status" ? (
            <table className="db-table">
              <thead><tr><th scope="col">Status</th><th scope="col" className="num">Item</th><th scope="col" className="num">Nilai</th><th scope="col" className="num">Weighted</th></tr></thead>
              <tbody>{statuses.map(r => <tr key={r.status}><td>{r.status}<i><em style={{ width: `${r.value / max * 100}%` }} /></i></td><td className="num">{r.count}</td><td className="num">{money(r.value)}</td><td className="num">{money(r.weighted)}</td></tr>)}</tbody>
              <tfoot><tr><td>Total</td><td className="num">{sum("count")}</td><td className="num">{money(sum("value"))}</td><td className="num">{money(sum("weighted"))}</td></tr></tfoot>
            </table>
          ) : ranked.length ? (
            <table className="db-table">
              <thead><tr><th scope="col">Sales PIC</th><th scope="col" className="num">Weighted aktif</th><th scope="col" className="num">Total quotation</th><th scope="col" className="num">Won</th></tr></thead>
              <tbody>{ranked.map(r => <tr key={r.name}><td>{r.name}</td><td className="num">{money(r.weighted)}</td><td className="num">{money(r.value)}</td><td className="num">{money(r.won)}</td></tr>)}</tbody>
            </table>
          ) : <p className="db-empty">Belum ada quotation DONE.</p>}
        </div>
        <details className="db-note"><summary>Cara menghitung</summary>Bobot: Follow Up 40%, Negotiation 60%, Waiting for PO 90%, Won 100%, Lost / Cancelled 0%. Peringkat sales memakai weighted aktif saja. Win rate = item Won ÷ (Won + Lost / Cancelled). Nilai setelah diskon, sebelum pajak.</details>
      </>}
    </section>
  );
}
