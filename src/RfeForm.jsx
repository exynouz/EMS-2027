import React, { useId, useState } from "react";
import { today, estimationStatuses } from "./rfe.js";
import { Modal } from "./FormControls.jsx";
import { ReferencePicker } from "./References.jsx";
import { Icon } from "./Icons.jsx";
import { productRequestNumber } from "../shared/rfeNumber.js";
import { marketingOptions } from "./marketingOptions.js";

function uniqueOptions(values) {
  const seen = new Set();
  return values.map((value) => String(value ?? "").trim()).filter((value) => {
    const key = value.toLocaleLowerCase("id-ID");
    if (!value || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

const blankProduct = () => ({
  product: "", description: "", dimensions: "", material: "", qty: 1, uom: "PCS",
  support: "", part: "", pressure: "", price: 0, discount: 0,
});

// [key, label, type, required, min, placeholder, span]
const itemFields = [
  ["product", "Produk", "text", true, 0, "Nama produk"],
  ["description", "Deskripsi", "text", true, 0, "Deskripsi singkat produk", 2],
  ["dimensions", "Dimensi", "text", true, 0, "mis. 120 x 80 x 40 mm"],
  ["material", "Material", "text", true, 0, "mis. SS304"],
  ["part", "Part Number", "text", false, 0, "Opsional"],
  ["pressure", "Pressure rating", "text", false, 0, "Opsional"],
  ["qty", "Quantity", "number", true, 0.001, "1"],
  ["uom", "UoM", "text", true, 0, "PCS"],
  ["support", "Catatan drawing / foto / sample", "text", false, 0, "Opsional"],
];

const steps = [
  { label: "Data RFE", hint: "Pelanggan & Marketing", title: "Informasi request", text: "Isi identitas request dan kontak pelanggan." },
  { label: "Produk & Referensi", hint: "Spesifikasi & lampiran", title: "Detail produk & referensi", text: "Lengkapi spesifikasi dan unggah referensi Excel untuk tiap produk." },
];
const maxProducts = 200;

function incompleteProduct(item) {
  return itemFields.some(([key, , type, required, min]) => (
    required && (type === "number" ? !Number.isFinite(item[key]) || item[key] < min : !String(item[key] ?? "").trim())
  ));
}

function Field({ label, value, onChange, type = "text", required = true, min, placeholder, span, className, disabled, options }) {
  const listId = useId();
  return (
    <label className={span ? `rfe-field span-${span}` : "rfe-field"}>
      <span>{label}{required ? <i aria-hidden="true"> *</i> : <em> (opsional)</em>}</span>
      <input type={type} required={required} disabled={disabled} placeholder={placeholder} className={className}
        min={type === "number" ? min : undefined} step={type === "number" ? "any" : undefined}
        value={value ?? ""} list={options ? listId : undefined} autoComplete={options ? "off" : undefined}
        onChange={(event) => onChange(type === "number" ? event.target.valueAsNumber || 0 : event.target.value)} />
      {options && <datalist id={listId}>{options.map((option) => <option key={option} value={option} />)}</datalist>}
    </label>
  );
}

function Card({ icon, title, hint, children, actions, cols }) {
  return (
    <section className="rfe-card">
      <header>
        <span className="rfe-card-icon"><Icon name={icon} size={15} /></span>
        <div><h4>{title}</h4>{hint && <p>{hint}</p>}</div>
        {actions && <div className="rfe-card-actions">{actions}</div>}
      </header>
      <div className={cols ? `rfe-card-grid cols-${cols}` : "rfe-card-grid"}>{children}</div>
    </section>
  );
}

export function RfeForm({ data, initial, initialItemId, save, close, error, saving }) {
  const isEdit = Boolean(initial);
  const [filesByItem, setFilesByItem] = useState(() => (initial ? initial.items.map(() => []) : [[]]));
  const [step, setStep] = useState(0);
  const [openIndex, setOpenIndex] = useState(() => {
    if (!initial || !initialItemId) return 0;
    const idx = initial.items.findIndex((i) => i.id === initialItemId);
    return idx >= 0 ? idx : 0;
  });
  const [validationError, setValidationError] = useState("");
  const [record, setRecord] = useState(() => {
    if (initial) {
      return {
        number: initial.number,
        date: initial.date,
        purchaser: initial.purchaser || "PUR01",
        client: initial.client || "",
        address: initial.address || "",
        pic: initial.pic || "",
        contact: initial.contact || "",
        requestor: initial.requestor || "",
        status: initial.status || "OUTSTANDING",
        items: initial.items.map((i) => ({ ...blankProduct(), ...i })),
      };
    }
    const highest = data.reduce((max, request) => Math.max(max, Number(request.number.slice(4)) || 0), 0);
    return {
      number: "RFE-" + String(highest + 1).padStart(6, "0"),
      date: today(), purchaser: "PUR01", items: [blankProduct()], status: "OUTSTANDING",
    };
  });

  const set = (key) => (value) => setRecord({ ...record, [key]: value });
  const clientOptions = uniqueOptions(data.map((row) => row.client));
  const requestorOptions = uniqueOptions(data.map((row) => row.requestor));
  const purchaserOptions = uniqueOptions(data.map((row) => row.purchaser));
  // Show this client's locations first, followed by other previously used addresses.
  const addressOptions = uniqueOptions([
    ...data.filter((row) => row.client?.trim().toLocaleLowerCase("id-ID") === record.client?.trim().toLocaleLowerCase("id-ID")).map((row) => row.address),
    ...data.map((row) => row.address),
  ]);
  const marketers = uniqueOptions([...data.map((row) => row.pic), ...marketingOptions]);
  const setItemField = (rowIndex, key, value) => setRecord({
    ...record,
    items: record.items.map((item, idx) => idx === rowIndex ? { ...item, [key]: value } : item),
  });

  function selectStep(nextStep) {
    setValidationError("");
    setStep(nextStep);
  }

  function submit(event) {
    event.preventDefault();
    const missingHeaders = [["client", "Client"], ["pic", "Marketing"], ["requestor", "RFE Requestor"], ["purchaser", "Purchaser"]]
      .filter(([key]) => !String(record[key] ?? "").trim()).map(([, label]) => label);
    if (missingHeaders.length || !/^\d{4}-\d{2}-\d{2}$/.test(record.date || "") || !estimationStatuses.includes(record.status)) {
      setStep(0);
      setValidationError(missingHeaders.length ? `Lengkapi ${missingHeaders.join(", ")} pada Data RFE.` : "Periksa tanggal dan status pada Data RFE.");
      return;
    }
    if (step === 0 && !isEdit && (!/^RFE-\d{6}$/.test(record.number) || data.some((row) => row.number === record.number))) {
      setValidationError("Masukkan nomor RFE induk dengan enam digit yang belum digunakan.");
      return;
    }
    if (step === 1) {
      const invalidIndex = record.items.findIndex(incompleteProduct);
      if (invalidIndex !== -1) {
        setOpenIndex(invalidIndex);
        setValidationError(`Lengkapi data produk ${productRequestNumber(record.number, invalidIndex)}.`);
        return;
      }
      const allFiles = record.items.flatMap((_, index) => {
        const list = filesByItem[index] || [];
        const prefix = record.items.length > 1 ? `${productRequestNumber(record.number, index)}/` : "";
        return list.map((file) => ({ file, path: `${prefix}${file.webkitRelativePath || file.name}` }));
      });
      save(record, allFiles);
      return;
    }
    selectStep(step + 1);
  }

  function addProduct() {
    const nextIndex = record.items.length;
    setRecord({ ...record, items: [...record.items, blankProduct()] });
    setFilesByItem([...filesByItem, []]);
    setOpenIndex(nextIndex);
    setValidationError("");
  }

  function removeProduct(rowIndex) {
    const items = record.items.filter((_, index) => index !== rowIndex);
    setRecord({ ...record, items });
    setFilesByItem(filesByItem.filter((_, index) => index !== rowIndex));
    setOpenIndex((prev) => (prev === rowIndex ? Math.min(rowIndex, items.length - 1) : prev > rowIndex ? prev - 1 : prev));
    setValidationError("");
  }

  return (
    <Modal size="rfe" title={isEdit ? `Edit RFE ${record.number}` : "Buat RFE baru"} description={`${steps[step].text} · ${record.number}`} close={close} error={error} saving={saving}>
      <ol className="rfe-stepper" aria-label="Langkah pembuatan RFE">
        {steps.map((item, index) => (
          <li key={item.label} aria-current={index === step ? "step" : undefined} data-done={index < step || undefined}>
            <button type="button" disabled={saving || (!isEdit && index >= step) || (isEdit && index === step)} onClick={() => selectStep(index)}>
              <span className="step-num">{index < step ? <Icon name="check" size={14} strokeWidth={2.6} /> : index + 1}</span>
              <span><b>{item.label}</b><small>{item.hint}</small></span>
            </button>
          </li>
        ))}
      </ol>

      <form className="rfe-wizard" onSubmit={submit}>
        {step === 1 && (
          <div className="rfe-acc-toolbar">
            <span><b>{record.items.length} produk</b> dalam {record.number}</span>
            <button type="button" className="secondary" disabled={saving || record.items.length >= maxProducts} onClick={addProduct}>
              <Icon name="plus" size={14} /> Tambah produk
            </button>
          </div>
        )}
        <div className="rfe-wizard-body">
          {validationError && <p className="error" role="alert">{validationError}</p>}

          {step === 0 && <div className="rfe-step-cards">
            <Card icon="file" title="Identitas request" cols={4}>
              <Field label="Nomor RFE induk" value={record.number} onChange={set("number")} placeholder="RFE-000001" className="mono" disabled={isEdit} />
              <Field label="Tanggal RFE" type="date" value={record.date} onChange={set("date")} />
              <Field label="Purchaser" value={record.purchaser} onChange={set("purchaser")} placeholder="PUR01" options={purchaserOptions} />
              <label className="rfe-field">
                <span>Status of Estimation<i aria-hidden="true"> *</i></span>
                <select value={record.status} onChange={(event) => set("status")(event.target.value)}>
                  {estimationStatuses.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              </label>
            </Card>
            <Card icon="dashboard" title="Pelanggan & lokasi">
              <Field label="Client" value={record.client} onChange={set("client")} placeholder="Pilih client sebelumnya atau ketik nama baru" options={clientOptions} />
              <Field label="Alamat / site" required={false} value={record.address} onChange={set("address")} placeholder="Pilih alamat sebelumnya atau ketik alamat baru" span={2} options={addressOptions} />
            </Card>
            <Card icon="user" title="Penanggung jawab" cols={2}>
              <Field label="Marketing" value={record.pic} onChange={set("pic")} placeholder="Pilih atau ketik nama Marketing" options={marketers} />
              <Field label="RFE Requestor" value={record.requestor} onChange={set("requestor")} placeholder="Pilih atau ketik nama requestor" options={requestorOptions} />
            </Card>
          </div>}

          {step === 1 && (
            <div className="rfe-acc-list">
              {record.items.map((item, index) => {
                const isOpen = openIndex === index;
                const code = productRequestNumber(record.number, index);
                const incomplete = incompleteProduct(item);
                const currentFiles = filesByItem[index] || [];
                const otherFiles = filesByItem.flatMap((list, idx) => idx === index ? [] : list);
                const existingRefs = [...(initial?.references || []), ...otherFiles];

                return (
                  <section key={index} className="rfe-acc-item" data-open={isOpen || undefined} data-incomplete={incomplete || undefined}>
                    <div className="rfe-acc-head">
                      <button type="button" className="rfe-acc-toggle" aria-expanded={isOpen} onClick={() => {
                        setOpenIndex(isOpen && record.items.length > 1 ? -1 : index);
                        setValidationError("");
                      }}>
                        <i className="dot" />
                        <span className="mono rfe-acc-code">{code}</span>
                        <strong className="rfe-acc-name">{item.product?.trim() || "Produk baru"}</strong>
                        <span className="job-tag">{item.qty || 0} {item.uom || "PCS"}</span>
                        {currentFiles.length > 0 && (
                          <span className="tab-ref-count"><Icon name="paperclip" size={11} /> {currentFiles.length} file</span>
                        )}
                        <span className="rfe-acc-chevron"><Icon name="chevron" size={16} /></span>
                      </button>
                      {record.items.length > 1 && (
                        <button type="button" className="rfe-acc-del" disabled={saving} title={`Hapus ${code}`} aria-label={`Hapus ${code}`} onClick={() => removeProduct(index)}>
                          <Icon name="trash" size={14} />
                        </button>
                      )}
                    </div>

                    {isOpen && (
                      <div className="rfe-card-grid rfe-acc-body">
                        {itemFields.map(([key, label, type, required, min, placeholder, span]) => (
                          <Field key={key} label={label} type={type} required={required} min={min} placeholder={placeholder} span={span}
                            value={item[key]} onChange={(val) => setItemField(index, key, val)} />
                        ))}
                        <div className="rfe-product-ref span-2">
                          <ReferencePicker
                            variant="compact"
                            allowFolder={false}
                            excelOnly
                            accept=".xlsx,.xls,.xlsm,.csv"
                            maxFileSize={1.5 * 1024 * 1024}
                            files={currentFiles}
                            existing={existingRefs}
                            disabled={saving}
                            onChange={(next) => setFilesByItem(filesByItem.map((list, idx) => idx === index ? next : list))}
                          />
                        </div>
                      </div>
                    )}
                  </section>
                );
              })}
            </div>
          )}
        </div>

        <div className="rfe-step-actions">
          <button type="button" className="secondary" disabled={saving} onClick={() => step ? selectStep(step - 1) : close()}>
            {step ? <><Icon name="chevronLeft" size={15} /> Kembali</> : "Batal"}
          </button>
          <span className="rfe-step-count">Langkah {step + 1} dari {steps.length}</span>
          <button className="primary" disabled={saving}>
            {step === steps.length - 1 ? (saving ? "Menyimpan..." : <><Icon name="check" size={15} /> {isEdit ? "Simpan perubahan" : "Simpan RFE"}</>) : <>Lanjut <Icon name="chevron" size={15} /></>}
          </button>
        </div>
      </form>
    </Modal>
  );
}
