import React, { useEffect, useState } from "react";
import { api } from "./api.js";
import { Icon } from "./Icons.jsx";
import { Modal } from "./FormControls.jsx";
import { defaultRolePermissions, permissionGroups, sanitizePermissions } from "../shared/permissions.js";

export function SettingsPage({ currentUser }) {
  const [users, setUsers] = useState([]);
  const [roles, setRoles] = useState(() => ({
    ADMIN: sanitizePermissions("ADMIN"),
    MARKETING: sanitizePermissions("MARKETING"),
    ESTIMATOR: sanitizePermissions("ESTIMATOR"),
  }));
  const [savedRoles, setSavedRoles] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savingRoles, setSavingRoles] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [editTarget, setEditTarget] = useState(null);
  const [resetTarget, setResetTarget] = useState(null);
  const [form, setForm] = useState({ username: "", name: "", role: "MARKETING", password: "", mustChangePassword: true });
  const [editForm, setEditForm] = useState({ username: "", name: "", role: "MARKETING", password: "", mustChangePassword: true });
  const [resetPassword, setResetPassword] = useState("");
  const [resetConfirm, setResetConfirm] = useState("");
  const [resetMustChange, setResetMustChange] = useState(true);

  async function loadSettings() {
    setLoading(true);
    setError("");
    try {
      const [userList, roleMap] = await Promise.all([api("/users"), api("/roles")]);
      setUsers(userList);
      setRoles(roleMap);
      setSavedRoles(roleMap);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadSettings();
  }, []);

  const rolesDirty = savedRoles && JSON.stringify(roles) !== JSON.stringify(savedRoles);

  function togglePermission(roleKey, permKey) {
    setRoles((prev) => ({
      ...prev,
      [roleKey]: {
        ...prev[roleKey],
        [permKey]: !prev[roleKey]?.[permKey],
      },
    }));
  }

  async function saveRolePermissions() {
    if (savingRoles) return;
    setSavingRoles(true);
    setError("");
    setNotice("");
    try {
      await api("/roles/MARKETING", { method: "PUT", body: JSON.stringify({ permissions: roles.MARKETING }) });
      const latest = await api("/roles/ESTIMATOR", { method: "PUT", body: JSON.stringify({ permissions: roles.ESTIMATOR }) });
      setRoles(latest);
      setSavedRoles(latest);
      setNotice("Aturan hak akses role Marketing & Estimator berhasil diperbarui.");
    } catch (err) {
      setError(err.message);
    } finally {
      setSavingRoles(false);
    }
  }

  async function resetDefaultPermissions() {
    if (savingRoles) return;
    if (!window.confirm("Kembalikan seluruh rule Marketing dan Estimator ke aturan default?")) return;
    setSavingRoles(true);
    setError("");
    setNotice("");
    try {
      await api("/roles/MARKETING", { method: "PUT", body: JSON.stringify({ permissions: defaultRolePermissions.MARKETING }) });
      const latest = await api("/roles/ESTIMATOR", { method: "PUT", body: JSON.stringify({ permissions: defaultRolePermissions.ESTIMATOR }) });
      setRoles(latest);
      setSavedRoles(latest);
      setNotice("Aturan role dikembalikan ke pengaturan default.");
    } catch (err) {
      setError(err.message);
    } finally {
      setSavingRoles(false);
    }
  }

  async function changeUserRole(account, nextRole) {
    if (saving || account.role === nextRole) return;
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const updated = await api(`/users/${account.id}/role`, {
        method: "PATCH",
        body: JSON.stringify({ role: nextRole }),
      });
      setUsers((prev) => prev.map((item) => (item.id === account.id ? { ...item, role: updated.role, accountRole: updated.accountRole } : item)));
      setNotice(`Role akun ${account.username} diubah menjadi ${updated.accountRole}.`);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function createAccount(event) {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const created = await api("/users", {
        method: "POST",
        body: JSON.stringify(form),
      });
      setUsers((prev) => [...prev, created]);
      setCreateOpen(false);
      setForm({ username: "", name: "", role: "MARKETING", password: "", mustChangePassword: true });
      setNotice(`Akun ${created.username} (${created.accountRole}) berhasil ditambahkan.`);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function submitEdit(event) {
    event.preventDefault();
    if (saving || !editTarget) return;
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const updated = await api(`/users/${editTarget.id}`, {
        method: "PATCH",
        body: JSON.stringify(editForm),
      });
      setUsers((prev) => prev.map((item) => (item.id === editTarget.id ? updated : item)));
      setEditTarget(null);
      setEditForm({ username: "", name: "", role: "MARKETING", password: "", mustChangePassword: true });
      setNotice(`Akun ${updated.username} (${updated.accountRole}) berhasil diperbarui.`);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function submitReset(event) {
    event.preventDefault();
    if (saving || !resetTarget) return;
    if (resetPassword !== resetConfirm) {
      setError("Konfirmasi password tidak sama.");
      return;
    }
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const result = await api(`/users/${resetTarget.id}/password`, {
        method: "PATCH",
        body: JSON.stringify({ newPassword: resetPassword, mustChangePassword: resetMustChange }),
      });
      setUsers((prev) => prev.map((item) => (item.id === resetTarget.id ? { ...item, mustChangePassword: result.mustChangePassword } : item)));
      setNotice(`Password akun ${resetTarget.username} berhasil diperbarui tanpa perlu password lama.`);
      setResetTarget(null);
      setResetPassword("");
      setResetConfirm("");
      setResetMustChange(true);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function deleteAccount(account) {
    if (saving) return;
    if (!window.confirm(`Hapus akun ${account.username} (${account.accountRole})?`)) return;
    setSaving(true);
    setError("");
    setNotice("");
    try {
      await api(`/users/${account.id}`, { method: "DELETE" });
      setUsers((prev) => prev.filter((item) => item.id !== account.id));
      setNotice(`Akun ${account.username} berhasil dihapus.`);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="settings-stack">
      {error && !createOpen && !editTarget && !resetTarget && <p className="error" role="alert">{error}</p>}
      {notice && <p className="settings-notice" role="status"><Icon name="check" size={15} /> {notice}</p>}

      <section className="panel settings-panel" aria-label="Pengaturan hak akses role">
        <div className="list-heading">
          <div className="list-title">
            <h2>Penjabaran Rule &amp; Hak Akses Role</h2>
            <p>Atur detail izin menu dan aksi untuk masing-masing role secara langsung.</p>
          </div>
          <div className="settings-head-actions">
            <button type="button" className="secondary" disabled={savingRoles || loading} onClick={resetDefaultPermissions}>
              Reset default
            </button>
            <button type="button" className="primary" disabled={savingRoles || loading || !rolesDirty} onClick={saveRolePermissions}>
              {savingRoles ? "Menyimpan…" : "Simpan aturan role"}
            </button>
          </div>
        </div>

        <div className="scroll">
          <table className="settings-table permission-matrix">
            <thead>
              <tr>
                <th>Modul &amp; Penjabaran Rule</th>
                <th className="perm-col"><span className="role-pill" data-role="ADMIN">Administrator</span></th>
                <th className="perm-col"><span className="role-pill" data-role="MARKETING">Marketing</span></th>
                <th className="perm-col"><span className="role-pill" data-role="ESTIMATOR">Estimator</span></th>
              </tr>
            </thead>
            <tbody>
              {permissionGroups.map((group) => (
                <React.Fragment key={group.module}>
                  <tr className="perm-group-row">
                    <td colSpan={4}>{group.module}</td>
                  </tr>
                  {group.rules.map((rule) => (
                    <tr key={rule.key}>
                      <td className="perm-desc-cell">
                        <strong>{rule.label}</strong>
                        <small>{rule.desc}</small>
                      </td>
                      <td className="perm-col">
                        <input type="checkbox" checked disabled aria-label={`${rule.label} untuk Administrator`} title="Administrator selalu memiliki akses penuh" />
                      </td>
                      <td className="perm-col">
                        <input
                          type="checkbox"
                          checked={Boolean(roles.MARKETING?.[rule.key])}
                          disabled={savingRoles || loading}
                          aria-label={`${rule.label} untuk Marketing`}
                          onChange={() => togglePermission("MARKETING", rule.key)}
                        />
                      </td>
                      <td className="perm-col">
                        <input
                          type="checkbox"
                          checked={Boolean(roles.ESTIMATOR?.[rule.key])}
                          disabled={savingRoles || loading}
                          aria-label={`${rule.label} untuk Estimator`}
                          onChange={() => togglePermission("ESTIMATOR", rule.key)}
                        />
                      </td>
                    </tr>
                  ))}
                </React.Fragment>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="panel settings-panel">
        <div className="list-heading">
          <div className="list-title">
            <h2>Daftar akun pengguna</h2>
            <p>{users.length} akun terdaftar · Admin dapat mengubah role setiap akun di kolom Role.</p>
          </div>
          <button
            type="button"
            className="primary"
            onClick={() => {
              setError("");
              setNotice("");
              setForm({ username: "", name: "", role: "MARKETING", password: "", mustChangePassword: true });
              setCreateOpen(true);
            }}
          >
            <Icon name="plus" size={16} strokeWidth={2.2} /> Tambah akun
          </button>
        </div>

        {loading ? (
          <div className="list-empty">Memuat daftar akun…</div>
        ) : (
          <div className="scroll">
            <table className="settings-table">
              <thead>
                <tr>
                  <th>Username</th>
                  <th>Nama lengkap</th>
                  <th>Role akun</th>
                  <th className="num">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {users.map((account) => {
                  const isSelf = account.id === currentUser.id;
                  return (
                    <tr key={account.id}>
                      <td className="mono">
                        <b>{account.username}</b>
                        {isSelf && <span className="job-tag">Aktif</span>}
                        {account.mustChangePassword && <span className="job-tag job-tag-warn">Login pertama</span>}
                      </td>
                      <td>{account.name}</td>
                      <td>
                        {isSelf ? (
                          <span className="role-pill" data-role={account.role}>{account.accountRole}</span>
                        ) : (
                          <select
                            className="role-select"
                            aria-label={`Role untuk ${account.username}`}
                            value={account.role}
                            disabled={saving}
                            onChange={(e) => changeUserRole(account, e.target.value)}
                          >
                            <option value="MARKETING">Marketing</option>
                            <option value="ESTIMATOR">Estimator</option>
                            <option value="ADMIN">Administrator</option>
                          </select>
                        )}
                      </td>
                      <td className="num">
                        <div className="settings-row-actions">
                          <button
                            type="button"
                            className="secondary"
                            disabled={saving}
                            onClick={() => {
                              setError("");
                              setEditTarget(account);
                              setEditForm({
                                username: account.username,
                                name: account.name,
                                role: account.role,
                                password: "",
                                mustChangePassword: Boolean(account.mustChangePassword),
                              });
                            }}
                          >
                            <Icon name="edit" size={14} /> Edit
                          </button>
                          <button
                            type="button"
                            className="secondary"
                            disabled={saving}
                            onClick={() => {
                              setError("");
                              setResetPassword("");
                              setResetConfirm("");
                              setResetMustChange(!isSelf);
                              setResetTarget(account);
                            }}
                          >
                            <Icon name="key" size={14} /> Reset password
                          </button>
                          {!isSelf && (
                            <button
                              type="button"
                              className="danger"
                              disabled={saving}
                              onClick={() => deleteAccount(account)}
                            >
                              <Icon name="trash" size={14} /> Hapus
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {createOpen && (
        <Modal
          title="Tambah akun baru"
          description="Buat akun Marketing atau Estimator sesuai aturan hak akses di atas."
          close={() => { setCreateOpen(false); setError(""); }}
          error={error}
          saving={saving}
          size="small"
        >
          <form className="password-form" onSubmit={createAccount}>
            <label>Role akun *
              <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
                <option value="MARKETING">Marketing</option>
                <option value="ESTIMATOR">Estimator</option>
                <option value="ADMIN">Administrator</option>
              </select>
            </label>
            <label>Username *
              <input
                type="text"
                required
                minLength={3}
                maxLength={30}
                pattern="[A-Za-z0-9._-]{3,30}"
                placeholder="mis. marketing1 atau estimator1"
                value={form.username}
                onChange={(e) => setForm({ ...form, username: e.target.value.replace(/\s+/g, "") })}
              />
            </label>
            <label>Nama lengkap *
              <input
                type="text"
                required
                maxLength={120}
                placeholder="Nama pengguna"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </label>
            <label>Password (minimal 8 karakter) *
              <input
                type="password"
                required
                minLength={8}
                maxLength={200}
                autoComplete="new-password"
                placeholder="Minimal 8 karakter"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
              />
            </label>
            <label className="checkbox-row">
              <input
                type="checkbox"
                checked={form.mustChangePassword}
                onChange={(e) => setForm({ ...form, mustChangePassword: e.target.checked })}
              />
              <span>Buat password baru pertama kali login</span>
            </label>
            <small className="muted">Jika tidak dicentang, user langsung login dengan password yang Anda buat.</small>
            <button className="primary" disabled={saving}>{saving ? "Menyimpan…" : "Simpan akun"}</button>
          </form>
        </Modal>
      )}

      {editTarget && (
        <Modal
          title={`Edit akun · ${editTarget.username}`}
          description="Perbarui username, nama lengkap, role akun, atau password baru."
          close={() => { setEditTarget(null); setError(""); }}
          error={error}
          saving={saving}
          size="small"
        >
          <form className="password-form" onSubmit={submitEdit}>
            <label>Role akun *
              <select
                value={editForm.role}
                disabled={editTarget.id === currentUser.id}
                onChange={(e) => setEditForm({ ...editForm, role: e.target.value })}
              >
                <option value="MARKETING">Marketing</option>
                <option value="ESTIMATOR">Estimator</option>
                <option value="ADMIN">Administrator</option>
              </select>
            </label>
            <label>Username *
              <input
                type="text"
                required
                minLength={3}
                maxLength={30}
                pattern="[A-Za-z0-9._-]{3,30}"
                value={editForm.username}
                onChange={(e) => setEditForm({ ...editForm, username: e.target.value.replace(/\s+/g, "") })}
              />
            </label>
            <label>Nama lengkap *
              <input
                type="text"
                required
                maxLength={120}
                value={editForm.name}
                onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
              />
            </label>
            <label>Password baru (opsional)
              <input
                type="password"
                minLength={8}
                maxLength={200}
                autoComplete="new-password"
                placeholder="Kosongkan jika tidak mengubah password"
                value={editForm.password}
                onChange={(e) => setEditForm({ ...editForm, password: e.target.value })}
              />
            </label>
            {editTarget.id !== currentUser.id && (
              <>
                <label className="checkbox-row">
                  <input
                    type="checkbox"
                    checked={editForm.mustChangePassword}
                    onChange={(e) => setEditForm({ ...editForm, mustChangePassword: e.target.checked })}
                  />
                  <span>Buat password baru pertama kali login</span>
                </label>
                <small className="muted">Jika tidak dicentang, user langsung login dengan password yang sudah dibuat.</small>
              </>
            )}
            <button className="primary" disabled={saving}>{saving ? "Menyimpan…" : "Simpan perubahan"}</button>
          </form>
        </Modal>
      )}

      {resetTarget && (
        <Modal
          title={`Reset password · ${resetTarget.username}`}
          description={`Atur ulang password untuk ${resetTarget.name} (${resetTarget.accountRole}).`}
          close={() => { setResetTarget(null); setError(""); }}
          error={error}
          saving={saving}
          size="small"
        >
          <form className="password-form" onSubmit={submitReset}>
            <label>Password baru (minimal 8 karakter) *
              <input
                type="password"
                required
                minLength={8}
                maxLength={200}
                autoComplete="new-password"
                value={resetPassword}
                onChange={(e) => setResetPassword(e.target.value)}
              />
            </label>
            <label>Konfirmasi password baru *
              <input
                type="password"
                required
                minLength={8}
                maxLength={200}
                autoComplete="new-password"
                value={resetConfirm}
                onChange={(e) => setResetConfirm(e.target.value)}
              />
            </label>
            {resetTarget.id !== currentUser.id && (
              <label className="checkbox-row">
                <input
                  type="checkbox"
                  checked={resetMustChange}
                  onChange={(e) => setResetMustChange(e.target.checked)}
                />
                <span>Buat password baru pertama kali login</span>
              </label>
            )}
            <button className="primary" disabled={saving}>{saving ? "Menyimpan…" : "Simpan password"}</button>
          </form>
        </Modal>
      )}
    </div>
  );
}
