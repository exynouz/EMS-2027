import React, { useEffect, useId, useRef } from "react";
import { Icon } from "./Icons.jsx";

export function Fields({ spec, value, onChange }) {
  return (
    <div className="fields">
      {spec.map(([key, label, type = "text", required = true, min = 0, max]) => (
        <label key={key}>
          {label}
          <input type={type} required={required} min={type === "number" ? min : undefined}
            max={max} step={type === "number" ? "any" : undefined} value={value[key] ?? ""}
            onChange={(event) => onChange({
              ...value,
              [key]: type === "number" ? event.target.valueAsNumber || 0 : event.target.value,
            })}
          />
        </label>
      ))}
    </div>
  );
}

export function Modal({ title, description, children, close, error, saving = false, size, footer }) {
  const dialog = useRef(null);
  const titleId = useId();

  useEffect(() => {
    const element = dialog.current;
    element.showModal();
    return () => element.close();
  }, []);

  return (
    <dialog ref={dialog} className={size ? `modal modal-${size}` : "modal"} aria-labelledby={titleId} onCancel={(event) => {
      if (event.target !== dialog.current) return;
      event.preventDefault();
      if (!saving) close();
    }}>
      <div className="modal-heading">
        <div><h2 id={titleId}>{title}</h2>{description && <p>{description}</p>}</div>
        <button type="button" aria-label="Tutup dialog" className="icon-button close" disabled={saving} onClick={close}><Icon name="x" size={18} /></button>
      </div>
      <div className="modal-body" aria-busy={saving}>
        {error && <p className="error" role="alert">{error}</p>}
        {children}
      </div>
      {footer && <div className="modal-footer">{footer}</div>}
    </dialog>
  );
}
