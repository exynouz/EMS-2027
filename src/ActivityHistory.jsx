import React, { useEffect, useState } from "react";
import { api } from "./api.js";

export function ActivityHistory() {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [refresh, setRefresh] = useState(0);
  const [result, setResult] = useState({ rows: [], total: 0, pageSize: 25 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    const timer = setTimeout(() => {
      api(`/activity?page=${page}&search=${encodeURIComponent(search)}`)
        .then((value) => { if (active) setResult(value); })
        .catch((err) => { if (active) setError(err.message); })
        .finally(() => { if (active) setLoading(false); });
    }, 250);
    return () => { active = false; clearTimeout(timer); };
  }, [page, search, refresh]);
  const pages = Math.max(1, Math.ceil(result.total / result.pageSize));
  return <section className="panel activity-history" aria-busy={loading}>
    <div className="activity-toolbar">
      <label>Cari aktivitas
        <input type="search" value={search} placeholder="Nomor RFE, pengguna, tindakan, atau alasan" onChange={(event) => { setSearch(event.target.value); setPage(1); }} />
      </label>
      <button type="button" className="secondary" disabled={loading} onClick={() => setRefresh(refresh + 1)}>Muat ulang</button>
    </div>
    {error && <p className="error" role="alert">{error}</p>}
    <div className="scroll">
      <table><thead><tr><th>Waktu (WIB)</th><th>Pengguna</th><th>RFE</th><th>Aktivitas</th><th>Status</th><th>Keterangan</th></tr></thead>
        <tbody>{!loading && result.rows.length === 0 ? <tr><td colSpan={6}>Tidak ada aktivitas yang ditemukan.</td></tr> : result.rows.map((row) => <tr key={row.id}>
          <td>{new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: "medium", timeZone: "Asia/Jakarta" }).format(new Date(Number(row.timestamp)))}</td>
          <td><b>{row.actor_name}</b><p>{row.actor_code}</p></td>
          <td className="mono">{row.rfe_number}</td>
          <td>{row.action}</td>
          <td>{row.old_status === row.new_status ? row.new_status || "—" : `${row.old_status || "—"} → ${row.new_status || "—"}`}</td>
          <td className="activity-reason">{row.reason || "—"}</td>
        </tr>)}</tbody>
      </table>
    </div>
    <div className="activity-pagination">
      <span aria-live="polite">{loading ? "Memuat…" : `${result.total} aktivitas · Halaman ${page} dari ${pages}`}</span>
      <button className="secondary" disabled={loading || page <= 1} onClick={() => setPage(page - 1)}>Sebelumnya</button>
      <button className="secondary" disabled={loading || page >= pages} onClick={() => setPage(page + 1)}>Berikutnya</button>
    </div>
  </section>;
}
