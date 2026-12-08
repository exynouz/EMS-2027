import React, { useState, useEffect } from "react";
import { Icon } from "./Icons.jsx";
import { BrandMark } from "./BrandMark.jsx";
import { openStatuses, itemDone, itemPce } from "./rfe.js";
import { api } from "./api.js";
import { RfeForm } from "./RfeForm.jsx";
import { RfeDetail, PcePickerModal } from "./RfeDetail.jsx";
import { Login, LoginBackdrop, PasswordForm, FirstLoginPassword } from "./AccountForms.jsx";
import { RfeList } from "./RfeList.jsx";
import { OutstandingBoard } from "./OutstandingBoard.jsx";
import { referenceForm } from "./References.jsx";
import { SettingsPage } from "./SettingsPage.jsx";
import { ActivityHistory } from "./ActivityHistory.jsx";
import { Notifications } from "./Notifications.jsx";
import { Monitoring } from "./Monitoring.jsx";
import { GlobalSearch } from "./GlobalSearch.jsx";
import { sanitizePermissions } from "../shared/permissions.js";
import { Dashboard } from "./Dashboard.jsx";

const pages = ["Dashboard", "Outstanding", "RFE Management", "PCE Record", "Quotation & PO", "Activity History", "Monitoring", "Role Setting"];
const pageIcons = ["dashboard", "clock", "file", "calculator", "quote", "clock", "trend", "settings"];
const subtitles = {
  Dashboard: "Pantau request, estimasi, dan quotation dari satu tempat.",
  "RFE Management": "Buat request dan kelola kebutuhan pelanggan.",
  "PCE Record": "Kelola daftar PCE, progres estimasi, dan harga setiap item.",
  "Quotation & PO": "Kelola penawaran dan purchase order dari estimasi yang selesai.",
  Monitoring: "Pantau tindak lanjut penawaran dari quotation DONE sampai hasil penjualan.",
  Outstanding: "Task Lists of Cost Estimation request (status OUTSTANDING).",
  "Role Setting": "Kelola akun pengguna dan hak akses Marketing serta Estimator.",
  "Activity History": "Telusuri aktivitas RFE, PCE, quotation, dan pembukaan kembali oleh Admin.",
};

export function ThemeSwitch({ theme, setTheme }) {
  const options = [["light", "sun", "Terang"], ["dark", "moon", "Gelap"], ["system", "monitor", "Ikuti sistem"]];
  return (
    <div className="theme-switch" role="radiogroup" aria-label="Tema tampilan">
      {options.map(([value, icon, label]) => (
        <button key={value} type="button" role="radio" aria-checked={theme === value} title={label} aria-label={label} onClick={() => setTheme(value)}>
          <Icon name={icon} size={15} />
        </button>
      ))}
    </div>
  );
}

export function App() {
  const [user, setUser] = useState(null), [loading, setLoading] = useState(true), [error, setError] = useState(""), [saving, setSaving] = useState(false);
  const [data, setData] = useState([]), [page, setPage] = useState(pages[0]), [modal, setModal] = useState(null);
  const [theme, setTheme] = useState(() => localStorage.getItem("ems-theme") || "light");
  const [collapsed, setCollapsed] = useState(false);
  useEffect(() => {
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const apply = () => { document.documentElement.dataset.theme = theme === "system" ? (media.matches ? "dark" : "light") : theme; };
    apply(); localStorage.setItem("ems-theme", theme);
    media.addEventListener("change", apply);
    return () => media.removeEventListener("change", apply);
  }, [theme]);
  const themeControl = <ThemeSwitch theme={theme} setTheme={setTheme} />;
  async function load() {
    const records = await api("/rfes");
    setData(records);
    return records;
  }
  useEffect(() => {
    api("/me").then(async (u) => {
      setUser(u);
      if (!u.mustChangePassword) await load();
    }).catch((err) => {
      if (err.message !== "Silakan login kembali.") setError(err.message);
    }).finally(() => setLoading(false));
  }, []);
  async function login(u) {
    setLoading(true);
    setUser(u);
    setPage(pages[0]);
    setModal(null);
    setError("");
    try {
      if (!u.mustChangePassword) await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }
  async function saveRequest(endpoint, method, body) {
    if (saving) return;
    setSaving(true);
    setError("");
    try {
      await api(endpoint, { method, body });
      setModal(null);
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }
  if (loading) return <div className="boot-screen" role="status">Memuat EMS…</div>;
  if (!user) return <><div className="login-theme">{themeControl}</div><Login onLogin={login} /></>;
  const rows = data.filter((r) => (page !== "Quotation & PO" || r.estimate?.done || Boolean(r.quote?.number)) && (page !== "Outstanding" || r.status === "OUTSTANDING"));
  async function logout() {
    try {
      await api("/logout", { method: "POST" });
      setUser(null);
      setData([]);
      setModal(null);
    } catch (err) {
      setError(err.message);
    }
  }
  if (user.mustChangePassword) {
    return (
      <>
        <div className="login-theme">{themeControl}</div>
        <FirstLoginPassword
          user={user}
          onLogout={logout}
          onComplete={async () => {
            const me = await api("/me");
            setUser(me);
            await load();
          }}
        />
      </>
    );
  }

  const role = user.role || (user.accountRole === "Marketing" ? "MARKETING" : user.accountRole === "Estimator" ? "ESTIMATOR" : "ADMIN");
  const isAdmin = role === "ADMIN";
  const perms = user.permissions || sanitizePermissions(role);
  const canManageRfe = perms.rfeCreate || perms.rfeEdit || perms.rfeDelete;
  const canManagePce = perms.pceCreate || perms.pceEdit || perms.pceDelete;
  const canManageQuote = perms.quoteEdit;
  const pageVisibility = {
    Dashboard: true,
    "RFE Management": perms.rfeView,
    "PCE Record": perms.pceView,
    "Quotation & PO": perms.quoteView,
    Monitoring: perms.monitoringView,
    Outstanding: perms.outstandingView,
    "Role Setting": isAdmin,
    "Activity History": isAdmin,
  };
  const visiblePages = pages.filter((name) => pageVisibility[name]);
  const activePage = visiblePages.includes(page) ? page : "Dashboard";

  const isEstimating = modal?.estimate ?? activePage === "PCE Record";
  const selectedRequest = modal && modal.mode !== "edit" ? data.find((request) => request.number === modal.groupNumber) : null;
  const editRequest = modal?.mode === "edit" && perms.rfeEdit ? data.find((request) => request.number === modal.groupNumber) : null;
  const closeModal = () => {
    setModal(null);
    setError("");
  };
  const username = user.username || "Admin";
  const allItems = data.flatMap((r) => r.items.map((item) => ({ r, item })));
  const outstanding = allItems.filter(({ r }) => r.status === "OUTSTANDING").length;

  const ListView = activePage === "Outstanding" ? OutstandingBoard : RfeList;

  return (
    <div className="app-shell">
      <div className="aurora" aria-hidden="true" />
      <LoginBackdrop />
      <aside className={`sidebar ${collapsed ? "collapsed" : ""}`}>
        <div className="brand">
          <BrandMark />
          <div className="brand-text"><strong>EMS<span>2027</span></strong><small>Estimation Management</small></div>
          <button type="button" className="collapse-control icon-button"
            aria-label={collapsed ? "Buka sidebar" : "Ringkas sidebar"}
            title={collapsed ? "Buka sidebar" : "Ringkas sidebar"}
            aria-expanded={!collapsed} aria-controls="workspace-navigation"
            onClick={() => setCollapsed(!collapsed)}>
            <Icon name={collapsed ? "chevron" : "chevronLeft"} size={16} />
          </button>
        </div>
        <div className="nav-caption">Menu</div>
        <nav id="workspace-navigation" aria-label="Workspace">
          {visiblePages.map((name) => {
            const index = pages.indexOf(name);
            return (
              <button key={name} title={name} aria-label={name} className={name === activePage ? "active" : ""} aria-current={name === activePage ? "page" : undefined} onClick={() => { setPage(name); closeModal(); }}>
                <span className="nav-icon"><Icon name={pageIcons[index]} size={18} /></span>
                <span className="nav-label">{name}</span>
                {name === "Outstanding" && outstanding > 0 && <span className="nav-badge">{outstanding}</span>}
              </button>
            );
          })}
        </nav>
        <div className="sidebar-footer">
          <span className="avatar">{username.slice(0, 1).toUpperCase()}</span>
          <div className="sidebar-user"><strong>{username}</strong><small><span className="online-dot" /> {user.accountRole || "Online"}</small></div>
          <button type="button" className="sidebar-logout" aria-label="Logout" title="Logout" onClick={logout}><Icon name="logout" size={18} /></button>
        </div>
      </aside>
      <main className="workspace">
        <header className="page-heading">
          <div>
            <div className="breadcrumb">Workspace <Icon name="chevron" size={12} /> <span>{activePage}</span></div>
            <h1>{activePage}</h1>
            <p>{subtitles[activePage]}</p>
          </div>
          <div className="page-actions">
            <GlobalSearch data={data} perms={perms} activePage={activePage} onSelect={(targetModal) => { setError(""); setModal(targetModal); }} />
            {themeControl}
            <Notifications user={user} onChanged={load} refreshKey={data} onOpen={async (notification) => {
              setError("");
              try {
                const records = await load();
                if (!records.some(record => record.number === notification.rfe_number)) throw Error("RFE pada notifikasi ini sudah tidak tersedia.");
                setModal({ groupNumber: notification.rfe_number, estimate: ["RFE_NEW", "PCE_DUE", "PCE_OVERDUE"].includes(notification.kind), revisionRequest: notification.kind === "REVISION" ? notification : undefined });
              } catch (err) { setError(err.message); }
            }} />
            {activePage === "RFE Management" && perms.rfeCreate && <button className="primary" onClick={() => setModal("new")}><Icon name="plus" size={17} strokeWidth={2.2} /> Buat RFE</button>}
            {activePage === "PCE Record" && perms.pceCreate && <button className="primary" onClick={() => setModal("new-pce")}><Icon name="plus" size={17} strokeWidth={2.2} /> Buat PCE</button>}
            <details className="account-menu">
              <summary aria-label="Menu akun"><span className="avatar">{username.slice(0, 1).toUpperCase()}</span></summary>
              <div className="account-options" onClick={(event) => {
                if (event.target.closest("button")) event.currentTarget.parentElement.open = false;
              }}>
                <div className="account-head"><strong>{username}</strong><small>{user.accountRole || "Pengguna"}</small></div>
                <button onClick={() => setModal("password")}><Icon name="key" size={16} /> Ganti password</button>
                <button className="danger-text" onClick={logout}><Icon name="logout" size={16} /> Keluar</button>
              </div>
            </details>
          </div>
        </header>
        {error && !modal && <div className="error" role="alert">{error}</div>}
        {activePage === "Monitoring" && perms.monitoringView ? <Monitoring perms={perms} /> : activePage === "Activity History" && isAdmin ? <ActivityHistory /> : activePage === "Role Setting" && isAdmin ? (
          <SettingsPage currentUser={user} />
        ) : (
          <>
            {activePage === "Dashboard" && <Dashboard data={data} navigate={(target) => { if (visiblePages.includes(target)) setPage(target); }} username={username} perms={perms} onCreate={() => setModal("new")} onDetail={(groupNumber) => setModal({ groupNumber, itemId: null })} />}
            <ListView onViewAll={() => { if (visiblePages.includes("RFE Management")) setPage("RFE Management"); }} key={activePage} rows={rows} page={activePage} saving={saving}
              perms={perms}
              onDetail={(groupNumber, itemId) => {
                if (activePage === "Outstanding") {
                  const row = data.find((x) => x.number === groupNumber);
                  const item = row?.items.find((i) => i.id === itemId);
                  const pceDone = item ? (itemDone(row, item) && Boolean(itemPce(row, item))) : Boolean(row?.estimate?.done);
                  const openEstimate = !pceDone
                    ? (perms.pceView || perms.pceCreate || perms.pceEdit)
                    : (!row?.quote?.number && (perms.pceEdit || perms.pceCreate) && !perms.quoteEdit);
                  setModal({ groupNumber, itemId, estimate: openEstimate });
                  return;
                }
                setModal({ groupNumber, itemId });
              }}
              onEdit={(groupNumber, itemId) => {
                setError("");
                setModal(isEstimating ? { groupNumber, itemId } : { mode: "edit", groupNumber, itemId });
              }}
              onDelete={(groupNumber, itemId) => saveRequest(
                isEstimating
                  ? "/rfes/" + encodeURIComponent(groupNumber) + "/pce/" + itemId
                  : "/rfes/" + encodeURIComponent(groupNumber),
                "DELETE"
              )} />
          </>
        )}
      </main>
      {modal === "password" && <PasswordForm user={user} close={closeModal} />}
      {modal === "new" && perms.rfeCreate && <RfeForm data={data} close={closeModal} error={error} saving={saving} save={(request, files) => saveRequest("/rfes", "POST", files.length ? referenceForm(files, request) : JSON.stringify(request))} />}
      {modal === "new-pce" && perms.pceCreate && <PcePickerModal data={data} close={closeModal} onSelect={(groupNumber, itemId) => { setError(""); setModal({ groupNumber, itemId }); }} />}
      {editRequest && <RfeForm data={data} initial={editRequest} initialItemId={modal.itemId} close={closeModal} error={error} saving={saving} save={(request, files) => saveRequest("/rfes/" + encodeURIComponent(editRequest.number), "PATCH", files.length ? referenceForm(files, request) : JSON.stringify(request))} />}
      {selectedRequest && <RfeDetail r={selectedRequest} selectedItemId={modal.itemId} isEstimating={isEstimating} showRfeActions={activePage !== "Quotation & PO"} canRequestRevision={["MARKETING", "ESTIMATOR"].includes(role)} onRequestRevision={(reason) => saveRequest("/rfes/" + encodeURIComponent(selectedRequest.number) + "/revision-requests", "POST", JSON.stringify({ reason }))} revisionRequest={modal.revisionRequest} onReviewRevision={isAdmin ? (decision) => saveRequest("/revision-requests/" + modal.revisionRequest.id + "/decision", "POST", JSON.stringify({ decision })) : undefined} canReopen={isAdmin} onReopen={(reason) => saveRequest("/rfes/" + encodeURIComponent(selectedRequest.number) + "/reopen", "POST", JSON.stringify({ reason }))} perms={perms} data={data} close={closeModal} error={error} saving={saving} save={(updates) => saveRequest("/rfes/" + encodeURIComponent(selectedRequest.number), "PUT", JSON.stringify(updates))} uploadReferences={(files) => saveRequest("/rfes/" + encodeURIComponent(selectedRequest.number) + "/references", "POST", referenceForm(files))} onEdit={() => { setError(""); setModal({ mode: "edit", groupNumber: selectedRequest.number, itemId: modal.itemId }); }} onDelete={() => saveRequest("/rfes/" + encodeURIComponent(selectedRequest.number), "DELETE")} onDeletePce={(itemIds) => saveRequest("/rfes/" + encodeURIComponent(selectedRequest.number) + "/pce/" + itemIds, "DELETE")} />}
    </div>
  );
}
