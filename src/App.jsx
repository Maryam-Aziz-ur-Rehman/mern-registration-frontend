import { useEffect, useRef, useState } from "react";

const API = import.meta.env.VITE_API_URL || "http://localhost:5000";
const GOAL = 100; // seats shown on the orbit ring
const interests = ["Design", "Development", "Marketing", "Business"];
const emptyForm = { fullName: "", email: "", phone: "", interest: interests[0], password: "" };

function useCountUp(target) {
  const [n, setN] = useState(0);
  useEffect(() => {
    let frame;
    const start = performance.now();
    const from = n;
    const tick = (t) => {
      const p = Math.min((t - start) / 900, 1);
      setN(Math.round(from + (target - from) * (1 - Math.pow(1 - p, 3))));
      if (p < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
    // eslint-disable-next-line
  }, [target]);
  return n;
}

async function post(path, body) {
  const res = await fetch(`${API}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  return { res, data };
}

export default function App() {
  const [entered, setEntered] = useState(false);
  const [theme, setTheme] = useState(localStorage.getItem("theme") || "dark");
  const [mode, setMode] = useState("register"); // "register" | "login"
  const [form, setForm] = useState(emptyForm);
  const [login, setLogin] = useState({ email: "", password: "" });
  const [stats, setStats] = useState({ total: 0, today: 0 });
  const [members, setMembers] = useState([]);
  const [error, setError] = useState("");
  const [already, setAlready] = useState(false);
  const [loading, setLoading] = useState(false);
  const [pass, setPass] = useState(null);
  const card = useRef(null);

  const count = useCountUp(stats.total);
  const pct = Math.min(stats.total / GOAL, 1);
  const C = 2 * Math.PI * 54;
  const first = pass ? (pass.fullName || "").split(" ")[0] : "";

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem("theme", theme);
  }, [theme]);

  const loadStats = () =>
    fetch(`${API}/api/stats`)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error("stats failed"))))
      .then((d) => setStats({ total: Number(d.total) || 0, today: Number(d.today) || 0 }))
      .catch(() => {}); // keep previous/default stats if the API is down
  useEffect(() => { loadStats(); }, []);

  const tilt = (e) => {
    const el = card.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5;
    const y = (e.clientY - r.top) / r.height - 0.5;
    el.style.transform = `perspective(1000px) rotateY(${x * 8}deg) rotateX(${-y * 8}deg)`;
  };
  const untilt = () => card.current && (card.current.style.transform = "");

  const change = (e) => setForm({ ...form, [e.target.name]: e.target.value });
  const changeLogin = (e) => setLogin({ ...login, [e.target.name]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    setAlready(false);
    setLoading(true);
    try {
      const { res, data } = await post("/api/register", form);
      if (!res.ok) {
        if (res.status === 409) setAlready(true);
        throw new Error(data.message || "Registration failed. Try again.");
      }
      setPass({ ...data.user, existing: false });
      setMembers(Array.isArray(data.members) ? data.members : []);
      loadStats();
    } catch (err) {
      setError(err.message || "Network error. Check your connection.");
    } finally {
      setLoading(false);
    }
  };

  const checkSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const { res, data } = await post("/api/check", login);
      if (!res.ok) throw new Error(data.message || "Could not verify. Try again.");
      setPass({ ...data.user, existing: true });
      setMembers(Array.isArray(data.members) ? data.members : []);
      loadStats();
    } catch (err) {
      setError(err.message || "Network error. Check your connection.");
    } finally {
      setLoading(false);
    }
  };

  const openLogin = () => {
    setError("");
    setAlready(false);
    setLogin({ email: form.email, password: "" });
    setMode("login");
  };
  const openRegister = () => {
    setError("");
    setMode("register");
  };

  const reset = () => {
    setPass(null);
    setMembers([]);
    setError("");
    setAlready(false);
    setMode("register");
    setForm(emptyForm);
    setLogin({ email: "", password: "" });
  };

  return (
    <>
      <div className="aurora" aria-hidden="true">
        <span className="blob b1" /><span className="blob b2" /><span className="blob b3" />
      </div>

      <button
        className="toggle"
        onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
        aria-label="Switch between dark and light theme"
      >
        <span className="knob">{theme === "dark" ? "🌙" : "☀️"}</span>
      </button>

      {!entered ? (
        <main className="splash">
          <button className="orb" onClick={() => setEntered(true)} aria-label="Enter registration">
            <span className="ring r1" /><span className="ring r2" />
            <span className="orb-text">Tap to<br />enter</span>
          </button>
          <h1 className="brand">Aurora Pass</h1>
          <div className="glass count-pill" aria-live="polite">
            <strong>{count}</strong>
            <span>{stats.total === 1 ? "person registered" : "people registered"}</span>
          </div>
          <p className="muted">{stats.total > 0 ? "Join them. Your seat is waiting." : "Be the first to claim a seat."}</p>
        </main>
      ) : (
        <main className="stage">
          <section className="glass card" ref={card} onMouseMove={tilt} onMouseLeave={untilt}>
            {pass ? (
              <div className="ticket">
                <p className="muted">
                  {pass.existing ? `Welcome back, ${first}. You're already registered.` : `You're in, ${first}.`}
                </p>
                <div className="seat">#{String(pass.number).padStart(3, "0")}</div>
                {pass.existing && <span className="badge">✓ Already registered</span>}
                <p className="muted">
                  Your seat number. {stats.total} {stats.total === 1 ? "person has" : "people have"} registered so far.
                  {!pass.existing && ` Confirmation is saved for ${pass.email}.`}
                </p>
                <button className="cta" onClick={reset}>
                  {pass.existing ? "Back to start" : "Register another person"}
                </button>
              </div>
            ) : mode === "login" ? (
              <form onSubmit={checkSubmit} className="form">
                <h2>Welcome back</h2>
                <p className="muted">Enter the email and password you registered with to see your seat.</p>

                <label className="field">
                  <input name="email" type="email" value={login.email} onChange={changeLogin} placeholder=" " required />
                  <span>Email address</span>
                </label>
                <label className="field">
                  <input name="password" type="password" value={login.password} onChange={changeLogin} placeholder=" " required />
                  <span>Password</span>
                </label>

                {error && <p className="error" role="alert">{error}</p>}
                <button className="cta" disabled={loading}>{loading ? "Checking…" : "Show my seat"}</button>
                <button type="button" className="ghost" onClick={openRegister}>New here? Register</button>
              </form>
            ) : (
              <form onSubmit={submit} className="form">
                <h2>Claim your seat</h2>
                <p className="muted">Takes under a minute. Your details go straight into our database.</p>

                <label className="field">
                  <input name="fullName" value={form.fullName} onChange={change} placeholder=" " required />
                  <span>Full name</span>
                </label>
                <label className="field">
                  <input name="email" type="email" value={form.email} onChange={change} placeholder=" " required />
                  <span>Email address</span>
                </label>
                <label className="field">
                  <input name="phone" type="tel" value={form.phone} onChange={change} placeholder=" " required />
                  <span>Phone number</span>
                </label>
                <label className="field">
                  <input name="password" type="password" minLength={6} value={form.password} onChange={change} placeholder=" " required />
                  <span>Password (6+ characters)</span>
                </label>

                <div className="chips" role="radiogroup" aria-label="Area of interest">
                  {interests.map((i) => (
                    <button type="button" key={i} role="radio" aria-checked={form.interest === i}
                      className={form.interest === i ? "chip on" : "chip"}
                      onClick={() => setForm({ ...form, interest: i })}>
                      {i}
                    </button>
                  ))}
                </div>

                {error && <p className="error" role="alert">{error}</p>}
                <button className="cta" disabled={loading}>{loading ? "Saving your seat…" : "Register now"}</button>
                <button type="button" className={already ? "ghost pulse" : "ghost"} onClick={openLogin}>
                  Already registered? Check my seat
                </button>
              </form>
            )}
          </section>

          <aside className="glass status">
            <div className="gauge">
              <svg viewBox="0 0 120 120">
                <circle cx="60" cy="60" r="54" className="track" />
                <circle cx="60" cy="60" r="54" className="bar" strokeDasharray={C} strokeDashoffset={C * (1 - pct)} />
              </svg>
              <div className="gauge-num"><strong>{count}</strong><small>registered</small></div>
            </div>
            <p className="muted">{stats.today} joined today · goal {GOAL}</p>

            {pass ? (
              <div className="members">
                <h3>Members · {members.length}</h3>
                <ul className="latest">
                  {members.length === 0 && <li className="muted">No one yet.</li>}
                  {members.map((name, i) => (
                    <li key={i} className={i + 1 === pass.number ? "me" : ""}>
                      <i>{(name || "?").charAt(0).toUpperCase()}</i>
                      <span>{name}</span>
                      <b>#{String(i + 1).padStart(3, "0")}</b>
                    </li>
                  ))}
                </ul>
              </div>
            ) : (
              <p className="muted lock">🔒 Register to see who's inside.</p>
            )}
          </aside>
        </main>
      )}
    </>
  );
}
