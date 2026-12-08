import React, { useState } from "react";
import { api } from "./api.js";
import { Modal } from "./FormControls.jsx";
import { BrandMark } from "./BrandMark.jsx";
import { Icon } from "./Icons.jsx";

export function LoginBackdrop() {
  return <div className="login-backdrop" aria-hidden="true">
    <div className="login-nebula login-nebula-violet" />
    <div className="login-nebula login-nebula-cyan" />
    <div className="login-nebula login-nebula-blue" />
    <div className="login-light-ribbon" />
    <div className="login-light-ribbon login-light-ribbon-second" />
    <div className="login-starfield">{Array.from({ length: 24 }, (_, i) => <i key={i} style={{
      "--x": `${(i * 37 + 7) % 100}%`, "--y": `${(i * 23 + 11) % 100}%`,
      "--delay": `${-i * .73}s`, "--duration": `${6 + i % 5}s`, "--size": `${2 + i % 3}px`,
    }} />)}</div>
  </div>;
}

function Login({ onLogin }) {
  const [username, U] = useState(""), [password, W] = useState(""), [error, E] = useState(""), [busy, B] = useState(false);
  const features = [["file", "Request & produk dalam satu tempat"], ["calculator", "Estimasi harga per item"], ["quote", "Quotation & PO terlacak"]];
  return (
    <main className="login-wrap">
      <LoginBackdrop />
      <section className="login-intro">
        <div className="login-orbs" aria-hidden="true"><i /><i /><i /></div>
        <div className="login-copy">
        <div className="login-brand"><BrandMark /><strong aria-label="EMS 2027"><span className="brand-letters" aria-hidden="true"><i>E</i><i>M</i><i>S</i></span><span className="brand-year" aria-hidden="true">2027</span></strong></div>
          <span className="hero-chip"><Icon name="sparkle" size={14} /> Estimation Management System</span>
          <h1>Kelola estimasi.<br /><span className="gradient-text">Lebih cepat, lebih rapi.</span></h1>
          <p>Satu workspace untuk request, estimasi, quotation, dan purchase order.</p>
          <ul className="login-features">
            {features.map(([icon, text]) => <li key={text}><span><Icon name={icon} size={16} /></span>{text}</li>)}
          </ul>
        </div>
        <small>© 2027 EMS</small>
      </section>
      <section className="login-panel">
        <div className="login-card">
          <h1>Selamat datang 👋</h1>
          <p>Masuk ke akun untuk membuka workspace.</p>
          <form onSubmit={async (e) => {
            e.preventDefault();
            B(true);
            E("");
            try {
              await onLogin(await api("/login", { method: "POST", body: JSON.stringify({ username, password }) }));
            } catch (err) {
              E(err.message);
            } finally {
              B(false);
            }
          }}>
            <label>Username
              <span className="input-icon"><Icon name="user" size={17} /><input autoComplete="username" placeholder="Masukkan username" required value={username} onChange={(e) => U(e.target.value)} /></span>
            </label>
            <label>Password
              <span className="input-icon"><Icon name="key" size={17} /><input type="password" autoComplete="current-password" placeholder="••••••••" required value={password} onChange={(e) => W(e.target.value)} /></span>
            </label>
            {error && <p role="alert" className="error">{error}</p>}
            <button className="primary block" disabled={busy}>{busy ? "Memproses…" : <>Masuk <Icon name="chevron" size={16} strokeWidth={2.2} /></>}</button>
          </form>
        </div>
      </section>
    </main>
  );
}

function PasswordForm({ close, user }) {
  const isAdmin = user?.role === "ADMIN";
  const [current, C] = useState(""), [password, W] = useState(""), [confirm, F] = useState(""), [error, E] = useState(""), [busy, B] = useState(false), [done, D] = useState(false);
  return <Modal title={isAdmin ? "Reset / ganti password Admin" : "Ganti password"} description={isAdmin ? "Admin dapat langsung mengganti password baru (minimal 8 karakter)." : "Gunakan minimal 8 karakter."} close={close} saving={busy} size="small">{done ? <div className="success-state"><span><Icon name="check" size={26} strokeWidth={2.4} /></span><p>Password berhasil diubah. Sesi lain telah dikeluarkan.</p><button className="primary" onClick={close}>Selesai</button></div> : <form className="password-form" onSubmit={async (e) => {
    e.preventDefault();
    E("");
    if (password !== confirm) return E("Konfirmasi password tidak sama.");
    B(true);
    try {
      await api("/password", {
        method: "POST",
        body: JSON.stringify(isAdmin ? { newPassword: password } : { currentPassword: current, newPassword: password }),
      });
      D(true);
    } catch (err) {
      E(err.message);
    } finally {
      B(false);
    }
  }}>{!isAdmin && <label>Password saat ini<input type="password" autoComplete="current-password" required value={current} onChange={(e) => C(e.target.value)} /></label>}<label>Password baru (minimal 8 karakter)<input type="password" autoComplete="new-password" minLength={8} maxLength={200} required value={password} onChange={(e) => W(e.target.value)} /></label><label>Konfirmasi password baru<input type="password" autoComplete="new-password" minLength={8} maxLength={200} required value={confirm} onChange={(e) => F(e.target.value)} /></label>{error && <p className="error" role="alert">{error}</p>}<button className="primary" disabled={busy}>{busy ? "Menyimpan…" : "Simpan password"}</button></form>}</Modal>;
}

function FirstLoginPassword({ user, onComplete, onLogout }) {
  const [password, W] = useState("");
  const [confirm, F] = useState("");
  const [error, E] = useState("");
  const [busy, B] = useState(false);
  return (
    <main className="login-wrap">
      <LoginBackdrop />
      <section className="login-intro">
        <div className="login-orbs" aria-hidden="true"><i /><i /><i /></div>
        <div className="login-copy">
          <div className="login-brand"><BrandMark /><strong aria-label="EMS 2027"><span className="brand-letters" aria-hidden="true"><i>E</i><i>M</i><i>S</i></span><span className="brand-year" aria-hidden="true">2027</span></strong></div>
          <span className="hero-chip"><Icon name="key" size={14} /> Keamanan Akun</span>
          <h1>Buat password baru<br /><span className="gradient-text">untuk akses Anda.</span></h1>
          <p>Login pertama kali atau setelah reset password wajib membuat password pribadi sebelum masuk ke workspace.</p>
        </div>
        <small>© EMS 2027</small>
      </section>
      <section className="login-panel">
        <div className="login-card">
          <h1>Halo, {user.name || user.username}</h1>
          <p>Buat password baru (minimal 8 karakter) untuk melanjutkan sebagai <b>{user.accountRole}</b>.</p>
          <form onSubmit={async (e) => {
            e.preventDefault();
            E("");
            if (password !== confirm) return E("Konfirmasi password tidak sama.");
            B(true);
            try {
              await api("/password", { method: "POST", body: JSON.stringify({ newPassword: password }) });
              await onComplete();
            } catch (err) {
              E(err.message);
            } finally {
              B(false);
            }
          }}>
            <label>Password baru
              <span className="input-icon"><Icon name="key" size={17} /><input type="password" autoComplete="new-password" placeholder="Minimal 8 karakter" minLength={8} maxLength={200} required value={password} onChange={(e) => W(e.target.value)} /></span>
            </label>
            <label>Konfirmasi password baru
              <span className="input-icon"><Icon name="key" size={17} /><input type="password" autoComplete="new-password" placeholder="Ulangi password baru" minLength={8} maxLength={200} required value={confirm} onChange={(e) => F(e.target.value)} /></span>
            </label>
            {error && <p role="alert" className="error">{error}</p>}
            <div className="first-password-actions">
              <button className="primary block" disabled={busy}>{busy ? "Menyimpan…" : <>Simpan password &amp; masuk <Icon name="chevron" size={16} strokeWidth={2.2} /></>}</button>
              <button type="button" className="secondary block" disabled={busy} onClick={onLogout}><Icon name="logout" size={15} /> Keluar dari akun</button>
            </div>
          </form>
        </div>
      </section>
    </main>
  );
}
export { Login, PasswordForm, FirstLoginPassword };
