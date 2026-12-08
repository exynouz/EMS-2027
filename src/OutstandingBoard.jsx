import React, { useState } from "react";
import { Icon } from "./Icons.jsx";
import { itemPce, itemDt, itemDone, ageDays } from "./rfe.js";
import { formatDate } from "./RfeList.jsx";
import { productRequestNumber } from "../shared/rfeNumber.js";
import { defaultRolePermissions } from "../shared/permissions.js";

const PAGE_SIZE = 12;
export const stages = [
  { key: "wait", label: "Menunggu PCE" },
  { key: "process", label: "PCE diproses" },
  { key: "ready", label: "Siap quotation" },
  { key: "quoted", label: "Sudah quotation" },
];
const pceFinished = (row, item) => Boolean(itemPce(row, item)) && itemDone(row, item);
const itemStage = (row, item) => !itemPce(row, item) ? "wait" : !itemDone(row, item) ? "process" : row.quote?.number ? "quoted" : "ready";
const countItems = (groups) => groups.reduce((sum, group) => sum + group.items.length, 0);

function nextAction(row, item, perms) {
  switch (itemStage(row, item)) {
    case "wait": return perms.pceCreate ? "Isi PCE" : "Menunggu PCE";
    case "process": return perms.pceEdit ? "Lanjut PCE" : "Lihat PCE";
    case "ready": return perms.quoteEdit ? "Buat QTN" : "Siap QTN";
    default: return perms.quoteEdit ? "Update Status" : "Lihat QTN";
  }
}

/* Warna RFE mengikuti produk yang paling tertinggal. */
export const rowTone = (row) => stages.find(({ key }) => row.items.some((item) => itemStage(row, item) === key))?.key;

/* Jalur RFE → PCE → QTN → PO. */
function Track({ row }) {
  const numbers = [...new Set(row.items.map((item) => itemPce(row, item)).filter(Boolean))];
  const finished = row.items.filter((item) => pceFinished(row, item)).length;
  const pceDone = row.items.length > 0 && finished === row.items.length;
  const quote = row.quote?.number, po = row.quote?.po;
  const current = !pceDone ? 1 : !quote ? 2 : !po ? 3 : 4;
  const pceNote = pceDone ? "" : !numbers.length ? "Belum diisi" : row.items.length > 1 ? `${finished} dari ${row.items.length} selesai` : "Diproses";
  const steps = [
    ["RFE", formatDate(row.date), ""],
    ["PCE", numbers.length > 1 ? `${numbers.length} nomor PCE` : numbers[0], pceNote, numbers.join(", ")],
    ["QTN", quote, current === 2 ? "Siap dibuat" : ""],
    ["PO", po, current === 3 ? "Menunggu PO" : ""],
  ];
  return (
    <ol className="ob-track" aria-label={`Progres ${row.number}`}>
      {steps.map(([name, value, note, title], index) => (
        <li key={name} data-state={index < current ? "done" : index === current ? "now" : undefined} aria-current={index === current ? "step" : undefined}>
          <span className="ob-dot" aria-hidden="true">{index < current && <Icon name="check" size={12} strokeWidth={3.2} />}</span>
          <strong>{name}</strong>
          {value && <span className="ob-value" title={title || value}>{value}</span>}
          {note && <em>{note}</em>}
        </li>
      ))}
    </ol>
  );
}

const pceKey = (row, item) => itemPce(row, item).toUpperCase();

/* Satu quotation mencakup seluruh RFE, jadi QTN hanya bisa dibuat setelah semua PCE selesai. */
const quoteReady = (row) => row.items.length > 0 && row.items.every((item) => pceFinished(row, item));

/* Aksi yang berlaku untuk seluruh RFE; null bila langkahnya berbeda antar produk atau PCE. */
function rfeAction(row, perms) {
  if (quoteReady(row)) return { label: nextAction(row, row.items[0], perms), itemId: null };
  const pending = row.items.find((item) => !pceFinished(row, item));
  const single = row.items.length === 1 || (pceKey(row, row.items[0]) && row.items.every((item) => pceKey(row, item) === pceKey(row, row.items[0])));
  return single && pending ? { label: nextAction(row, pending, perms), itemId: pending.id ?? null } : null;
}

/* Kumpulkan produk dengan nomor PCE sama; produk tanpa PCE berdiri sendiri. */
function groupByPce(row, items) {
  const byPce = new Map();
  items.forEach((entry) => {
    const key = pceKey(row, entry.item) || `#${entry.number}`;
    if (!byPce.has(key)) byPce.set(key, []);
    byPce.get(key).push(entry);
  });
  return [...byPce.values()];
}

function ActionButton({ label, target, onClick }) {
  return <button type="button" className="ob-next" aria-label={`${label} ${target}`} onClick={(event) => { event.stopPropagation(); onClick(); }}>{label} <Icon name="chevron" size={13} /></button>;
}

function RfeRows({ group, open, onToggle, onDetail, perms }) {
  const { row, items, days, late } = group;
  const files = row.references?.length || 0;
  const manyPce = new Set(row.items.map((item) => itemPce(row, item)).filter(Boolean)).size > 1;
  const action = rfeAction(row, perms);
  const ready = quoteReady(row);
  const panelId = `ob-${row.number}`;
  return (
    <tbody className="ob-rfe" data-tone={rowTone(row)} data-late={late || undefined} data-open={open || undefined}>
      <tr className="ob-row" onClick={onToggle}>
        <td className="ob-c-client">
          <h3><span className="mono">{row.number}</span>{files > 0 && <span className="ob-files" title={`${files} file lampiran`}><Icon name="paperclip" size={12} /> {files}</span>}</h3>
          <p>{row.client}</p>
          <p>{row.pic}</p>
        </td>
        <td className="ob-c-age"><span className="ob-age">{days > 0 ? `${days} hari` : "Hari ini"}</span></td>
        <td className="ob-c-track"><Track row={row} /></td>
        <td className="ob-c-toggle"><div className="ob-actions">
          {action && <ActionButton label={action.label} target={row.number} onClick={() => onDetail(row.number, action.itemId)} />}
          <button type="button" className="ob-toggle" aria-expanded={open} aria-controls={panelId} aria-label={`${open ? "Tutup" : "Buka"} ${items.length} produk ${row.number}`} onClick={(event) => { event.stopPropagation(); onToggle(); }}>
            {items.length} produk <Icon name="chevron" size={15} strokeWidth={2.2} />
          </button>
        </div></td>
      </tr>
      <tr className="ob-detail">
        <td colSpan={4}>
          <div className="ob-fold" id={panelId} inert={!open}>
            <div>
              <table className="ob-sub" aria-label={`Produk ${row.number}`}>
                <thead><tr><th scope="col" className="ob-s-no">RFE</th><th scope="col">Produk</th><th scope="col" className="ob-s-qty">Qty</th><th scope="col" className="ob-s-work">Estimator / DT</th>{!action && <th scope="col" className="ob-s-next">Aksi</th>}</tr></thead>
                <tbody>
                  {groupByPce(row, items).flatMap((samePce) => samePce.map(({ item, number }, index) => {
                    const dt = itemDt(row, item);
                    const estimator = item.estimationDetails?.estimator || row.estimate?.estimator;
                    const pce = itemPce(row, item);
                    const show = () => onDetail(row.number, ready ? null : item.id ?? null);
                    const pending = pce ? row.items.find((other) => pceKey(row, other) === pceKey(row, item) && !pceFinished(row, other)) : item;
                    return (
                      <tr key={item.id ?? number} data-tone={itemStage(row, item)} onClick={show}>
                        <td className="ob-s-no"><span className="mono">{number}</span></td>
                        <td className="ob-s-product"><b>{item.product}</b>{item.description && <small title={item.description}>{item.description}</small>}</td>
                        <td className="ob-s-qty">{item.qty} {item.uom}</td>
                        <td className="ob-s-work">{estimator || (!dt && <span className="muted">—</span>)}{dt && <small>DT {dt}</small>}{manyPce && pce && <small>{pce}</small>}</td>
                        {!action && index === 0 && (
                          <td className="ob-s-next" rowSpan={samePce.length > 1 ? samePce.length : undefined}>
                            {pending
                              ? <ActionButton label={nextAction(row, pending, perms)} target={pce || number} onClick={() => onDetail(row.number, pending.id ?? null)} />
                              : <span className="ob-finished"><Icon name="check" size={13} strokeWidth={2.6} /> PCE selesai</span>}
                          </td>
                        )}
                      </tr>
                    );
                  }))}
                </tbody>
              </table>
            </div>
          </div>
        </td>
      </tr>
    </tbody>
  );
}

export function OutstandingBoard({ rows, onDetail, perms = defaultRolePermissions.ADMIN }) {
  const [query, setQuery] = useState("");
  const [stage, setStage] = useState("");
  const [pageIndex, setPageIndex] = useState(0);
  // RFE yang dibuka; saat mencari semua hasil terbuka, kecuali yang ditutup manual.
  const [opened, setOpened] = useState(() => new Set());
  const [closed, setClosed] = useState(() => new Set());

  // Paling lama menunggu selalu di atas.
  const groups = rows.map((row) => {
    const days = ageDays(row.date);
    return { row, days, late: days >= 2, items: row.items.map((item, index) => ({ item, number: productRequestNumber(row.number, index) })) };
  }).sort((a, b) => b.days - a.days);

  const counts = Object.fromEntries(stages.map(({ key }) => [key, groups.reduce((sum, { row, items }) => sum + items.filter(({ item }) => itemStage(row, item) === key).length, 0)]));
  const lateGroups = groups.filter((group) => group.late);

  const search = query.trim().toLowerCase();
  const matches = groups.map((group) => ({
    ...group,
    items: group.items.filter(({ item, number }) => {
      const { row } = group;
      const text = [number, row.client, row.pic, item.product, item.description, itemPce(row, item), row.quote?.number, row.quote?.po].join(" ").toLowerCase();
      return (!stage || itemStage(row, item) === stage) && text.includes(search);
    }),
  })).filter((group) => group.items.length);

  const isOpen = (number) => search ? !closed.has(number) : opened.has(number);
  const toggle = (number) => (search ? setClosed : setOpened)((current) => {
    const next = new Set(current);
    if (!next.delete(number)) next.add(number);
    return next;
  });

  const pageCount = Math.ceil(matches.length / PAGE_SIZE);
  const page = Math.min(pageIndex, Math.max(0, pageCount - 1));
  const visible = matches.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);
  const allOpen = visible.length > 0 && visible.every(({ row }) => isOpen(row.number));
  const toggleAll = () => {
    const numbers = new Set(visible.map(({ row }) => row.number));
    if (search) setClosed(allOpen ? numbers : new Set());
    else setOpened(allOpen ? new Set() : numbers);
  };
  const sections = [
    { title: "Lewat 2 hari", all: matches.filter((g) => g.late), shown: visible.filter((g) => g.late) },
    { title: "Baru masuk", all: matches.filter((g) => !g.late), shown: visible.filter((g) => !g.late) },
  ].filter(({ shown }) => shown.length);

  return (
    <div className="ob"><div className="ob-panel">
      <div className="ob-top">
        <h2>
          {!groups.length ? "Semua request sudah selesai."
            : lateGroups.length ? <><em>{countItems(lateGroups)} produk</em> sudah lewat 2 hari. Dahulukan {lateGroups[0].row.number}.</>
              : "Tidak ada yang lewat 2 hari."}
        </h2>
        <label className="request-search">
          <span className="visually-hidden">Cari request</span><Icon name="search" size={17} />
          <input type="search" placeholder="Cari RFE, customer, atau produk…" value={query} onChange={(event) => { setQuery(event.target.value); setPageIndex(0); setClosed(new Set()); }} />
        </label>
      </div>
      <div className="ob-stages" role="group" aria-label="Filter tahap" data-filtering={stage || undefined}>
        {stages.filter(({ key }) => key !== "quoted" || counts.quoted > 0).map(({ key, label }) => (
          <button type="button" key={key} data-tone={key} aria-pressed={stage === key} title={stage === key ? "Klik lagi untuk menampilkan semua" : `Tampilkan ${label} saja`} onClick={() => { setStage(stage === key ? "" : key); setPageIndex(0); }}>
            <b>{counts[key]}</b><span>{label}</span>
          </button>
        ))}
        {visible.length > 0 && <button type="button" className="ob-all" onClick={toggleAll}>{allOpen ? "Tutup semua" : "Buka semua"}</button>}
      </div>
      {sections.length > 0 && (
        <div className="ob-scroll">
          <table className="ob-table" aria-label="Daftar Outstanding RFE">
            <thead>
              <tr><th scope="col" className="ob-c-client">RFE / Customer</th><th scope="col" className="ob-c-age">Umur</th><th scope="col">Progres</th><th scope="col" className="ob-c-toggle">Aksi</th></tr>
            </thead>
            {sections.map(({ title, all, shown }) => (
              <React.Fragment key={title}>
                <tbody className="ob-section-row" data-late={title === "Lewat 2 hari" || undefined}><tr><td colSpan={4}><div className="ob-band"><span className="ob-band-icon"><Icon name={title === "Lewat 2 hari" ? "clock" : "sparkle"} size={17} strokeWidth={2.2} /></span><b>{title}</b><span className="ob-band-count">{all.length} RFE, {countItems(all)} produk</span></div></td></tr></tbody>
                {shown.map((group) => <RfeRows key={group.row.number} group={group} open={isOpen(group.row.number)} onToggle={() => toggle(group.row.number)} onDetail={onDetail} perms={perms} />)}
              </React.Fragment>
            ))}
          </table>
        </div>
      )}
      {!matches.length && <div className="list-empty"><span><Icon name={groups.length ? "search" : "check"} size={22} /></span>{groups.length ? "Tidak ada RFE yang cocok dengan filter." : "Tidak ada RFE outstanding."}</div>}
      {pageCount > 1 && (
        <div className="list-footer">
          <span role="status">{page * PAGE_SIZE + 1}–{Math.min((page + 1) * PAGE_SIZE, matches.length)} dari {matches.length} RFE</span>
          <div className="list-pagination">
            <button className="secondary" disabled={page === 0} onClick={() => setPageIndex(page - 1)}><Icon name="chevronLeft" size={15} /> Sebelumnya</button>
            <span className="page-indicator">{page + 1} / {pageCount}</span>
            <button className="secondary" disabled={page + 1 === pageCount} onClick={() => setPageIndex(page + 1)}>Berikutnya <Icon name="chevron" size={15} /></button>
          </div>
        </div>
      )}
    </div></div>
  );
}
