import React, { useState } from "react";
import { Icon } from "./Icons.jsx";
import { money, net, total, stage, isLocked, itemPce, itemDt, itemDone, ageDays } from "./rfe.js";
import { productRequestNumber } from "../shared/rfeNumber.js";
import { defaultRolePermissions } from "../shared/permissions.js";
const statusOrder = ["Pending", "Proses", "Ready to Quotation", "SWG-TOBE-DONE", "DONE", "NO QUOTE", "CLOSE"];
const filterStage = (row, item) => {
  const value = stage(row, item);
  return value === "OUTSTANDING" ? "Pending" : value;
};

const dateFormat = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
export const formatDate = (value) => /^\d{4}-\d{2}-\d{2}$/.test(value || "") ? dateFormat.format(new Date(`${value}T00:00:00Z`)) : value || "—";

/* Sel dua baris: informasi utama di atas, pendukung di bawah. */
function Cell({ main, sub, title, subTitle, extra, extraTitle, mono, code, children }) {
  const text = (value) => typeof value === "string" ? value : undefined;
  return (
    <div className="wt-cell">
      <div className={`wt-main${mono ? " mono" : ""}${code ? " wt-code" : ""}`} title={title ?? text(main)}>{main}{children}</div>
      {sub && <div className="wt-sub" title={subTitle ?? text(sub)}>{sub}</div>}
      {extra && <div className="wt-sub" title={extraTitle}>{extra}</div>}
    </div>
  );
}

const Empty = ({ children = "—" }) => <span className="wt-empty">{children}</span>;

const Attachments = ({ count }) => count > 0 && (
  <span className="wt-attach" title={`${count} file lampiran`} aria-label={`${count} file lampiran`}><Icon name="paperclip" size={12} /> {count}</span>
);

const DateAge = ({ date, days, overdue }) => (
  <>{formatDate(date)}{overdue && <span className="wt-age" title={`Sudah ${days} hari sejak request`}><Icon name="clock" size={11} /> {days} hari</span>}</>
);

function RowActions({ canEdit, canDelete, editLabel, deleteLabel, confirmText, saving, onEdit, onDelete }) {
  return (
    <div className="wt-buttons">
      {canEdit && <button type="button" className="job-act" title={editLabel} aria-label={editLabel} disabled={saving} onClick={onEdit}><Icon name="edit" size={15} /></button>}
      {canDelete && <button type="button" className="job-act job-act-danger" title={deleteLabel} aria-label={deleteLabel} disabled={saving} onClick={() => { if (window.confirm(confirmText)) onDelete(); }}><Icon name="trash" size={15} /></button>}
      <span className="wt-chevron" aria-hidden="true"><Icon name="chevron" size={15} /></span>
    </div>
  );
}

export function RfeList({ rows, page, onDetail, onViewAll, onEdit, onDelete, saving, perms = defaultRolePermissions.ADMIN }) {
  const isQuotationPage = page === "Quotation & PO";
  const isPcePage = page === "PCE Record";
  const isOutstandingPage = page === "Outstanding";
  const pageSize = page === "Dashboard" ? 10 : isOutstandingPage ? 25 : 15;
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  const [pageIndex, setPageIndex] = useState(0);
  const entries = isQuotationPage
    ? rows.map((row) => ({ row, item: null, number: row.number }))
    : isPcePage
      ? rows.flatMap((row) => {
        const grouped = new Map();
        const result = [];
        row.items.forEach((item, index) => {
          const code = productRequestNumber(row.number, index);
          const pce = itemPce(row, item);
          if (!pce) {
            result.push({ row, item, items: [item], numbers: [code], number: code });
            return;
          }
          const key = `${row.number}::${pce.toUpperCase()}`;
          if (!grouped.has(key)) {
            const entry = { row, item, items: [item], numbers: [code], number: code, pceNumber: pce };
            grouped.set(key, entry);
            result.push(entry);
          } else {
            const entry = grouped.get(key);
            entry.items.push(item);
            entry.numbers.push(code);
          }
        });
        return result;
      })
      : rows.flatMap((row) => row.items.map((item, index) => ({
        row, item, number: productRequestNumber(row.number, index),
      })));
  const statusCounts = new Map();
  for (const entry of entries) {
    const value = filterStage(entry.row, entry.item);
    statusCounts.set(value, (statusCounts.get(value) ?? 0) + 1);
  }
  const statuses = statusOrder.filter(value => statusCounts.has(value) || status === value);
  for (const value of statusCounts.keys()) {
    if (!statuses.includes(value)) statuses.push(value);
  }
  const search = query.trim().toLowerCase();
  const matches = entries.filter(({ row, item, number, items, numbers }) => {
    const fields = isQuotationPage
      ? [row.number, row.client, row.quote?.number, row.quote?.po, ...row.items.map((i) => i.product), ...row.items.map((i) => itemPce(row, i))]
      : isPcePage
        ? [row.number, row.client, itemPce(row, item), row.quote?.number, row.quote?.po, ...(numbers || [number]), ...(items || [item]).map((i) => i.product)]
        : [number, row.client, item.product, itemPce(row, item), row.quote?.number, row.quote?.po];
    return (!status || filterStage(row, item) === status) && fields.join(" ").toLowerCase().includes(search);
  });
  const pageCount = Math.ceil(matches.length / pageSize);
  const currentPage = Math.min(pageIndex, Math.max(0, pageCount - 1));
  const offset = currentPage * pageSize;

  const title = isQuotationPage ? "Penawaran & Quotation" : isPcePage ? "Daftar PCE" : isOutstandingPage ? "Task Lists of Cost Estimation request" : page === "Dashboard" ? "Request terbaru" : "Daftar pekerjaan";
  const isOverdue = (row, item) => !["DONE", "NO QUOTE", "CLOSE"].includes(stage(row, item)) && ageDays(row.date) >= 2;
  const overdueCount = entries.filter(({ row, item }) => isOverdue(row, item)).length;

  const col = (key, title) => ({ key, title });
  const statusPill = (value) => <span className="pill" data-stage={value}>{value === "Pending" || value === "OUTSTANDING" ? "Outstanding" : value}</span>;
  const rfeActions = (row, itemId) => (
    <RowActions
      canEdit={!isLocked(row) && onEdit && perms.rfeEdit}
      canDelete={!isLocked(row) && onDelete && perms.rfeDelete}
      editLabel={`Edit ${row.number}`} deleteLabel={`Hapus ${row.number}`}
      confirmText={`Hapus RFE ${row.number} beserta semua produk dan lampirannya?`}
      saving={saving} onEdit={() => onEdit(row.number, itemId)} onDelete={() => onDelete(row.number, itemId)}
    />
  );
  const requestCell = (row, item, number) => (
    <Cell code mono main={number} sub={<DateAge date={row.date} days={ageDays(row.date)} overdue={isOverdue(row, item)} />}>
      <Attachments count={row.references?.length || 0} />
    </Cell>
  );

  const outstandingView = {
    kind: "outstanding",
    label: "Daftar Outstanding RFE",
    columns: [col("no", "No."), col("id", "RFE"), col("doc", "PCE"), col("qtn", "QTN"), col("client", "Customer / Marketing"), col("product", "Produk"), col("qty", "Qty"), col("status", "Status"), col("next", "Aksi")],
    cells: ({ row, item, number }) => {
      const pce = itemPce(row, item);
      const dt = itemDt(row, item);
      const done = itemDone(row, item) && Boolean(pce);
      const estimator = item.estimationDetails?.estimator || row.estimate?.estimator || "";
      const next = !pce
        ? (perms.pceCreate ? "Isi PCE" : "Menunggu PCE")
        : !done
          ? (perms.pceEdit ? "Lanjut PCE" : "Lihat PCE")
          : !row.quote?.number
            ? (perms.quoteEdit ? "Buat QTN" : "Siap QTN")
            : (perms.quoteEdit ? "Update Status" : "Lihat QTN");
      return {
        id: requestCell(row, item, number),
        client: <Cell main={row.client} sub={row.pic} />,
        product: <Cell main={item.product} sub={item.description} />,
        qty: <span>{item.qty} <span className="wt-unit">{item.uom}</span></span>,
        doc: <Cell mono main={pce || <Empty>Belum ada PCE</Empty>} sub={[estimator, dt && `DT ${dt}`].filter(Boolean).join(" · ")} />,
        qtn: <Cell mono main={row.quote?.number || <Empty>Belum ada QTN</Empty>} />,
        status: <Cell main={<span className="pill" data-stage={done ? "Ready to Quotation" : pce ? "Proses" : "Pending"}>{done ? "Ready" : pce ? "ON-LIST" : "Outstanding"}</span>} sub={!pce && row.status === "OUTSTANDING" ? undefined : row.status} />,
        next: <span className="wt-next">{next} <Icon name="chevron" size={13} /></span>,
      };
    },
  };

  const pceView = {
    kind: "pce",
    label: "Daftar PCE Record",
    columns: [col("no", "No."), col("id", "PCE / RFE"), col("client", "Client / Tanggal"), col("product", "Produk"), col("doc", "Estimator / DT"), col("value", "Net Price"), col("status", "Status"), col("actions", "Aksi")],
    cells: ({ row, item, number, items, numbers }) => {
      const pce = itemPce(row, item);
      const dt = itemDt(row, item);
      const grouped = items.length > 1;
      const rfeLabel = numbers.join(", ");
      return {
        id: <Cell code={Boolean(pce)} mono main={pce || <Empty>Belum ada PCE</Empty>} sub={<span className="mono">{grouped ? `${row.number} (${items.length})` : number}</span>} subTitle={rfeLabel} />,
        client: <Cell main={row.client} sub={<DateAge date={row.date} days={ageDays(row.date)} overdue={isOverdue(row, item)} />} />,
        product: <Cell main={items.map((i) => i.product).join(", ")} sub={grouped ? `${items.length} item` : `${item.qty} ${item.uom}`} />,
        doc: <Cell main={item.estimationDetails?.estimator || row.estimate?.estimator || <Empty />} sub={dt && `DT ${dt}`} />,
        value: pce || items.some((i) => i.price > 0) ? money(items.reduce((sum, i) => sum + net(i), 0)) : <Empty />,
        status: statusPill(stage(row, item)),
        actions: (
          <RowActions
            canEdit={!isLocked(row) && onEdit && (pce ? perms.pceEdit : perms.pceCreate)}
            canDelete={!isLocked(row) && onDelete && Boolean(pce) && perms.pceDelete}
            editLabel={pce ? `Edit PCE ${pce}` : `Buat PCE ${number}`} deleteLabel={`Hapus PCE ${pce}`}
            confirmText={`Hapus PCE ${pce} dari ${rfeLabel}? Data RFE tetap tersimpan.`}
            saving={saving} onEdit={() => onEdit(row.number, item.id ?? null)} onDelete={() => onDelete(row.number, items.map((i) => i.id).join(","))}
          />
        ),
      };
    },
  };

  const quotationView = {
    kind: "quotation",
    label: "Daftar quotation dan PO",
    columns: [col("no", "No."), col("id", "Quotation / Tanggal"), col("client", "Client / Produk"), col("doc", "RFE / PCE"), col("po", "PO No."), col("value", "Total Nilai"), col("status", "Status"), col("actions", "Aksi")],
    cells: ({ row }) => ({
      id: <Cell code={Boolean(row.quote?.number)} mono main={row.quote?.number || <Empty>Belum ada QTN</Empty>} sub={<DateAge date={row.quote?.date || row.date} days={ageDays(row.date)} overdue={isOverdue(row, null)} />} />,
      client: <Cell main={row.client} sub={row.items.map((i) => i.product).join(", ")} />,
      doc: <Cell mono main={row.number} sub={<span className="mono">{row.estimate?.pce || row.items.map((i) => itemPce(row, i)).find(Boolean) || "—"}</span>} subTitle={row.estimate?.pce || row.items.map((i) => itemPce(row, i)).find(Boolean)} />,
      po: <Cell mono main={row.quote?.po || <Empty />} />,
      value: money(total(row)),
      status: statusPill(stage(row, null)),
      actions: rfeActions(row, null),
    }),
  };

  const rfeView = {
    kind: "rfe",
    label: "Daftar pekerjaan RFE",
    columns: [col("no", "No."), col("id", "Request"), col("client", "Client"), col("product", "Produk"), col("doc", "PCE / QTN / PO"), col("value", "Nilai"), col("status", "Status"), col("actions", "Aksi")],
    cells: ({ row, item, number }) => {
      const pce = itemPce(row, item);
      return {
        id: requestCell(row, item, number),
        client: <Cell main={row.client} sub={row.pic} />,
        product: <Cell main={item.product} title={[item.product, item.description].filter(Boolean).join(" — ")} sub={`${item.qty} ${item.uom}`} />,
        doc: <Cell mono main={pce || <Empty>Belum ada PCE</Empty>} sub={row.quote?.number && <span className="mono">{row.quote.number}</span>} subTitle={row.quote?.number} extra={row.quote?.po && <span className="mono">{row.quote.po}</span>} extraTitle={row.quote?.po} />,
        value: pce || item.price > 0 ? money(net(item)) : <Empty />,
        status: statusPill(stage(row, item)),
        actions: rfeActions(row, item.id),
      };
    },
  };
  const view = isOutstandingPage ? outstandingView : isPcePage ? pceView : isQuotationPage ? quotationView : rfeView;

  return (
    <section className="rfe-list panel">
      <div className="list-heading">
        <div className="list-title">
          <h2>{title}</h2>
          <p>{entries.length} {isQuotationPage ? "Quotation / RFE" : isPcePage ? "PCE & RFE" : "RFE"}{overdueCount > 0 && <span className="overdue-summary"> · {overdueCount} lewat 2 hari</span>}</p>
        </div>
        <label className="request-search">
          <span className="visually-hidden">Cari request</span><Icon name="search" size={17} />
          <input type="search" placeholder={isQuotationPage ? "Cari quotation, PO, produk, atau RFE…" : isPcePage ? "Cari nomor PCE, produk, client, atau RFE…" : "Cari RFE, produk, atau dokumen…"} value={query} onChange={(event) => {
            setQuery(event.target.value);
            setPageIndex(0);
          }} />
        </label>
        {page === "Dashboard" && <button className="secondary" onClick={onViewAll}>Lihat semua <Icon name="arrow" size={15} /></button>}
      </div>
      <div className="status-filters" role="group" aria-label="Filter status">
        {["", ...statuses].map((value) => (
          <button type="button" key={value} data-stage={value || undefined} aria-pressed={status === value} onClick={() => {
            setStatus(value);
            setPageIndex(0);
          }}>
            {value && <span className="stage-dot" />}
            <span className="queue-name">{value === "Pending" ? "Outstanding" : value || "Semua"}</span>
            <strong>{value ? statusCounts.get(value) ?? 0 : entries.length}</strong>
          </button>
        ))}
      </div>
      <div className="work-table-wrap">
        {matches.length ? (
          <table className={`work-table work-table-${view.kind}`} aria-label={view.label}>
            <colgroup>{view.columns.map((column) => <col key={column.key} className={`wt-col-${column.key}`} />)}</colgroup>
            <thead>
              <tr>{view.columns.map((column) => <th key={column.key} scope="col" className={`wt-${column.key}`}>{column.title}</th>)}</tr>
            </thead>
            <tbody>
              {matches.slice(offset, offset + pageSize).map((entry, index) => {
                const { row, item, number } = entry;
                const open = () => onDetail(row.number, item?.id ?? null);
                const cells = view.cells(entry);
                return (
                  <tr
                    key={item ? `${row.number}-${item.id ?? number}` : number}
                    data-overdue={isOverdue(row, item) || undefined}
                    tabIndex={0}
                    onClick={(e) => { if (!e.target.closest("button")) open(); }}
                    onKeyDown={(e) => {
                      if (e.target !== e.currentTarget) return;
                      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); open(); }
                    }}
                  >
                    {view.columns.map((column) => (
                      <td key={column.key} className={`wt-${column.key}`} data-label={column.title}>
                        {column.key === "no" ? offset + index + 1 : cells[column.key]}
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        ) : (
          <div className="list-empty"><span><Icon name="search" size={22} /></span>{query || status ? "Tidak ada RFE yang cocok dengan filter." : isOutstandingPage ? "Tidak ada RFE outstanding." : "Belum ada data di halaman ini."}</div>
        )}
      </div>
      <div className="list-footer">
        <span role="status">
          {matches.length ? `${offset + 1}–${Math.min(offset + pageSize, matches.length)} dari ${matches.length} ${isQuotationPage ? "Quotation / RFE" : isPcePage ? "PCE & RFE" : "RFE"}` : isQuotationPage ? "0 Quotation" : isPcePage ? "0 PCE" : "0 RFE"}
        </span>
        {pageCount > 1 && (
          <div className="list-pagination">
            <button className="secondary" disabled={currentPage === 0} onClick={() => setPageIndex(currentPage - 1)}><Icon name="chevronLeft" size={15} /> Sebelumnya</button>
            <span className="page-indicator">{currentPage + 1} / {pageCount}</span>
            <button className="secondary" disabled={currentPage + 1 === pageCount} onClick={() => setPageIndex(currentPage + 1)}>Berikutnya <Icon name="chevron" size={15} /></button>
          </div>
        )}
      </div>
    </section>
  );
}

