import React, { useRef, useState } from "react";
import { Icon } from "./Icons.jsx";
import { maxReferenceFileSize, maxReferenceFiles, maxReferenceSize } from "../shared/referenceLimits.js";

export function referenceForm(files, record) {
  const form = new FormData();
  if (record) form.append("record", JSON.stringify(record));
  for (const entry of files) {
    const file = entry.file ?? entry;
    const path = entry.path ?? (file.webkitRelativePath || file.name);
    form.append("files", file);
    form.append("paths", path);
  }
  return form;
}

export function folderUrl(value) {
  try {
    const url = new URL(value);
    return ["https:", "http:"].includes(url.protocol) ? url.href : null;
  } catch {
    return null;
  }
}

function formatSize(bytes) {
  return bytes >= 1024 * 1024 ? `${(bytes / (1024 * 1024)).toFixed(1)} MB` : `${Math.ceil(bytes / 1024)} KB`;
}

const excelExtensions = /\.(xlsx|xls|xlsm|csv)$/i;

export function ReferencePicker({ files, onChange, disabled, existing = [], fileLabel = "Pilih file", folderLabel = "Pilih folder", folderFirst = false, variant, allowFolder = true, accept, maxFileSize = maxReferenceFileSize, excelOnly = false }) {
  const filePicker = useRef(null);
  const folderPicker = useRef(null);
  const [error, setError] = useState("");
  const [dragging, setDragging] = useState(false);

  function add(selected) {
    if (excelOnly && selected.some((file) => !excelExtensions.test(file.name))) {
      setError("Format file harus Excel (.xlsx, .xls, .xlsm, .csv).");
      return;
    }
    if (selected.some((file) => file.size > maxFileSize)) {
      const limitMb = (maxFileSize / (1024 * 1024)).toString().replace(".", ",");
      setError(`Ukuran maksimal setiap file adalah ${limitMb} MB.`);
      return;
    }
    const paths = new Map([...files, ...selected].map((file) => [file.webkitRelativePath || file.name, file]));
    const next = [...paths.values()];
    const totalSize = next.reduce((sum, file) => sum + file.size, 0) +
      existing.reduce((sum, file) => sum + file.size, 0);
    if (next.length + existing.length > maxReferenceFiles || totalSize > maxReferenceSize) {
      setError("Batas per RFE adalah 100 file dan 40 MB total.");
      return;
    }
    setError("");
    onChange(next);
  }

  function choose(event) {
    const selected = Array.from(event.target.files);
    event.target.value = "";
    add(selected);
  }

  const fileButton = <button key="file" type="button" className="secondary" disabled={disabled} onClick={() => filePicker.current.click()}><Icon name="upload" size={15} /> {fileLabel}</button>;
  const folderButton = allowFolder ? <button key="folder" type="button" className="secondary" disabled={disabled} onClick={() => folderPicker.current.click()}><Icon name="folder" size={15} /> {folderLabel}</button> : null;
  const buttons = (folderFirst ? [folderButton, fileButton] : [fileButton, folderButton]).filter(Boolean);
  const totalSize = files.reduce((sum, file) => sum + file.size, 0);

  return (
    <div className={variant === "dropzone" ? "reference-picker reference-picker-dropzone" : variant === "compact" ? "reference-picker reference-picker-compact" : "reference-picker"}>
      {variant === "dropzone" ? (
        <div className="dropzone" data-dragging={dragging || undefined}
          onDragOver={(event) => { event.preventDefault(); if (!disabled) setDragging(true); }}
          onDragLeave={() => setDragging(false)}
          onDrop={(event) => {
            event.preventDefault();
            setDragging(false);
            if (!disabled) add(Array.from(event.dataTransfer.files).filter((file) => file.size > 0 || file.type));
          }}>
          <span className="dropzone-icon"><Icon name="upload" size={22} /></span>
          <strong>Tarik &amp; lepas file di sini</strong>
          <span className="muted">atau pilih dari komputer kamu</span>
          <div className="toolbar">{buttons}</div>
          <small className="muted">Maks. 100 file · 8 MB per file · 40 MB total</small>
        </div>
      ) : variant === "compact" ? (
        <div className="ref-compact-wrap">
          <span className="ref-compact-label">Referensi produk <em>(opsional · Excel, maks. 1,5 MB/file)</em></span>
          <div className="ref-compact-bar" data-dragging={dragging || undefined}
            onDragOver={(event) => { event.preventDefault(); if (!disabled) setDragging(true); }}
            onDragLeave={() => setDragging(false)}
            onDrop={(event) => {
              event.preventDefault();
              setDragging(false);
              if (!disabled) add(Array.from(event.dataTransfer.files).filter((file) => file.size > 0 || file.type));
            }}>
            <span className="muted">Tarik file Excel ke sini atau</span>
            <div className="toolbar">{buttons}</div>
          </div>
        </div>
      ) : (
        <>
          <div className="toolbar">{buttons}</div>
          <p className="muted">{excelOnly ? `Format Excel (.xlsx, .xls, .csv) · maks. ${(maxFileSize / (1024 * 1024)).toString().replace(".", ",")} MB per file` : "Maks. 100 file per RFE · 8 MB per file · 40 MB total"}</p>
        </>
      )}
      <input hidden type="file" multiple accept={accept} aria-label={fileLabel} ref={filePicker} onChange={choose} onCancel={(event) => event.stopPropagation()} />
      {allowFolder && <input hidden type="file" multiple webkitdirectory="" aria-label={folderLabel} ref={folderPicker} onChange={choose} onCancel={(event) => event.stopPropagation()} />}
      {error && <p className="error" role="alert">{error}</p>}
      {files.length > 0 && (
        <>
          {variant === "dropzone" && <div className="reference-list-head"><span>{files.length} file dipilih</span><span className="muted">{formatSize(totalSize)}</span></div>}
          <ul className="reference-list" aria-label="File siap diunggah">
            {files.map((file, index) => (
              <li key={file.webkitRelativePath || file.name}>
                <span>{file.webkitRelativePath || file.name}<small>{formatSize(file.size)}</small></span>
                <button type="button" className="secondary" disabled={disabled} onClick={() => {
                  onChange(files.filter((_, position) => position !== index));
                  setError("");
                }}>Lepas</button>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

export function SavedReferences({ record, onUpload, saving, title = "Referensi RFE", fileLabel, folderLabel, folderFirst, readOnly = false, allowFolder = true, excelOnly = false, accept, maxFileSize }) {
  const [files, setFiles] = useState([]);
  const existing = record.references ?? [];
  if (readOnly && existing.length === 0) return null;
  return (
    <section className="detail-section reference-section" aria-label={title}>
      <h3><Icon name="paperclip" size={16} /> {title}</h3>
      {existing.length > 0 && (
        <ul className="reference-list" aria-label="File tersimpan">
          {existing.map((file) => (
            <li key={file.id}>
              <span>{file.path}<small>{formatSize(file.size)}</small></span>
              <a href={`/api/rfes/${encodeURIComponent(record.number)}/references/${file.id}`} download className="ref-download"><Icon name="download" size={14} /> Unduh</a>
            </li>
          ))}
        </ul>
      )}
      {!readOnly && <ReferencePicker files={files} onChange={setFiles} disabled={saving} existing={existing} fileLabel={fileLabel} folderLabel={folderLabel} folderFirst={folderFirst} allowFolder={allowFolder} excelOnly={excelOnly} accept={accept} maxFileSize={maxFileSize} />}
      {!readOnly && files.length > 0 && <button type="button" className="primary" disabled={saving} onClick={() => onUpload(files)}>{saving ? "Mengunggah..." : "Simpan lampiran"}</button>}
    </section>
  );
}
