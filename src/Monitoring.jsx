import React, { useEffect, useId, useState } from "react";
import { api } from "./api.js";
import { Icon } from "./Icons.jsx";
import { Modal } from "./FormControls.jsx";
import { money } from "./rfe.js";
import { monitoringStatuses, monitoringClosed, jakartaToday, followUpIntervals, addDays, monitoringValues, lostReasons, monitoringUrgency } from "../shared/monitoring.js";

const dateLabel = date => date ? new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Jakarta" }).format(new Date(date + "T00:00:00Z")) : "—";
const urgencyLabel = next => next ? ({ OVERDUE: "Lewat jadwal", TODAY: "Hari ini", UPCOMING: "Terjadwal" })[next.urgency] : "";

export function Monitoring({ perms }) {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [result, setResult] = useState({ rows: [], total: 0, summary: [], pageSize: 25 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refresh, setRefresh] = useState(0);
  const [selected, setSelected] = useState(null);
  const [opening, setOpening] = useState(false);
  useEffect(() => {
    let active = true;
    setLoading(true); setError("");
    const timer = setTimeout(() => {
      api(`/monitoring?page=${page}&status=${encodeURIComponent(status)}&search=${encodeURIComponent(search)}`)
        .then(data => { if (active) setResult(data); })
        .catch(err => { if (active) setError(err.message); })
        .finally(() => { if (active) setLoading(false); });
    }, 250);
    return () => { active = false; clearTimeout(timer); };
  }, [search, status, page, refresh]);
  async function open(id) {
    if (opening) return;
    setOpening(true); setError("");
    try { setSelected(await api(`/monitoring/${id}`)); }
    catch (err) { setError(err.message); }
    finally { setOpening(false); }
  }
  const totalPages = Math.max(1, Math.ceil(result.total / result.pageSize));
  const metrics=result.metrics;
  const count=value=>new Intl.NumberFormat("id-ID").format(value || 0);
  return <>
    <div className="monitor-kpis" aria-label="Ringkasan pipeline seluruh produk">
      {[
        ["Total item",count(metrics?.totalItems),`${count(metrics?.quotationCount)} quotation`,"quote"],
        ["Total nilai penawaran",money(metrics?.totalValue || 0),"Seluruh produk dalam Monitoring","file"],
        ["Active pipeline",money(metrics?.activeValue || 0),"Follow Up · Negotiation · Waiting for PO","trend"],
        ["Weighted pipeline",money(metrics?.weightedValue || 0),"Nilai penawaran × probability","calculator"],
        ["Won value",money(metrics?.wonValue || 0),`${count(metrics?.wonCount)} produk Won`,"check"],
        ["Lost / Cancelled value",money(metrics?.lostValue || 0),`${count(metrics?.lostCount)} produk Lost / Cancelled`,"x"],
        ["Win rate",new Intl.NumberFormat("id-ID",{style:"percent",maximumFractionDigits:1}).format(metrics?.winRate || 0),"Won ÷ (Won + Lost / Cancelled)","trend"],
      ].map(([label,value,hint,icon])=><div className="monitor-kpi" key={label}><span><Icon name={icon} size={14}/>{label}</span><strong>{loading&&!metrics?"—":value}</strong><small>{hint}</small></div>)}
    </div>
    <section className="panel monitor-panel" aria-busy={loading}>
      <div className="monitor-toolbar">
        <label className="monitor-search"><span className="visually-hidden">Cari penawaran</span><Icon name="search" size={16} /><input type="search" value={search} placeholder="Cari quotation, RFE, client, atau marketing…" onChange={event => { setSearch(event.target.value); setPage(1); }} /></label>
    <div className="monitor-statuses" aria-label="Filter status Monitoring">
      <button className="monitor-status" aria-pressed={!status} onClick={() => { setStatus(""); setPage(1); }}><span className="monitor-card-label"><Icon name="quote" size={15} />Semua produk</span><b>{result.summary.reduce((sum, row) => sum + row.count, 0)}</b></button>
      {monitoringStatuses.map(value => <button className="monitor-status" key={value} data-status={value} aria-pressed={status === value} onClick={() => { setStatus(status === value ? "" : value); setPage(1); }}><span className="monitor-card-label"><Icon name={value === "Won" ? "check" : value === "Lost / Cancelled" ? "x" : value === "Negotiation" ? "trend" : value === "Waiting for PO" ? "file" : "clock"} size={15} />{value}</span><b>{result.summary.find(row => row.status === value)?.count || 0}</b></button>)}
    </div>
        <button type="button" className="secondary" disabled={loading} onClick={() => setRefresh(refresh + 1)} aria-label="Muat ulang Monitoring"><Icon name="clock" size={15} /></button>
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      <div className="scroll"><table className="monitor-table">
        <colgroup><col style={{width:'16%'}}/><col style={{width:'20%'}}/><col style={{width:'17%'}}/><col style={{width:'15%'}}/><col style={{width:'15%'}}/><col style={{width:'12%'}}/><col style={{width:'5%'}}/></colgroup>
        <thead><tr><th>Item / Quotation</th><th>Produk</th><th>Client / Marketing</th><th>Nilai penawaran</th><th>Status / Probability</th><th>Follow-up / Urgency</th><th><span className="visually-hidden">Aksi</span></th></tr></thead>
        <tbody>{loading ? <tr><td colSpan={7}>Memuat Monitoring…</td></tr> : result.rows.length === 0 ? <tr><td colSpan={7} className="monitor-empty"><Icon name="quote" size={25} /><b>Belum ada penawaran{search || status ? " yang sesuai" : " untuk dipantau"}.</b><p>Quotation otomatis masuk setelah berstatus DONE.</p></td></tr> : result.rows.map(row => <tr key={row.id} data-urgency={monitoringUrgency(row.status,row.next)} onClick={event => { if (!event.target.closest("button, a, input, select, textarea") && !window.getSelection()?.toString()) open(row.id); }}>
          <td><button className="monitor-quote-link" disabled={opening} onClick={() => open(row.id)}>{row.quotation_number}</button><p className="mono">{row.item_number}</p></td>
          <td><b className="monitor-product-name">{row.product}</b><p className="monitor-description" title={row.description}>{row.description}</p></td><td><b className="monitor-client-name" title={row.client}>{row.client}</b><p>{row.marketing}</p></td>
          <td className="num"><b>{money(row.total)}</b><p className="monitor-weighted" title="Nilai penawaran × probability">Weighted {money(row.weightedValue)}</p></td>
          <td><div className="monitor-status-line"><span className="monitor-pill" data-status={row.status}>{row.status}</span><b>{Math.round(row.probability * 100)}%</b></div><div className="monitor-mini-progress" aria-hidden="true"><i style={{width: `${row.probability * 100}%`}} /></div><p className="monitor-loss-preview" title={[row.lost_reason,row.competitor].filter(Boolean).join(' · ')}>{row.lost_reason || row.competitor || `${row.followups.length}/3 follow-up selesai`}</p></td>
          <td>{row.next ? <b className="monitor-next-date">FU {row.next.sequence} · {dateLabel(row.next.due)}</b> : <p>{monitoringClosed(row.status) ? "Selesai" : "3 FU tercatat"}</p>}<span className="monitor-urgency-label" data-urgency={monitoringUrgency(row.status,row.next)}>{monitoringUrgency(row.status,row.next)}</span></td>
          <td><button className="secondary monitor-row-open" title="Buka detail produk" aria-label={`Buka detail ${row.item_number}`} disabled={opening} onClick={() => open(row.id)}><Icon name="chevron" size={16} /></button></td>
        </tr>)}</tbody>
      </table></div>
      <div className="list-footer"><span>{result.total} produk · Halaman {page} dari {totalPages}</span><div className="toolbar"><button className="secondary" disabled={loading || page <= 1} onClick={() => setPage(page - 1)}>Sebelumnya</button><button className="secondary" disabled={loading || page >= totalPages} onClick={() => setPage(page + 1)}>Berikutnya</button></div></div>
    </section>
    {selected && <MonitoringDetail key={selected.id} record={selected} canEdit={perms.monitoringEdit} close={() => setSelected(null)} onSaved={() => { setSelected(null); setRefresh(refresh + 1); }} />}
  </>;
}

function MonitoringDetail({ record, canEdit, close, onSaved }) {
  const reasonListId = useId();
  const [lostReason, setLostReason] = useState(record.lost_reason || "");
  const [competitor, setCompetitor] = useState(record.competitor || "");
  const [status, setStatus] = useState(record.status);
  const [activeFu, setActiveFu] = useState(record.next?.sequence || record.followups.at(-1)?.sequence || 1);
  const [date, setDate] = useState(jakartaToday());
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const adding = Boolean(notes.trim());
  const selectedFu = record.followups.find(fu => fu.sequence === activeFu);
  const editableFu = canEdit && record.next?.sequence === activeFu && !monitoringClosed(record.status);
  const values = monitoringValues(status, record.total);
  let scheduleBase = record.entered_date;
  const scheduleDates = followUpIntervals.map((interval, index) => {
    const completed = record.followups.find(fu => fu.sequence === index + 1);
    scheduleBase = completed?.date || addDays(scheduleBase, interval);
    return scheduleBase;
  });
  async function save(event) {
    event.preventDefault();
    if (saving) return;
    setSaving(true); setError("");
    try {
      await api(`/monitoring/${record.id}`, { method: "PATCH", body: JSON.stringify({ status, lostReason, competitor, version: record.version, ...(adding ? { followup: { date, notes } } : {}) }) });
      onSaved();
    } catch (err) { setError(err.message); }
    finally { setSaving(false); }
  }
  return <Modal size="monitoring" title={record.item_number} description={`${record.quotation_number} · ${record.client}`} close={close} error={error} saving={saving} footer={canEdit && <div className="monitor-footer"><span>{adding ? `Catatan FU ${record.next.sequence} siap disimpan` : "Perubahan hanya untuk Monitoring"}</span><div><button type="button" className="secondary" disabled={saving} onClick={close}>Batal</button><button type="submit" form="monitoring-form" className="primary" disabled={saving || (!adding && status === record.status && lostReason === (record.lost_reason || "") && competitor === (record.competitor || ""))}>{saving ? "Menyimpan…" : adding ? `Simpan FU ${record.next.sequence}` : "Simpan status"}</button></div></div>}>
    <div className="monitor-detail-summary"><span><small>Item RFE</small><b>{record.item_number}</b></span><span><small>Marketing</small><b>{record.marketing}</b></span><span><small>Nilai produk</small><b>{money(record.total)}</b></span><span><small>Masuk Monitoring</small><b>{dateLabel(record.entered_date)}</b></span></div>
    <form id="monitoring-form" className="monitor-detail-form" onSubmit={save}>
      <div className="monitor-progress-header"><div><h3>{record.product}</h3><p>{record.followups.length} dari 3 follow-up tercatat</p></div><label>Status penjualan<select disabled={!canEdit || saving} value={status} onChange={event => setStatus(event.target.value)}>{monitoringStatuses.map(value => <option key={value}>{value}</option>)}</select></label></div>
      <div className="monitor-probability" aria-live="polite"><div><span>Probability</span><b>{Math.round(values.probability * 100)}%</b><div className="monitor-probability-track" aria-hidden="true"><i style={{ width: `${values.probability * 100}%` }} /></div></div><div><span>Weighted value</span><b>{money(values.weightedValue)}</b><small>Nilai penawaran × probability</small></div></div>
      <div className="monitor-outcome-fields">
        <label>Kompetitor (opsional)<input type="text" maxLength={200} value={competitor} disabled={!canEdit || saving} placeholder="Nama kompetitor" onChange={event => setCompetitor(event.target.value)} /></label>
        <label>Alasan Lost / Cancelled{status === "Lost / Cancelled" ? " *" : " (opsional)"}<input type="text" list={reasonListId} required={status === "Lost / Cancelled"} maxLength={2000} value={lostReason} disabled={!canEdit || saving} placeholder="Pilih alasan atau ketik keterangan" onChange={event => setLostReason(event.target.value)} /><datalist id={reasonListId}>{lostReasons.map(reason => <option key={reason} value={reason} />)}</datalist></label>
      </div>
      <div className="monitor-fu-tabs" aria-label="Pilih follow-up">{[1, 2, 3].map(sequence => {
        const fu = record.followups.find(row => row.sequence === sequence);
        return <button type="button" key={sequence} aria-pressed={activeFu === sequence} onClick={() => setActiveFu(sequence)} data-done={Boolean(fu)}>
          <span className="monitor-step-icon">{fu ? <Icon name="check" size={14} /> : sequence}</span>
          <span><b>Follow-up {sequence}</b><small>{dateLabel(scheduleDates[sequence - 1])}</small></span>
          <span className="monitor-step-state">{fu ? "Selesai" : record.next?.sequence === sequence ? "Berikutnya" : "Terjadwal"}</span>
        </button>;
      })}</div>
      <section className="monitor-fu-panel">
        <div className="monitor-fu-panel-heading"><h3>{selectedFu ? `Catatan follow-up ${activeFu}` : `Follow-up ${activeFu}`}</h3><span>{selectedFu ? `Dilakukan ${dateLabel(selectedFu.date)}` : `Target ${dateLabel(scheduleDates[activeFu - 1])}`}</span></div>
        {selectedFu ? <><p className="monitor-note">{selectedFu.notes}</p><small className="muted">Dicatat oleh {selectedFu.actor}{selectedFu.inherited && " · Disalin dari riwayat quotation sebelumnya"}</small></> : editableFu ? <div className="monitor-fu-editor">
          <label>Tanggal pelaksanaan<input type="date" required={adding} value={date} min={record.followups.at(-1)?.date || record.entered_date} max={jakartaToday()} disabled={saving} onChange={event => setDate(event.target.value)} /></label>
          <label>Catatan follow-up<textarea rows={3} maxLength={5000} value={notes} disabled={saving} placeholder="Apa hasil komunikasinya? Tulis respons pelanggan dan langkah berikutnya…" onChange={event => setNotes(event.target.value)} /></label>
        </div> : <p className="monitor-fu-waiting"><Icon name="clock" size={17} />{record.next && activeFu > record.next.sequence ? `Selesaikan follow-up ${record.next.sequence} terlebih dahulu.` : "Belum ada catatan follow-up."}</p>}
      </section>
      {monitoringClosed(record.status) && <p className="muted">Penawaran sudah selesai. Ubah status menjadi aktif terlebih dahulu jika perlu melanjutkan follow-up.</p>}
      {record.followups.length === 3 && <p className="muted">Ketiga follow-up sudah tercatat. Status penjualan tetap dapat diperbarui.</p>}
    </form>
    <div className="monitor-products"><b>{record.product}</b><p>{record.description}</p><p>{record.dimensions} / {record.material} · {record.qty} {record.uom} · {money(record.price)} / unit</p></div>
  </Modal>;
}
