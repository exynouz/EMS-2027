import React, { useLayoutEffect, useRef, useState } from "react";
import { Icon } from "./Icons.jsx";
import { itemDone, itemPce, stage } from "./rfe.js";
import { productRequestNumber } from "../shared/rfeNumber.js";

export function GlobalSearch({ data, perms, activePage, onSelect }) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState({});
  const wrapRef = useRef(null);
  const inputRef = useRef(null);
  const popupRef = useRef(null);

  const q = query.trim().toLowerCase();
  const showDropdown = open && q.length > 0;

  const entries = q.length > 0
    ? data.flatMap((row) => row.items.map((item, idx) => {
        const itemNumber = productRequestNumber(row.number, idx);
        const pce = itemPce(row, item) || "";
        const qtn = row.quote?.number || "";
        const po = row.quote?.po || "";
        const itemNumberLc = itemNumber.toLowerCase();
        const groupLc = row.number.toLowerCase();
        const pceLc = pce.toLowerCase();
        const qtnLc = qtn.toLowerCase();
        const poLc = po.toLowerCase();
        const clientLc = (row.client || "").toLowerCase();
        const productLc = (item.product || "").toLowerCase();

        const matchedBy = [];
        if (qtnLc.includes(q)) matchedBy.push("QTN");
        if (itemNumberLc.includes(q) || groupLc.includes(q)) matchedBy.push("RFE");
        if (pceLc.includes(q)) matchedBy.push("PCE");
        if (poLc.includes(q)) matchedBy.push("PO");
        const textMatch = matchedBy.length > 0 || clientLc.includes(q) || productLc.includes(q);
        if (!textMatch) return null;

        let rank = 3;
        if (qtnLc === q || itemNumberLc === q || groupLc === q || pceLc === q) rank = 0;
        else if (qtnLc.startsWith(q) || itemNumberLc.startsWith(q) || groupLc.startsWith(q) || pceLc.startsWith(q)) rank = 1;
        else if (matchedBy.length > 0) rank = 2;

        return { row, item, itemNumber, pce, qtn, po, matchedBy, rank, stage: stage(row, item) };
      })).filter(Boolean).sort((a, b) => a.rank - b.rank).slice(0, 12)
    : [];

  useLayoutEffect(() => {
    if (!showDropdown || !wrapRef.current) return;
    function place() {
      const rect = wrapRef.current.getBoundingClientRect();
      const width = Math.min(440, Math.max(rect.width, 360), window.innerWidth - 24);
      const top = rect.bottom + 8;
      const left = Math.max(12, Math.min(rect.left, window.innerWidth - width - 12));
      setPosition({
        width,
        left,
        top,
        maxHeight: Math.min(440, Math.max(140, window.innerHeight - top - 16)),
      });
    }
    place();
    function onPointerDown(event) {
      if (!wrapRef.current?.contains(event.target) && !popupRef.current?.contains(event.target)) {
        setOpen(false);
      }
    }
    function onKeyDown(event) {
      if (event.key === "Escape") {
        setOpen(false);
        inputRef.current?.blur();
      }
    }
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [showDropdown]);

  function handleSelect(entry) {
    const { row, item, matchedBy } = entry;
    const pceDone = itemDone(row, item) && Boolean(itemPce(row, item));
    let openEstimate = activePage === "PCE Record";
    if (matchedBy.includes("PCE") && !matchedBy.includes("QTN") && (perms.pceView || perms.pceCreate || perms.pceEdit)) {
      openEstimate = true;
    } else if (matchedBy.includes("QTN")) {
      openEstimate = false;
    } else if (!pceDone && (perms.pceEdit || perms.pceCreate)) {
      openEstimate = true;
    }
    setOpen(false);
    setQuery("");
    onSelect({ groupNumber: row.number, itemId: item.id, estimate: openEstimate });
  }

  return (
    <div className="global-search" ref={wrapRef}>
      <label className="global-search-box">
        <span className="visually-hidden">Cari QTN, RFE, atau PCE</span>
        <input
          ref={inputRef}
          type="text"
          placeholder="Cari QTN, RFE, atau PCE…"
          value={query}
          onFocus={() => setOpen(true)}
          onChange={(event) => {
            setQuery(event.target.value);
            setOpen(true);
          }}
        />
        <span className="global-search-icon" aria-hidden="true"><Icon name="search" size={16} /></span>
        {query && (
          <button
            type="button"
            className="global-search-clear"
            aria-label="Bersihkan pencarian"
            onClick={() => {
              setQuery("");
              inputRef.current?.focus();
            }}
          >
            <Icon name="x" size={14} />
          </button>
        )}
      </label>

      {showDropdown && (
        <section ref={popupRef} className="global-search-popup" style={position} aria-label="Hasil pencarian QTN, RFE, dan PCE">
          <header className="global-search-head">
            <span>Hasil pencarian</span>
            <small>{entries.length ? `${entries.length} ditemukan` : "Tidak ada hasil"}</small>
          </header>
          {entries.length > 0 ? (
            <ul className="global-search-list">
              {entries.map((entry) => (
                <li key={entry.itemNumber}>
                  <button type="button" className="global-search-item" data-stage={entry.stage} onClick={() => handleSelect(entry)}>
                    <span className="global-search-avatar" aria-hidden="true">{entry.itemNumber.slice(-2)}</span>
                    <div className="global-search-body">
                      <div className="global-search-codes">
                        <span className="job-id">{entry.itemNumber}</span>
                        {entry.pce && <span className="job-tag mono">{entry.pce}</span>}
                        {entry.qtn && <span className="job-tag mono">{entry.qtn}</span>}
                      </div>
                      <div className="global-search-meta">
                        <b>{entry.item.product}</b>
                        <span>{entry.row.client}{entry.po ? ` · PO ${entry.po}` : ""}</span>
                      </div>
                    </div>
                    <div className="global-search-end">
                      <span className="pill" data-stage={entry.stage}>{entry.stage}</span>
                      <Icon name="chevron" size={15} />
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <div className="global-search-empty">
              Tidak ada QTN, RFE, atau PCE yang cocok dengan “{query.trim()}”.
            </div>
          )}
        </section>
      )}
    </div>
  );
}
