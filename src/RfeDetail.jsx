import React, { useEffect, useRef, useState } from "react";
import { today, money, net, total, stage, estimationStatuses, openStatuses, isLocked, itemPce, itemDt, itemDone } from "./rfe.js";
import { Fields, Modal } from "./FormControls.jsx";
import { SavedReferences } from "./References.jsx";
import { Icon } from "./Icons.jsx";
import { productRequestNumber } from "../shared/rfeNumber.js";
import { defaultRolePermissions } from "../shared/permissions.js";
import { QuotationVersions } from "./QuotationVersions.jsx";

const pcePattern = /^GTE-PCE-(\d{4,})-(\d{2})$/;
const qtnPattern = /^GTE-QTN-(\d{6,})(?: Rev \d{2,})?$/i;

function nextPceNumber(data) {
  let highest = 4144;
  const check = (value) => {
    const match = value?.trim().toUpperCase().match(pcePattern);
    if (match) highest = Math.max(highest, Number(match[1]));
  };
  for (const row of data) {
    check(row.estimate?.pce);
    for (const item of row.items) check(item.estimationDetails?.pce);
  }
  return `GTE-PCE-${String(highest + 1).padStart(4, "0")}-00`;
}

function nextQuotationNumber(data) {
  let highest = 260090;
  for (const row of data) {
    const match = row.quote?.number?.trim().toUpperCase().match(qtnPattern);
    if (match) highest = Math.max(highest, Number(match[1]));
  }
  return `GTE-QTN-${String(highest + 1).padStart(6, "0")}`;
}

export function RfeDetail({ r, selectedItemId, isEstimating, showRfeActions = true, canRequestRevision = false, onRequestRevision, revisionRequest, onReviewRevision, canReopen = false, onReopen, perms = defaultRolePermissions.ADMIN, data, save, close, error, saving, uploadReferences, onEdit, onDelete, onDeletePce }) {
  const [revisionOpen, setRevisionOpen] = useState(false);
  const [revisionReason, setRevisionReason] = useState("");
  const [reopening, setReopening] = useState(false);
  const [reopenReason, setReopenReason] = useState("");
  const initialIndex = r.items.findIndex((item) => item.id === selectedItemId);
  const initialItem = initialIndex >= 0 ? r.items[initialIndex] : null;
  const [includedIds, setIncludedIds] = useState(() => {
    if (!initialItem) return r.items.map((i) => i.id);
    const pce = itemPce(r, initialItem);
    if (isEstimating && pce) {
      const samePce = r.items.filter((i) => itemPce(r, i).toUpperCase() === pce.toUpperCase()).map((i) => i.id);
      if (samePce.length > 1) return samePce;
    }
    return [initialItem.id];
  });
  const selectedIndex = includedIds.length === 1 ? r.items.findIndex((i) => i.id === includedIds[0]) : -1;
  const selectedItem = selectedIndex >= 0 ? r.items[selectedIndex] : initialItem;
  const [est, E] = useState(() => {
    const existingPce = initialItem ? itemPce(r, initialItem) : r.estimate?.pce;
    return {
      estimator: initialItem?.estimationDetails?.estimator || r.estimate?.estimator || "",
      pce: existingPce || nextPceNumber(data),
      dt: initialItem ? itemDt(r, initialItem) : (r.estimate?.dt || ""),
      done: initialItem ? itemDone(r, initialItem) : Boolean(r.estimate?.done),
    };
  });
  const [pricedItems, I] = useState(r.items.map((i) => ({ ...i })));
  const [q, Q] = useState(() => ({
    ...r.quote,
    notes: r.quoteNotes || "",
    number: r.quote?.number || (r.estimate?.done && !["NO QUOTE", "CLOSE"].includes(r.status) ? nextQuotationNumber(data) : ""),
    date: r.quote?.date || (r.estimate?.done && !["NO QUOTE", "CLOSE"].includes(r.status) ? today() : ""),
    status: r.status,
  }));
  const itemNumber = (item, index) => productRequestNumber(r.number, index);
  const title = includedIds.length === 1 && selectedIndex >= 0 ? itemNumber(r.items[selectedIndex], selectedIndex) : r.number;
  const currentStage = stage(r, includedIds.length === 1 ? selectedItem : null);
  const locked = isLocked(r);
  const visibleItems = pricedItems.map((item, index) => ({ item, index }))
    .filter(({ item }) => includedIds.includes(item.id));
  const visibleTotal = total({ items: visibleItems.map(({ item }) => item) });

  const savedPceItems = r.items.filter((item) => includedIds.includes(item.id) && Boolean(itemPce(r, item)));
  const savedPceNumbers = [...new Set(savedPceItems.map((item) => itemPce(r, item)))];
  const savedPceIds = savedPceItems.map((item) => item.id);
  const savedPceItemNumbers = savedPceItems.map((item) => {
    const idx = r.items.findIndex((x) => x.id === item.id);
    return productRequestNumber(r.number, idx);
  });
  const savedPceTarget = savedPceItemNumbers.length > 1 ? `${r.number} (${savedPceItemNumbers.length} item)` : savedPceItemNumbers[0];

  const isNoQuote = (est.dt || "").trim().toUpperCase() === "NQ";
  const requireCompleteDetails = Boolean(est.done) && !isNoQuote;
  const hasSavedPce = savedPceIds.length > 0;
  const canEditThisPce = hasSavedPce ? perms.pceEdit : perms.pceCreate;
  const editing = !locked && isEstimating && canEditThisPce && openStatuses.includes(r.status);
  const canEditQuote = !locked && !isEstimating && perms.quoteEdit && r.estimate?.done;
  const canUploadRef = !locked && (isEstimating ? (hasSavedPce ? perms.pceEdit : (perms.pceCreate || perms.pceEdit)) : perms.rfeEdit);
  const canEditRfe = showRfeActions && !isEstimating && perms.rfeEdit;
  const canDeleteRfe = showRfeActions && !isEstimating && perms.rfeDelete;
  const canDeletePce = isEstimating && perms.pceDelete && hasSavedPce && Boolean(onDeletePce);
  const viewPce = initialItem ? itemPce(r, initialItem) : (r.estimate?.pce || "");
  const viewDt = initialItem ? itemDt(r, initialItem) : (r.estimate?.dt || "");
  const viewDone = initialItem ? (itemDone(r, initialItem) && Boolean(viewPce)) : Boolean(r.estimate?.done);
  const viewDetails = selectedItem?.estimationDetails || {};
  const toggleInclude = (id) => {
    setIncludedIds((prev) => {
      if (prev.includes(id)) return prev.length > 1 ? prev.filter((x) => x !== id) : prev;
      return [...prev, id];
    });
  };
  const groupPces = [...new Set(r.items.map((i) => itemPce(r, i)).filter(Boolean))];
  const activeSectionRef = useRef(null);
  useEffect(() => {
    activeSectionRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, []);
  const estimators = ["RZA", "WID", "ARI", "MNR", "YOG", "ANF", "IFA"];
  const footer = editing ? (
    <div className="estimate-footer">
      <div><small>{selectedIndex < 0 ? "Total estimasi" : "Total estimasi item"}</small><b>{money(visibleTotal)}</b></div>
      <button className="primary" form="estimate-form" disabled={saving}>{saving ? "Menyimpan…" : "Simpan estimasi"}</button>
    </div>
  ) : null;

  return (
    <Modal size="estimate-detail" title={title} description={`${r.client} · Grup ${r.number}`} close={close} error={error} saving={saving} footer={footer}>
      <div className="detail-meta">
        <span className="pill" data-stage={currentStage}>{currentStage === "Pending" || currentStage === "OUTSTANDING" ? "Outstanding" : currentStage}</span>
        <span><small>Marketing</small><b>{r.pic}</b>{r.contact && <em>{r.contact}</em>}</span>
        <span><small>Tanggal RFE</small><b>{r.date}</b></span>
        {!editing && <span><small>{selectedIndex < 0 ? "Total grup" : "Total item"}</small><b>{money(visibleTotal)}</b></span>}
        {(locked || canDeletePce || canEditRfe || canDeleteRfe) && (
          <div className="detail-meta-actions">
            {locked ? (
              <>
                <span className="detail-locked">Terkunci ({r.status})</span>
                {r.status === "DONE" && r.quote?.number && canRequestRevision && <button type="button" className="primary revision-request-button" disabled={saving} aria-expanded={revisionOpen} onClick={() => setRevisionOpen(!revisionOpen)}><Icon name="edit" size={15} /> Ajukan revisi quotation</button>}
                {canReopen && onReopen && <button type="button" className="secondary" disabled={saving} onClick={() => setReopening(!reopening)}>Buka kembali</button>}
              </>
            ) : isEstimating ? (
              <button type="button" className="danger" disabled={saving} onClick={() => {
                if (window.confirm(`Hapus PCE ${savedPceNumbers.join(", ")} dari ${savedPceTarget}? Data RFE tetap tersimpan.`)) {
                  onDeletePce(savedPceIds.join(","));
                }
              }}><Icon name="trash" size={14} /> Hapus PCE</button>
            ) : (
              <>
                {canEditRfe && <button type="button" className="secondary" disabled={saving} onClick={onEdit}><Icon name="edit" size={14} /> Edit RFE</button>}
                {canDeleteRfe && <button type="button" className="danger" disabled={saving} onClick={() => {
                  if (window.confirm(`Hapus RFE ${r.number} beserta semua produk dan lampirannya?`)) onDelete();
                }}><Icon name="trash" size={14} /> Hapus RFE</button>}
              </>
            )}
          </div>
        )}
      </div>

      {revisionRequest && <section className="detail-section revision-review">
        <h3>Pengajuan revisi {revisionRequest.quotation_number}</h3>
        <p className="muted">Diajukan oleh {revisionRequest.requester_name} · {({ PENDING: "Menunggu persetujuan", APPROVED: "Disetujui", REJECTED: "Ditolak" })[revisionRequest.status]}</p>
        <p className="notification-reason">{revisionRequest.reason}</p>
        {onReviewRevision && revisionRequest.status === "PENDING" && <div className="form-actions">
          <button type="button" className="secondary" disabled={saving} onClick={() => onReviewRevision("REJECTED")}>Tolak revisi</button>
          <button type="button" className="primary" disabled={saving} onClick={() => onReviewRevision("APPROVED")}>Setujui revisi</button>
        </div>}
      </section>}
      {revisionOpen && canRequestRevision && r.status === "DONE" && <section className="detail-section">
        <h3>Ajukan revisi {r.quote?.number}</h3>
        <form onSubmit={(event) => { event.preventDefault(); if (revisionReason.trim()) onRequestRevision(revisionReason.trim()); }}>
          <label>Alasan revisi<textarea rows={2} required maxLength={2000} value={revisionReason} onChange={(event) => setRevisionReason(event.target.value)} placeholder="Jelaskan perubahan yang diperlukan" /></label>
          <div className="form-actions"><button className="primary" disabled={saving || !revisionReason.trim()}>{saving ? "Mengirim…" : "Kirim pengajuan ke Admin"}</button></div>
        </form>
      </section>}
      {locked && canReopen && reopening && <section className="detail-section">
        <h3>Buka kembali RFE</h3>
        <form onSubmit={(event) => { event.preventDefault(); if (reopenReason.trim()) onReopen(reopenReason.trim()); }}>
          <p className="muted">Status kembali ke OUTSTANDING. Alasan dan Admin yang membuka kembali dicatat dalam riwayat.</p>
          <label>Alasan membuka kembali
            <textarea required maxLength={2000} rows={2} value={reopenReason} onChange={(event) => setReopenReason(event.target.value)} placeholder="Jelaskan koreksi yang diperlukan" />
          </label>
          <div className="form-actions">
            <button type="button" className="secondary" disabled={saving} onClick={() => setReopening(false)}>Batal</button>
            <button className="primary" disabled={saving || !reopenReason.trim()}>{saving ? "Menyimpan…" : "Buka kembali ke OUTSTANDING"}</button>
          </div>
        </form>
      </section>}
      <section className="detail-section">
        <h3><Icon name="file" size={16} /> Produk</h3>
        <div className="scroll">
          <table>
            <thead><tr><th>Nomor RFE</th><th>Produk</th><th>Spesifikasi</th><th>Qty</th><th>Status PCE</th><th>Net price</th></tr></thead>
            <tbody>{visibleItems.map(({ item: i, index: j }) => {
              const pce = itemPce(r, i);
              const done = itemDone(r, i) && Boolean(pce);
              return (
                <tr key={i.id} className={i.id === selectedItemId ? "selected-product" : undefined}>
                  <td className="mono">{itemNumber(i, j)}</td>
                  <td><b>{i.product}</b><p>{i.description}</p></td>
                  <td>{i.dimensions} / {i.material}<p>{i.support}</p></td>
                  <td>{i.qty} {i.uom}</td>
                  <td>
                    {pce ? (
                      <><span className="pill" data-stage={done ? "DONE" : "Proses"}>{done ? "Terestimasi" : "Proses"}</span><p className="mono">{pce}</p></>
                    ) : (
                      <span className="pill" data-stage="Pending">Outstanding</span>
                    )}
                  </td>
                  <td className="num">{pce || i.price > 0 ? money(net(i)) : <span className="muted">—</span>}</td>
                </tr>
              );
            })}</tbody>
          </table>
        </div>
      </section>

      <section className="detail-section" ref={editing ? activeSectionRef : undefined}>
        <div className="estimate-section-head">
          <h3><Icon name="calculator" size={16} /> Estimasi</h3>
          {editing && r.items.length > 1 && (
            <div className="estimate-merge-bar" role="group" aria-label="Pilih item yang digabung dalam 1 PCE">
              <span className="muted">Gabung PCE:</span>
              {r.items.map((item, idx) => {
                const active = includedIds.includes(item.id);
                const disabledSelf = active && includedIds.length === 1;
                return (
                  <button key={item.id} type="button" className="estimate-merge-pill" aria-pressed={active} disabled={disabledSelf}
                    title={`${itemNumber(item, idx)} · ${item.product}`}
                    onClick={() => toggleInclude(item.id)}>
                    <span className="mono">-{String(idx + 1).padStart(2, "0")}</span> {item.product}
                  </button>
                );
              })}
              {includedIds.length < r.items.length && (
                <button type="button" className="estimate-merge-all" onClick={() => setIncludedIds(r.items.map((i) => i.id))}>
                  Pilih semua
                </button>
              )}
            </div>
          )}
        </div>
        {editing ? <form id="estimate-form" className="estimate-editor" onSubmit={(e) => {
          e.preventDefault();
          const pce = (est.pce || "").trim().toUpperCase();
          if (!pcePattern.test(pce)) return alert("Format PCE harus seperti GTE-PCE-4145-00");
          const duplicate = data.some((x) => {
            if (x.number === r.number) return false;
            if (x.estimate?.pce?.toUpperCase() === pce) return true;
            return x.items.some((it) => it.estimationDetails?.pce?.toUpperCase() === pce);
          });
          if (duplicate) return alert("PCE duplikat di grup RFE lain");
          if (requireCompleteDetails) {
            const missingProgress = visibleItems.some(({ item }) => {
              const d = item.estimationDetails || {};
              return !d.calculate || !d.drawing || !d.sample || !d.priceDate || !d.spec || !String(d.estimator || "").trim();
            });
            if (missingProgress) {
              return alert("Lengkapi Calculate, Drawing, Sample, Price, Spec, dan Estimator sebelum status estimasi Selesai.");
            }
          }
          const updatedItems = pricedItems.map((x) => (
            includedIds.includes(x.id)
              ? { ...x, estimationDetails: { ...x.estimationDetails, pce, dt: est.dt || "", done: Boolean(est.done) } }
              : x
          ));
          const anyDone = Boolean(est.done) || updatedItems.some((x) => x.estimationDetails?.done);
          save({ estimate: { ...est, pce, done: anyDone }, items: updatedItems });
        }}>
          {visibleItems.map(({ item, index }) => {
            const setDetails = (value) => I(pricedItems.map((x, j) => j === index ? { ...x, estimationDetails: value } : x));
            return (
              <div className="estimate-card" key={item.id}>
                {visibleItems.length > 1 && <div className="estimate-card-head"><span><b className="mono">{itemNumber(item, index)}</b> · {item.product}</span><span className="job-tag">{item.qty} {item.uom}</span></div>}

                <div className="estimate-group" role="group" aria-label="Progres pengerjaan">
                  <h4>Progres pengerjaan</h4>
                  <div className="estimate-grid estimate-grid-6">
                    <Fields spec={[["calculate", "Calculate", "date", requireCompleteDetails], ["drawing", "Drawing", "date", requireCompleteDetails], ["sample", "Sample", "date", requireCompleteDetails], ["priceDate", "Price", "date", requireCompleteDetails], ["spec", "Spec", "date", requireCompleteDetails]]} value={item.estimationDetails || {}} onChange={setDetails} />
                    <label>Estimator
                      <select required={requireCompleteDetails} value={item.estimationDetails?.estimator || ""} onChange={(event) => setDetails({ ...item.estimationDetails, estimator: event.target.value })}>
                        <option value="">Pilih</option>
                        {item.estimationDetails?.estimator && !estimators.includes(item.estimationDetails.estimator) && <option value={item.estimationDetails.estimator}>{item.estimationDetails.estimator}</option>}
                        {estimators.map(code => <option key={code} value={code}>{code}</option>)}
                      </select>
                    </label>
                  </div>
                </div>

                <div className="estimate-group" role="group" aria-label="Harga estimasi">
                  <h4>Harga estimasi</h4>
                  <div className="estimate-grid estimate-price-grid">
                    <Fields spec={[["price", "Unit price (Rp)", "number", true, 0], ["discount", "Diskon (%)", "number", true, 0, 100]]} value={item} onChange={(value) => I(pricedItems.map((x, j) => j === index ? value : x))} />
                    <Fields spec={[["margin", "Margin (%)", "number", false, 0, 100]]} value={{ margin: item.estimationDetails?.margin ?? 0 }} onChange={({ margin }) => setDetails({ ...item.estimationDetails, margin })} />
                    <div className="estimate-net"><span>Net price</span><output>{money(net(item))}</output></div>
                  </div>
                </div>

                {visibleItems.length === 1 && <PceGroupFields est={est} E={E} groupPces={groupPces} />}
              </div>
            );
          })}
          {visibleItems.length > 1 && <div className="estimate-card"><PceGroupFields est={est} E={E} groupPces={groupPces} /></div>}
        </form> : (
          <dl className="info-grid">
            <div><dt>Estimator</dt><dd>{viewDetails.estimator || r.estimate?.estimator || "—"}</dd></div>
            <div><dt>PCE</dt><dd>{viewPce || "—"}</dd></div>
            <div><dt>DT Estimate</dt><dd>{viewDt || "—"}</dd></div>
            <div><dt>Status</dt><dd>{viewDone ? "Selesai" : viewPce ? "Dalam proses" : "Outstanding"}</dd></div>
            {viewDetails.calculate && <div><dt>Calculate</dt><dd>{viewDetails.calculate}</dd></div>}
            {viewDetails.drawing && <div><dt>Drawing</dt><dd>{viewDetails.drawing}</dd></div>}
            {viewDetails.sample && <div><dt>Sample</dt><dd>{viewDetails.sample}</dd></div>}
            {viewDetails.priceDate && <div><dt>Price</dt><dd>{viewDetails.priceDate}</dd></div>}
            {viewDetails.spec && <div><dt>Spec</dt><dd>{viewDetails.spec}</dd></div>}
            {viewDetails.margin != null && <div><dt>Margin</dt><dd>{viewDetails.margin}%</dd></div>}
          </dl>
        )}
      </section>

      {!editing && (
        <section className="detail-section" ref={canEditQuote ? activeSectionRef : undefined}>
          <h3><Icon name="quote" size={16} /> Quotation &amp; PO</h3>
          {canEditQuote ? <form onSubmit={(e) => {
            e.preventDefault();
            const qtn = (q.number || "").trim().toUpperCase().replace(/ REV /, " Rev ");

            if ((q.status === "DONE" || q.po || q.date) && !qtn || qtn && !q.date) return alert("Lengkapi nomor dan tanggal quotation");
            if (qtn && !qtnPattern.test(qtn)) return alert("Format Quotation harus seperti GTE-QTN-260091");
            if (qtn && data.some((x) => x.number !== r.number && x.quote?.number?.toUpperCase() === qtn)) return alert("Quotation duplikat");
            save({ status: q.status, quoteNotes: q.notes, quote: qtn ? { number: qtn, date: q.date, po: q.po } : null });
          }}>
            <div className="quote-status-notes">
              <label>Status of Estimation<select value={q.status} onChange={(e) => Q({ ...q, status: e.target.value })}>{estimationStatuses.map((s) => <option key={s}>{s}</option>)}</select></label>
              <label>Keterangan (opsional)
                <textarea rows={1} maxLength={5000} placeholder="Tambahkan keterangan quotation atau PO" value={q.notes} onChange={(e) => Q({ ...q, notes: e.target.value })} />
              </label>
            </div>
            {r.items.length > 1 && <p className="muted">Quotation berlaku untuk seluruh grup {r.number}.</p>}
            <fieldset className="fields quote-document-fields">
              <label>Quotation Number
                <input type="text" className="mono" readOnly={/ Rev \d+$/i.test(r.quote?.number || "")} placeholder="GTE-QTN-260091" pattern="GTE-QTN-[0-9]{6,}( Rev [0-9]{2,})?" title="Format: GTE-QTN-260091 atau GTE-QTN-260091 Rev 01" value={q.number ?? ""} onChange={(e) => Q({ ...q, number: e.target.value.toUpperCase() })} />
              </label>
              <label>Date of Quote
                <input type="date" value={q.date ?? ""} onChange={(e) => Q({ ...q, date: e.target.value })} />
              </label>
              <label>PO Number
                <input type="text" value={q.po ?? ""} onChange={(e) => Q({ ...q, po: e.target.value })} />
              </label>
            </fieldset>
            <div className="form-actions"><button className="primary" disabled={saving}>{saving ? "Menyimpan…" : "Simpan status & quotation"}</button></div>
          </form> : (
            <dl className="info-grid">
              <div><dt>Quotation</dt><dd>{q.number || "—"}</dd></div>
              <div><dt>PO</dt><dd>{q.po || "—"}</dd></div>
              <div className="wide"><dt>Keterangan</dt><dd style={{ whiteSpace: "pre-wrap" }}>{q.notes || "—"}</dd></div>
              {!r.estimate?.done && <div className="wide"><dt>Catatan</dt><dd>Menunggu estimasi selesai</dd></div>}
            </dl>
          )}
        </section>
      )}

      {r.quote?.number && perms.quoteView && <QuotationVersions number={r.number} />}
      <SavedReferences
        record={r}
        saving={saving}
        onUpload={uploadReferences}
        title={isEstimating ? "Dokumen PCE" : "Lampiran"}
        fileLabel="PCE Document"
        allowFolder={false}
        excelOnly
        accept=".xlsx,.xls,.xlsm,.csv"
        maxFileSize={1.5 * 1024 * 1024}
        readOnly={!canUploadRef}
      />
    </Modal>
  );
}

function PceGroupFields({ est, E, groupPces = [] }) {
  return (
    <div className="estimate-group estimate-group-shared" role="group" aria-label="Data PCE">
      <h4>Data PCE</h4>
      <div className="estimate-grid">
        <label>PCE Number
          <input type="text" required className="mono" list={groupPces.length ? "group-pce-options" : undefined} placeholder="GTE-PCE-4145-00" pattern="GTE-PCE-[0-9]{4,}-[0-9]{2}" title="Format: GTE-PCE-4145-00" value={est.pce ?? ""} onChange={(e) => E({ ...est, pce: e.target.value.toUpperCase() })} />
          {groupPces.length > 0 && (
            <datalist id="group-pce-options">
              {groupPces.map((code) => <option key={code} value={code} />)}
            </datalist>
          )}
        </label>
        <label>DT Estimate (7 Days / NQ)
          <input type="text" required placeholder="7 Days / NQ" value={est.dt ?? ""} onChange={(e) => E({ ...est, dt: e.target.value })} />
        </label>
        <label>Status<select value={String(est.done)} onChange={(e) => E({ ...est, done: e.target.value === "true" })}><option value="false">Dalam proses</option><option value="true">Selesai</option></select></label>
      </div>
    </div>
  );
}

export function PcePickerModal({ data, close, onSelect }) {
  const [query, setQuery] = useState("");
  const pending = data
    .filter((r) => !["CLOSE", "NO QUOTE"].includes(r.status))
    .flatMap((r) => r.items.map((item, index) => ({
      r,
      item,
      number: productRequestNumber(r.number, index),
    })))
    .filter(({ r, item }) => !itemPce(r, item));
  const search = query.trim().toLowerCase();
  const matches = pending.filter(({ r, item, number }) => {
    const text = [number, r.number, r.client, r.pic, item.product, item.description].join(" ").toLowerCase();
    return text.includes(search);
  });

  return (
    <Modal title="Buat PCE baru" description="Pilih item RFE yang akan dibuatkan PCE" close={close}>
      <div className="pce-picker">
        <label className="request-search pce-picker-search">
          <span className="visually-hidden">Cari RFE</span>
          <Icon name="search" size={16} />
          <input type="search" autoFocus placeholder="Cari nomor RFE, client, produk, atau marketing…" value={query} onChange={(e) => setQuery(e.target.value)} />
        </label>
        {matches.length > 0 ? (
          <ul className="pce-picker-list">
            {matches.map(({ r, item, number }) => (
              <li key={number}>
                <button type="button" onClick={() => onSelect(r.number, item.id)}>
                  <div className="pce-picker-main">
                    <span className="mono job-id">{number}</span>
                    <strong>{item.product}</strong>
                    <span className="muted">{r.client}{r.pic ? ` · ${r.pic}` : ""}</span>
                  </div>
                  <div className="pce-picker-meta">
                    <span className="job-tag">{item.qty} {item.uom}</span>
                    <span className="muted">{r.date}</span>
                    <Icon name="chevron" size={16} />
                  </div>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <div className="list-empty">
            <span><Icon name="search" size={20} /></span>
            {pending.length ? "Tidak ada RFE yang cocok dengan pencarian." : "Semua item RFE aktif sudah memiliki PCE."}
          </div>
        )}
      </div>
    </Modal>
  );
}
