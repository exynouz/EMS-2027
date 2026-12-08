import React, { useState } from "react";
import { api } from "./api.js";
import { money, net } from "./rfe.js";

export function QuotationVersions({ number }) {
  const [rows, setRows] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [expanded, setExpanded] = useState(null);
  async function load() {
    setLoading(true); setError("");
    try { setRows(await api(`/rfes/${encodeURIComponent(number)}/quotation-versions`)); }
    catch (err) { setError(err.message); }
    finally { setLoading(false); }
  }
  return <div className="quotation-versions">
    <button className="secondary" type="button" disabled={loading} onClick={load}>{loading ? "Memuat…" : "Lihat versi quotation sebelumnya"}</button>
    {error && <p className="error" role="alert">{error}</p>}
    {rows?.length === 0 && <p className="muted">Belum ada versi sebelumnya.</p>}
    {rows?.map(row => <div className="notification-item" key={row.quotation_id}>
      <button type="button" className="secondary" aria-expanded={expanded === row.quotation_id} onClick={() => setExpanded(expanded === row.quotation_id ? null : row.quotation_id)}>{row.quotation_number} · DONE</button>
      {expanded === row.quotation_id && <>
        <p>{row.snapshot.client} · {row.snapshot.address}</p>
        <p>Quotation: {row.snapshot.quote?.date} · PO: {row.snapshot.quote?.po || "—"}</p>
        <p className="notification-reason">{row.snapshot.quoteNotes || "—"}</p>
        <div className="scroll"><table><thead><tr><th>Produk</th><th>Spesifikasi</th><th>Qty</th><th>Harga</th><th>Diskon</th><th>Net price</th></tr></thead><tbody>
          {row.snapshot.items.map(item => <tr key={item.id}><td>{item.product}<p>{item.description}</p></td><td>{item.dimensions} / {item.material}</td><td>{item.qty} {item.uom}</td><td>{money(item.price)}</td><td>{item.discount}%</td><td>{money(net(item))}</td></tr>)}
        </tbody></table></div>
      </>}
    </div>)}
  </div>;
}
