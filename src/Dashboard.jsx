import React, { useState } from "react";
import { Icon } from "./Icons.jsx";
import { stage, ageDays } from "./rfe.js";
import { stages as workStages, rowTone } from "./OutstandingBoard.jsx";
import { useQuotationStats, QuotationTrend, TopCustomers } from "./QuotationAnalytics.jsx";
import { PipelineAnalytics } from "./PipelineAnalytics.jsx";

const TODO_LIMIT = 5;

function greeting() {
  const hour = new Date().getHours();
  return hour < 11 ? "Selamat pagi" : hour < 15 ? "Selamat siang" : hour < 19 ? "Selamat sore" : "Selamat malam";
}

/* Alur kerja; tiap produk masuk tepat satu tahap sehingga jumlahnya sama dengan total. */
const flowSteps = [
  { label: "Menunggu PCE", tone: "wait", match: ["Pending"], target: "Outstanding" },
  { label: "PCE diproses", tone: "process", match: ["Proses"], target: "Outstanding" },
  { label: "Siap quotation", tone: "ready", match: ["Ready to Quotation"], target: "Outstanding" },
  { label: "Sudah quotation", tone: "quoted", match: ["OUTSTANDING"], target: "Quotation & PO", optional: true },
  { label: "Selesai", tone: "done", match: ["DONE"], target: "Quotation & PO" },
];
const sideStatuses = ["SWG-TOBE-DONE", "NO QUOTE", "CLOSE"];

export function Dashboard({ data, navigate, username, perms, onCreate, onDetail }) {
  const [year, setYear] = useState("");
  const stats = useQuotationStats(data, year);

  const counts = new Map();
  let total = 0;
  for (const row of data) for (const item of row.items) {
    const value = stage(row, item);
    counts.set(value, (counts.get(value) ?? 0) + 1);
    total += 1;
  }
  const countOf = (names) => names.reduce((sum, name) => sum + (counts.get(name) ?? 0), 0);
  const steps = flowSteps.map((step) => ({ ...step, count: countOf(step.match) })).filter((step) => !step.optional || step.count > 0);
  const done = counts.get("DONE") ?? 0;
  const side = sideStatuses.filter((name) => counts.get(name));

  const todo = data.filter((row) => row.status === "OUTSTANDING" && row.items.length)
    .map((row) => ({ row, days: ageDays(row.date) }))
    .sort((a, b) => b.days - a.days);
  const todoItems = todo.reduce((sum, { row }) => sum + row.items.length, 0);
  const late = todo.filter(({ days }) => days >= 2).length;

  const percent = total ? Math.round(done / total * 100) : 0;
  const circumference = 2 * Math.PI * 52;
  return (
    <div className="db">
      <section className="hero">
      <div className="hero-copy">
        <span className="hero-chip"><Icon name="sparkle" size={14} /> {new Intl.DateTimeFormat("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(new Date())}</span>
        <h2>{greeting()}, <span className="gradient-text">{username}</span></h2>
        <p>{todoItems ? <>Ada <b>{todoItems} RFE</b> yang masih menunggu tindak lanjut hari ini.</> : "Semua RFE sudah selesai. Kerja bagus!"}</p>
        <div className="hero-actions">
          {perms.rfeCreate && <button className="primary on-dark" onClick={onCreate}><Icon name="plus" size={17} strokeWidth={2.2} /> Buat RFE baru</button>}
          {!perms.rfeCreate && perms.pceCreate && <button className="primary on-dark" onClick={() => navigate("PCE Record")}><Icon name="calculator" size={17} /> Kelola PCE</button>}
          {perms.outstandingView && <button className="ghost on-dark" onClick={() => navigate("Outstanding")}>Lihat outstanding <Icon name="arrow" size={15} /></button>}
        </div>
      </div>
      <div className="hero-ring" role="img" aria-label={`${percent}% RFE selesai`}>
        <svg viewBox="0 0 128 128" width="148" height="148">
          <defs><linearGradient id="ringGradient" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#a5b4fc" /><stop offset="1" stopColor="#5eead4" /></linearGradient></defs>
          <circle cx="64" cy="64" r="52" fill="none" stroke="rgba(255,255,255,.14)" strokeWidth="10" />
          <circle cx="64" cy="64" r="52" fill="none" stroke="url(#ringGradient)" strokeWidth="10" strokeLinecap="round" strokeDasharray={circumference} strokeDashoffset={circumference * (1 - percent / 100)} transform="rotate(-90 64 64)" className="ring-progress" />
        </svg>
        <div className="ring-label"><strong>{percent}%</strong><small>{done} / {total} selesai</small></div>
      </div>
    </section>

      <div className="tiles">
        {[
          ["Total RFE", total, "RFE Management", "file", "Semua item RFE"],
          ["Outstanding", todoItems, "Outstanding", "clock", "RFE perlu tindak lanjut"],
          ["Siap Quotation", counts.get("Ready to Quotation") ?? 0, "Quotation & PO", "check", "RFE menunggu quotation"],
          ["RFE Selesai", done, "Quotation & PO", "quote", "Sudah quotation / DONE"],
        ].map(([label, value, target, icon, hint], index) => (
          <button className="tile" data-metric={index} key={label} onClick={() => navigate(target)} style={{ "--delay": `${index * 60}ms` }}>
            <div className="tile-top"><span className="metric-icon"><Icon name={icon} size={18} /></span><Icon name="arrow" size={16} /></div>
            <strong>{value}</strong><span className="tile-label">{label}</span><small>{hint}</small>
          </button>
        ))}
      </div>

      <div className="db-grid">
        <section className="panel db-panel">
          <div className="db-head">
            <div><h2>Dahulukan hari ini</h2><p>RFE outstanding yang paling lama menunggu</p></div>
            {perms.outstandingView && todo.length > TODO_LIMIT && <button className="db-link" onClick={() => navigate("Outstanding")}>Semua {todo.length} RFE <Icon name="chevron" size={14} /></button>}
          </div>
          {todo.length ? (
            <ul className="db-todo">
              {todo.slice(0, TODO_LIMIT).map(({ row, days }) => {
                const tone = rowTone(row);
                const percent = total ? Math.round(done / total * 100) : 0;
  const circumference = 2 * Math.PI * 52;
  return (
                  <li key={row.number}>
                    <button type="button" data-tone={tone} data-late={days >= 2 || undefined} onClick={() => onDetail(row.number)}>
                      <span className="db-days">{days > 0 ? <><b>{days}</b>hari</> : <>Hari<br />ini</>}</span>
                      <span className="db-todo-main"><b title={row.client}>{row.client}</b><small>{row.number} · {row.items.length} produk</small></span>
                      <span className="db-state">{workStages.find(({ key }) => key === tone)?.label}</span>
                      <Icon name="chevron" size={15} />
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : <p className="db-empty">Tidak ada RFE outstanding.</p>}
        </section>
        <QuotationTrend stats={stats} onYear={setYear} />
        <TopCustomers stats={stats} wide={!perms.monitoringView} />
        {perms.monitoringView && <PipelineAnalytics data={data} />}
      </div>
    </div>
  );
}
