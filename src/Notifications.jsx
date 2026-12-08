import React, { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { api } from "./api.js";
import { Icon } from "./Icons.jsx";

function presentation(row) {
  const revision = row.kind === "REVISION" || Boolean(row.quotation_number);
  if (revision) return { kind: "REVISION", icon: "edit", title: row.status === "APPROVED" ? "Revisi disetujui" : row.status === "REJECTED" ? "Revisi ditolak" : "Pengajuan revisi quotation", text: row.revision_number || row.quotation_number };
  const kind = row.kind || (/belum selesai|tenggat/i.test(row.reason || row.message || "") ? "PCE_OVERDUE" : "RFE_NEW");
  const config = { RFE_NEW: ["file", "RFE baru masuk"], PCE_COMPLETE: ["check", "PCE selesai, siap quotation"], PCE_DUE: ["clock", "Estimasi mendekati tenggat"], PCE_OVERDUE: ["clock", "Estimasi melewati tenggat"] };
  const [icon, title] = config[kind] || ["bell", "Aktivitas pekerjaan"];
  return { kind, icon, title: row.title || title, text: row.rfe_number };
}

function relativeTime(value) {
  const seconds = Math.max(0, (Date.now() - new Date(value).getTime()) / 1000);
  if (!Number.isFinite(seconds)) return "";
  if (seconds < 60) return "Baru saja";
  if (seconds < 3600) return `${Math.floor(seconds / 60)} menit lalu`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)} jam lalu`;
  return new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", timeZone: "Asia/Jakarta" }).format(new Date(value));
}

export function Notifications({ user, onChanged, onOpen, refreshKey }) {
  const [open, setOpen] = useState(false);
  const [data, setData] = useState({ rows: [], unread: 0 });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [filter, setFilter] = useState("all");
  const unread = row => presentation(row).kind === "REVISION" ? (user.role === "ADMIN" && row.status === "PENDING") || (row.requester_id === user.id && row.status !== "PENDING" && !row.seen) : !row.seen;
  const trigger = useRef(null);
  const popup = useRef(null);
  const popupId = useId();
  const [position, setPosition] = useState({});
  useLayoutEffect(() => {
    if (!open) return;
    function place() {
      const rect = trigger.current.getBoundingClientRect();
      const width = Math.min(400, window.innerWidth - 24);
      const top = rect.bottom + 8;
      setPosition({ width, left: Math.max(12, Math.min(rect.right - width, window.innerWidth - width - 12)), top, maxHeight: Math.min(540, Math.max(100, window.innerHeight - top - 12)) });
    }
    place();
    function outside(event) {
      if (!popup.current?.contains(event.target) && !trigger.current?.contains(event.target)) setOpen(false);
    }
    function escape(event) {
      if (event.key === "Escape") { setOpen(false); trigger.current?.focus(); }
    }
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [open]);
  async function load() { setData(await api("/notifications")); setLoaded(true); }
  useEffect(() => {
    let active = true;
    async function refresh() {
      try { const result = await api("/notifications"); if (active) { setData(result); setLoaded(true); setError(""); } }
      catch (err) { if (active) setError(err.message); }
    }
    refresh();
    const timer = setInterval(refresh, 30000);
    return () => { active = false; clearInterval(timer); };
  }, [user.id, open, refreshKey]);
  async function openDetail(row) {
    if (busy) return;
    if(!row.seen && (row.kind !== "REVISION" || row.requester_id === user.id && row.status !== "PENDING")) {
      try { await api(`/notifications/${row.id}/read`, { method: "POST" }); await load(); }
      catch(err) { setError(err.message); return; }
    }
    setOpen(false);
    onOpen(row);
  }
  async function act(row, decision) {
    if (busy) return;
    setBusy(true); setError("");
    try {
      await api(decision ? `/revision-requests/${row.id}/decision` : `/notifications/${row.id}/read`, { method: "POST", body: JSON.stringify(decision ? { decision } : {}) });
      await load();
      if (decision) await onChanged();
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }
  return <>
    <button ref={trigger} className="secondary notification-button" type="button" aria-label={`Notifikasi, ${data.unread} belum dibaca`} aria-expanded={open} aria-controls={open ? popupId : undefined} onClick={() => setOpen(!open)}>
      <Icon name="bell" size={20} />{data.unread > 0 && <span className="notification-count">{data.unread > 99 ? "99+" : data.unread}</span>}
    </button>
    {open && <section ref={popup} id={popupId} className="notification-popup" style={position} aria-label="Notifikasi" aria-busy={busy}>
      <header className="notification-popup-heading">
        <div><h2>Notifikasi {data.unread > 0 && <span className="notice-total">{data.unread} baru</span>}</h2></div>
        <button className="icon-button" type="button" aria-label="Tutup notifikasi" onClick={() => { setOpen(false); trigger.current?.focus(); }}><Icon name="x" size={16} /></button>
      </header>
      <div className="notice-filters" aria-label="Filter notifikasi">
        <button type="button" aria-pressed={filter === "all"} onClick={() => setFilter("all")}>Semua</button>
        <button type="button" aria-pressed={filter === "unread"} onClick={() => setFilter("unread")}>Belum dibaca</button>
      </div>
      <div className="notification-popup-body">
      {error && <p className="error" role="alert">{error}</p>}
      {!loaded && !error && <p>Memuat notifikasi…</p>}
      {loaded && !data.rows.some(row => filter === "all" || unread(row)) && <div className="notice-empty"><Icon name="bell" size={24} /><p>{filter === "unread" ? "Semua notifikasi sudah dibaca." : "Belum ada notifikasi."}</p></div>}
      <div className="notice-feed">{data.rows.filter(row => filter === "all" || unread(row)).map(row => {
        const view = presentation(row);
        const pending = view.kind === "REVISION" && row.status === "PENDING" && user.role === "ADMIN";
        return <article className="notice-row" data-unread={unread(row) || undefined} key={row.id}>
          <span className="notice-icon" data-kind={view.kind}><Icon name={view.icon} size={17} /></span>
          <div className="notice-content">
            <button type="button" className="notice-open" disabled={busy} onClick={() => openDetail({ ...row, kind: view.kind })}>
              <strong>{view.title}</strong>
              <span className="notice-reference">{view.text}{row.requester_name && ` · ${row.requester_name}`}</span>
              {view.kind === "REVISION" && row.reason && <span className="notice-excerpt">{row.reason}</span>}
              <time dateTime={row.created_at} title={row.created_at}>{relativeTime(row.created_at)}</time>
            </button>
            {pending && <div className="notice-actions"><button className="primary" disabled={busy} onClick={() => act(row, "APPROVED")}>Setujui</button><button className="secondary" disabled={busy} onClick={() => act(row, "REJECTED")}>Tolak</button></div>}
          </div>
          {unread(row) && <span className="notice-unread" aria-label="Belum dibaca" />}
        </article>;
      })}</div>
      </div>
    </section>}
  </>;
}
