import { useState, useEffect, useRef, useCallback } from "react";
import { AuthProvider, useAuth } from "./context/AuthContext";
import {
  complaintsAPI, departmentsAPI, officersAPI,
  analyticsAPI, notificationsAPI, aiAPI, usersAPI
} from "./services/api";

// ─── CONSTANTS ────────────────────────────────────────────────────────────────
const DEPT_ICONS = {
  Roads: "🛣️", Electricity: "⚡", Water: "💧", Sanitation: "🗑️",
  Police: "🚔", Health: "🏥", Education: "🎓", Other: "📋"
};
const PRIORITY_CONFIG = {
  low: { color: "#22c55e", bg: "#052e16", label: "Low" },
  medium: { color: "#f59e0b", bg: "#292524", label: "Medium" },
  high: { color: "#f97316", bg: "#431407", label: "High" },
  critical: { color: "#ef4444", bg: "#3b0764", label: "Critical" },
};
const STATUS_CONFIG = {
  submitted: { color: "#94a3b8", bg: "#1e293b", label: "Submitted", step: 0 },
  verified: { color: "#3b82f6", bg: "#1e3a5f", label: "Verified", step: 1 },
  in_progress: { color: "#f59e0b", bg: "#292524", label: "In Progress", step: 2 },
  resolved: { color: "#22c55e", bg: "#052e16", label: "Resolved", step: 3 },
  closed: { color: "#6b7280", bg: "#1e293b", label: "Closed", step: 4 },
};

// ─── ROOT ─────────────────────────────────────────────────────────────────────
export default function App() {
  return (
    <AuthProvider>
      <CivicConnect />
    </AuthProvider>
  );
}

// ─── MAIN APP ─────────────────────────────────────────────────────────────────
function CivicConnect() {
  const { user, login, register, logout, loading: authLoading } = useAuth();
  const [page, setPage] = useState("landing");
  const [complaints, setComplaints] = useState([]);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [notifOpen, setNotifOpen] = useState(false);
  const [selectedComplaint, setSelectedComplaint] = useState(null);
  const [submitStep, setSubmitStep] = useState(1);
  const [formData, setFormData] = useState({
    title: "", description: "", department: "", priority: "medium",
    address: "", landmark: "", images: []
  });
  const [chatMessages, setChatMessages] = useState([{
    role: "ai",
    text: "Hello! I'm CivicAI 🤖\n\nDescribe your civic issue in plain language and I'll help classify, prioritize and file your complaint automatically."
  }]);
  const [chatInput, setChatInput] = useState("");
  const [chatLoading, setChatLoading] = useState(false);
  const [filterStatus, setFilterStatus] = useState("all");
  const [toasts, setToasts] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [loadingComplaints, setLoadingComplaints] = useState(false);

  const showToast = (msg, type = "success") => {
    const id = Date.now();
    setToasts(p => [...p, { id, msg, type }]);
    setTimeout(() => setToasts(p => p.filter(t => t.id !== id)), 4000);
  };

  // Navigate to role home after login
  useEffect(() => {
    if (user && page === "landing") {
      setPage(
        user.role === "citizen" ? "citizen-dashboard" :
        user.role === "officer" ? "officer-dashboard" : "admin-dashboard"
      );
    }
  }, [user]);

  // Load complaints whenever the relevant pages open
  useEffect(() => {
    if (!user) return;
    fetchComplaints();
  }, [user, page]);

  // Load notifications
  useEffect(() => {
    if (!user) return;
    notificationsAPI.list()
      .then(setNotifications)
      .catch(() => {});
  }, [user, page]);

  const fetchComplaints = async () => {
    if (!user) return;
    setLoadingComplaints(true);
    try {
      const data = await complaintsAPI.list({
        status: filterStatus !== "all" ? filterStatus : undefined,
        limit: 50,
      });
      setComplaints(data || []);
    } catch (e) {
      console.error("Failed to load complaints", e);
    } finally {
      setLoadingComplaints(false);
    }
  };

  // Re-fetch when filter changes
  useEffect(() => {
    if (user) fetchComplaints();
  }, [filterStatus]);

  const handleLogin = async (email, password, role) => {
    try {
      const userData = await login(email, password);
      showToast(`Welcome back, ${userData.name}!`);
      setPage(
        userData.role === "citizen" ? "citizen-dashboard" :
        userData.role === "officer" ? "officer-dashboard" : "admin-dashboard"
      );
    } catch (e) {
      showToast(e.message || "Login failed", "error");
    }
  };

  const handleRegister = async (payload) => {
    try {
      const userData = await register(payload);
      showToast(`Account created! Welcome, ${userData.name}!`);
      setPage("citizen-dashboard");
    } catch (e) {
      showToast(e.message || "Registration failed", "error");
    }
  };

  const handleLogout = () => { logout(); setPage("landing"); };

  const sendChat = async () => {
    if (!chatInput.trim()) return;
    const userMsg = chatInput;
    setChatInput("");
    setChatMessages(p => [...p, { role: "user", text: userMsg }]);
    setChatLoading(true);
    try {
      const result = await aiAPI.chat(userMsg);
      setChatMessages(p => [...p, { role: "ai", text: result.reply, autofill: result.autofill }]);
      if (result.autofill) setFormData(prev => ({ ...prev, ...result.autofill }));
    } catch {
      // Fallback local response
      const lower = userMsg.toLowerCase();
      let reply = "I've analyzed your complaint. Could you clarify the type of issue, urgency, and location? 🎯";
      let autofill = null;
      if (lower.includes("pothole") || lower.includes("road")) {
        reply = "🛣️ Detected a **Roads** issue. Priority: **High**\n\nForm pre-filled!";
        autofill = { department: "Roads", priority: "high", title: "Road damage / pothole complaint" };
      } else if (lower.includes("light") || lower.includes("electricity")) {
        reply = "⚡ Detected an **Electricity** issue. Priority: **Medium**\n\nForm pre-filled!";
        autofill = { department: "Electricity", priority: "medium", title: "Electricity / lighting complaint" };
      } else if (lower.includes("water") || lower.includes("sewage")) {
        reply = "💧 Detected a **Water** issue. Priority: **Critical**\n\nForm pre-filled!";
        autofill = { department: "Water", priority: "critical", title: "Water / sewage issue" };
      } else if (lower.includes("garbage") || lower.includes("waste")) {
        reply = "🗑️ Detected a **Sanitation** issue. Priority: **High**\n\nForm pre-filled!";
        autofill = { department: "Sanitation", priority: "high", title: "Garbage / waste complaint" };
      }
      setChatMessages(p => [...p, { role: "ai", text: reply, autofill }]);
      if (autofill) setFormData(prev => ({ ...prev, ...autofill }));
    } finally {
      setChatLoading(false);
    }
  };

  const submitComplaint = async () => {
    try {
      const payload = {
        title: formData.title,
        description: formData.description,
        department: formData.department || "Other",
        priority: formData.priority,
        address: formData.address,
        landmark: formData.landmark,
      };
      const created = await complaintsAPI.create(payload);

      // Upload images if any
      if (formData.images && formData.images.length > 0) {
        try {
          await complaintsAPI.uploadImages(created.id, formData.images);
        } catch {}
      }

      setComplaints(p => [created, ...p]);
      setFormData({ title: "", description: "", department: "", priority: "medium", address: "", landmark: "", images: [] });
      setSubmitStep(1);
      showToast(`Complaint filed! ID: ${created.ticket_id}`);
      setPage("citizen-track");
    } catch (e) {
      showToast(e.message || "Failed to submit complaint", "error");
    }
  };

  const markNotifRead = async (id) => {
    try {
      await notificationsAPI.markRead(id);
      setNotifications(p => p.map(n => n.id === id ? { ...n, is_read: true } : n));
    } catch {}
  };

  const unreadCount = notifications.filter(n => !n.is_read).length;

  const PAGES = {
    landing: <LandingPage onLogin={handleLogin} onRegister={handleRegister} />,
    "citizen-dashboard": <CitizenDashboard complaints={complaints} setPage={setPage} user={user} loading={loadingComplaints} />,
    "citizen-track": <TrackComplaints complaints={complaints} filterStatus={filterStatus} setFilterStatus={setFilterStatus} setSelectedComplaint={setSelectedComplaint} setPage={setPage} loading={loadingComplaints} />,
    "citizen-submit": <SubmitComplaint step={submitStep} setStep={setSubmitStep} formData={formData} setFormData={setFormData} onSubmit={submitComplaint} />,
    "citizen-chat": <ChatBot messages={chatMessages} input={chatInput} setInput={setChatInput} onSend={sendChat} loading={chatLoading} setPage={setPage} />,
    "complaint-detail": <ComplaintDetail complaint={selectedComplaint} user={user} setPage={setPage} showToast={showToast} setComplaints={setComplaints} complaints={complaints} />,
    "officer-dashboard": <OfficerDashboard complaints={complaints} setComplaints={setComplaints} setSelectedComplaint={setSelectedComplaint} setPage={setPage} showToast={showToast} user={user} loading={loadingComplaints} />,
    "admin-dashboard": <AdminDashboard />,
    "admin-officers": <AdminOfficers showToast={showToast} />,
    "admin-departments": <AdminDepartments />,
    "public-map": <PublicTransparency />,
  };

  if (authLoading) {
    return (
      <div style={{ background: "#0a0f1e", minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center" }}>
        <div style={{ color: "#f59e0b", fontSize: 18, fontFamily: "sans-serif" }}>Loading CivicConnect...</div>
      </div>
    );
  }

  return (
    <div style={{ fontFamily: "'DM Sans', system-ui, sans-serif", background: "#0a0f1e", minHeight: "100vh", color: "#f1f5f9", position: "relative" }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Sora:wght@300;400;500;600;700;800&family=DM+Sans:ital,wght@0,300;0,400;0,500;0,600;1,400&display=swap');
        * { box-sizing: border-box; margin: 0; padding: 0; }
        ::-webkit-scrollbar { width: 6px; }
        ::-webkit-scrollbar-track { background: #0a0f1e; }
        ::-webkit-scrollbar-thumb { background: #334155; border-radius: 3px; }
        ::-webkit-scrollbar-thumb:hover { background: #f59e0b; }
        .hover-lift { transition: transform 0.2s ease, box-shadow 0.2s ease; }
        .hover-lift:hover { transform: translateY(-2px); box-shadow: 0 8px 30px rgba(0,0,0,0.4) !important; }
        .nav-item { transition: all 0.15s ease; cursor: pointer; }
        .nav-item:hover { background: rgba(245,158,11,0.12) !important; color: #f59e0b !important; }
        .nav-item.active { background: rgba(245,158,11,0.18) !important; color: #f59e0b !important; border-left: 3px solid #f59e0b; }
        .btn-primary { background: linear-gradient(135deg, #f59e0b, #d97706); color: #0a0f1e; border: none; cursor: pointer; font-family: 'DM Sans', sans-serif; font-weight: 600; transition: all 0.2s ease; }
        .btn-primary:hover { transform: translateY(-1px); box-shadow: 0 4px 20px rgba(245,158,11,0.4); filter: brightness(1.1); }
        .btn-primary:disabled { opacity: 0.5; cursor: not-allowed; transform: none; }
        .btn-secondary { background: rgba(255,255,255,0.06); color: #f1f5f9; border: 1px solid rgba(255,255,255,0.12); cursor: pointer; font-family: 'DM Sans', sans-serif; font-weight: 500; transition: all 0.2s ease; }
        .btn-secondary:hover { background: rgba(255,255,255,0.1); }
        .card { background: #111827; border: 1px solid #1e293b; border-radius: 12px; transition: border-color 0.2s ease; }
        .card:hover { border-color: rgba(245,158,11,0.25); }
        .input-field { background: rgba(255,255,255,0.05); border: 1px solid #1e293b; color: #f1f5f9; font-family: 'DM Sans', sans-serif; transition: border-color 0.2s ease; outline: none; }
        .input-field:focus { border-color: #f59e0b; background: rgba(245,158,11,0.05); }
        .input-field::placeholder { color: #475569; }
        .tag-animate { animation: fadeSlide 0.3s ease forwards; }
        @keyframes fadeSlide { from { opacity:0; transform:translateY(8px); } to { opacity:1; transform:translateY(0); } }
        .pulse-dot { animation: pulse 2s infinite; }
        @keyframes pulse { 0%,100% { opacity:1; } 50% { opacity:0.4; } }
        .shimmer { background: linear-gradient(90deg, #111827 25%, #1e293b 50%, #111827 75%); background-size: 200% 100%; animation: shimmer 1.5s infinite; }
        @keyframes shimmer { 0% { background-position: -200% 0; } 100% { background-position: 200% 0; } }
        .toast-enter { animation: toastIn 0.3s ease; }
        @keyframes toastIn { from { transform: translateX(100%); opacity:0; } to { transform: translateX(0); opacity:1; } }
        .sidebar-transition { transition: width 0.25s ease; }
        select option { background: #111827; color: #f1f5f9; }
      `}</style>

      {page === "landing" ? PAGES.landing : (
        <div style={{ display: "flex", height: "100vh", overflow: "hidden" }}>
          <Sidebar role={user?.role} page={page} setPage={setPage} open={sidebarOpen} setOpen={setSidebarOpen} onLogout={handleLogout} user={user} />
          <div style={{ flex: 1, display: "flex", flexDirection: "column", overflow: "hidden" }}>
            <TopBar user={user} setPage={setPage} notifOpen={notifOpen} setNotifOpen={setNotifOpen} setSidebarOpen={setSidebarOpen} sidebarOpen={sidebarOpen} page={page} notifications={notifications} unreadCount={unreadCount} onMarkRead={markNotifRead} />
            <main style={{ flex: 1, overflowY: "auto", padding: "28px", background: "#0a0f1e" }}>
              {PAGES[page] || PAGES["citizen-dashboard"]}
            </main>
          </div>
        </div>
      )}

      {/* Toasts */}
      <div style={{ position: "fixed", bottom: 24, right: 24, display: "flex", flexDirection: "column", gap: 10, zIndex: 9999 }}>
        {toasts.map(t => (
          <div key={t.id} className="toast-enter" style={{ background: t.type === "success" ? "#052e16" : "#3b0764", border: `1px solid ${t.type === "success" ? "#22c55e" : "#ef4444"}`, color: t.type === "success" ? "#22c55e" : "#ef4444", padding: "12px 20px", borderRadius: 10, fontSize: 14, fontWeight: 500, maxWidth: 340, boxShadow: "0 4px 20px rgba(0,0,0,0.5)" }}>
            {t.type === "success" ? "✓" : "⚠"} {t.msg}
          </div>
        ))}
      </div>
    </div>
  );
}

// ─── LANDING PAGE ─────────────────────────────────────────────────────────────
function LandingPage({ onLogin, onRegister }) {
  const [mode, setMode] = useState("login"); // login | register
  const [loginRole, setLoginRole] = useState("citizen");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async () => {
    setLoading(true);
    try {
      if (mode === "login") {
        await onLogin(email, password, loginRole);
      } else {
        await onRegister({ name, email, phone, password, role: loginRole });
      }
    } finally {
      setLoading(false);
    }
  };

  const stats = [{ n: "1,24,892", l: "Complaints Filed" }, { n: "98,441", l: "Resolved" }, { n: "79%", l: "Resolution Rate" }, { n: "4.2 days", l: "Avg Resolution" }];
  const features = [
    { icon: "📍", title: "Location-aware Filing", desc: "Auto-detect your location or pin it on a map for faster response." },
    { icon: "🤖", title: "AI-Powered Classification", desc: "CivicAI reads your complaint and routes it to the right department automatically." },
    { icon: "🔔", title: "Real-time Updates", desc: "Get notified via SMS, email or push when your complaint status changes." },
    { icon: "📊", title: "Public Transparency", desc: "See all civic issues in your area on an open, live dashboard." },
    { icon: "🛡️", title: "Secure & Official", desc: "Government-grade JWT authentication and encrypted data storage." },
    { icon: "⚡", title: "Escalation System", desc: "Unresolved complaints auto-escalate to senior officers after deadlines." },
  ];

  return (
    <div style={{ background: "#0a0f1e", minHeight: "100vh", color: "#f1f5f9", fontFamily: "'DM Sans', sans-serif" }}>
      <style>{`@import url('https://fonts.googleapis.com/css2?family=Sora:wght@700;800&family=DM+Sans:wght@400;500;600&display=swap');*{box-sizing:border-box;margin:0;padding:0}.btn-primary{background:linear-gradient(135deg,#f59e0b,#d97706);color:#0a0f1e;border:none;cursor:pointer;font-family:'DM Sans',sans-serif;font-weight:600;transition:all .2s ease}.btn-primary:hover{transform:translateY(-1px);box-shadow:0 4px 20px rgba(245,158,11,.4)}.btn-primary:disabled{opacity:.5;cursor:not-allowed;transform:none}.input-field{background:rgba(255,255,255,.05);border:1px solid #1e293b;color:#f1f5f9;font-family:'DM Sans',sans-serif;transition:border-color .2s ease;outline:none}.input-field:focus{border-color:#f59e0b;background:rgba(245,158,11,.05)}.input-field::placeholder{color:#475569}`}</style>

      {/* Nav */}
      <nav style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "20px 60px", borderBottom: "1px solid #1e293b", background: "rgba(7,12,24,0.8)", backdropFilter: "blur(10px)", position: "sticky", top: 0, zIndex: 100 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <span style={{ fontSize: 24 }}>🏛️</span>
          <span style={{ fontFamily: "'Sora', sans-serif", fontWeight: 800, fontSize: 20, background: "linear-gradient(135deg, #f59e0b, #fbbf24)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}>CivicConnect</span>
        </div>
        <div style={{ display: "flex", gap: 12 }}>
          <button onClick={() => setMode("login")} style={{ padding: "9px 20px", borderRadius: 8, background: mode === "login" ? "rgba(245,158,11,0.15)" : "transparent", border: "1px solid " + (mode === "login" ? "#f59e0b" : "#334155"), color: mode === "login" ? "#f59e0b" : "#94a3b8", cursor: "pointer", fontWeight: 500, fontSize: 14 }}>Login</button>
          <button onClick={() => setMode("register")} className="btn-primary" style={{ padding: "9px 20px", borderRadius: 8, fontSize: 14 }}>Register</button>
        </div>
      </nav>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 420px", gap: 60, padding: "80px 60px", maxWidth: 1300, margin: "0 auto", alignItems: "center" }}>
        {/* Hero */}
        <div>
          <div style={{ display: "inline-flex", alignItems: "center", gap: 8, background: "rgba(245,158,11,0.1)", border: "1px solid rgba(245,158,11,0.3)", borderRadius: 20, padding: "6px 14px", marginBottom: 24 }}>
            <span className="pulse-dot" style={{ width: 6, height: 6, borderRadius: "50%", background: "#22c55e", display: "inline-block" }} />
            <span style={{ fontSize: 13, color: "#f59e0b", fontWeight: 500 }}>Live Government Platform</span>
          </div>
          <h1 style={{ fontFamily: "'Sora', sans-serif", fontSize: 52, fontWeight: 800, lineHeight: 1.1, marginBottom: 20 }}>
            Your Voice.<br />
            <span style={{ background: "linear-gradient(135deg, #f59e0b, #fb923c)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}>Government Listens.</span>
          </h1>
          <p style={{ color: "#64748b", fontSize: 18, lineHeight: 1.7, marginBottom: 40, maxWidth: 540 }}>
            Report civic issues directly to government authorities. Track resolution in real-time, powered by AI classification and transparent public dashboards.
          </p>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: 16, marginBottom: 40 }}>
            {stats.map(s => (
              <div key={s.l} style={{ background: "#111827", border: "1px solid #1e293b", borderRadius: 12, padding: "16px 12px", textAlign: "center" }}>
                <div style={{ fontFamily: "'Sora',sans-serif", fontSize: 20, fontWeight: 700, color: "#f59e0b" }}>{s.n}</div>
                <div style={{ color: "#475569", fontSize: 12, marginTop: 4 }}>{s.l}</div>
              </div>
            ))}
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
            {features.map(f => (
              <div key={f.title} style={{ display: "flex", gap: 12, alignItems: "flex-start", padding: "14px", background: "#111827", borderRadius: 12, border: "1px solid #1e293b" }}>
                <span style={{ fontSize: 20, flexShrink: 0 }}>{f.icon}</span>
                <div>
                  <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 3 }}>{f.title}</div>
                  <div style={{ fontSize: 12, color: "#475569", lineHeight: 1.5 }}>{f.desc}</div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Auth form */}
        <div style={{ background: "#111827", border: "1px solid #1e293b", borderRadius: 20, padding: 36 }}>
          <div style={{ fontFamily: "'Sora',sans-serif", fontSize: 22, fontWeight: 700, marginBottom: 6 }}>
            {mode === "login" ? "Welcome back" : "Create account"}
          </div>
          <div style={{ color: "#64748b", fontSize: 14, marginBottom: 28 }}>
            {mode === "login" ? "Sign in to your CivicConnect account" : "Join the platform to report civic issues"}
          </div>

          {/* Role selector */}
          <div style={{ marginBottom: 20 }}>
            <div style={{ fontSize: 13, color: "#64748b", marginBottom: 10 }}>Select your role</div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 8 }}>
              {[["citizen","👤","Citizen"],["officer","👮","Officer"],["admin","⚙️","Admin"]].map(([r,icon,label]) => (
                <div key={r} onClick={() => setLoginRole(r)} style={{ padding: "10px 6px", textAlign: "center", background: loginRole === r ? "rgba(245,158,11,0.15)" : "#0a0f1e", border: `1px solid ${loginRole === r ? "#f59e0b" : "#1e293b"}`, borderRadius: 9, cursor: "pointer", transition: "all 0.2s" }}>
                  <div style={{ fontSize: 18 }}>{icon}</div>
                  <div style={{ fontSize: 12, color: loginRole === r ? "#f59e0b" : "#64748b", fontWeight: 500, marginTop: 3 }}>{label}</div>
                </div>
              ))}
            </div>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            {mode === "register" && (
              <input className="input-field" value={name} onChange={e => setName(e.target.value)}
                placeholder="Full Name" style={{ padding: "12px 14px", borderRadius: 9, fontSize: 14, width: "100%" }} />
            )}
            <input className="input-field" value={email} onChange={e => setEmail(e.target.value)}
              placeholder="Email address" type="email" style={{ padding: "12px 14px", borderRadius: 9, fontSize: 14, width: "100%" }} />
            {mode === "register" && (
              <input className="input-field" value={phone} onChange={e => setPhone(e.target.value)}
                placeholder="Phone number (optional)" style={{ padding: "12px 14px", borderRadius: 9, fontSize: 14, width: "100%" }} />
            )}
            <input className="input-field" value={password} onChange={e => setPassword(e.target.value)}
              placeholder="Password" type="password" style={{ padding: "12px 14px", borderRadius: 9, fontSize: 14, width: "100%" }}
              onKeyDown={e => e.key === "Enter" && handleSubmit()} />
          </div>

          <button className="btn-primary" onClick={handleSubmit} disabled={loading || !email || !password}
            style={{ width: "100%", padding: "14px", borderRadius: 10, fontSize: 15, marginTop: 20 }}>
            {loading ? "Please wait..." : mode === "login" ? "Sign In →" : "Create Account →"}
          </button>

          <div style={{ textAlign: "center", marginTop: 16, fontSize: 13, color: "#475569" }}>
            {mode === "login" ? (
              <>Don't have an account? <span onClick={() => setMode("register")} style={{ color: "#f59e0b", cursor: "pointer" }}>Register</span></>
            ) : (
              <>Already have an account? <span onClick={() => setMode("login")} style={{ color: "#f59e0b", cursor: "pointer" }}>Sign In</span></>
            )}
          </div>

          <div style={{ marginTop: 20, padding: "14px", background: "rgba(245,158,11,0.07)", borderRadius: 10, border: "1px solid rgba(245,158,11,0.15)" }}>
            <div style={{ fontSize: 12, color: "#64748b", marginBottom: 6, fontWeight: 600 }}>🔑 Demo credentials</div>
            <div style={{ fontSize: 12, color: "#94a3b8", lineHeight: 1.8 }}>
              citizen@civicconnect.gov.in<br/>
              officer.roads@civicconnect.gov.in<br/>
              admin@civicconnect.gov.in<br/>
              <span style={{ color: "#475569" }}>Password: password123</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── SIDEBAR ──────────────────────────────────────────────────────────────────
function Sidebar({ role, page, setPage, open, setOpen, onLogout, user }) {
  const citizenNav = [
    { icon: "🏠", label: "Dashboard", page: "citizen-dashboard" },
    { icon: "📝", label: "File Complaint", page: "citizen-submit" },
    { icon: "📋", label: "My Complaints", page: "citizen-track" },
    { icon: "🤖", label: "AI Assistant", page: "citizen-chat" },
    { icon: "🗺️", label: "Public Map", page: "public-map" },
  ];
  const officerNav = [
    { icon: "🏠", label: "Dashboard", page: "officer-dashboard" },
    { icon: "🗺️", label: "Public Map", page: "public-map" },
  ];
  const adminNav = [
    { icon: "📊", label: "Analytics", page: "admin-dashboard" },
    { icon: "👮", label: "Officers", page: "admin-officers" },
    { icon: "🏛️", label: "Departments", page: "admin-departments" },
    { icon: "🗺️", label: "Public Map", page: "public-map" },
  ];
  const navItems = role === "citizen" ? citizenNav : role === "officer" ? officerNav : adminNav;

  return (
    <div className="sidebar-transition" style={{ width: open ? 240 : 64, background: "#070c18", borderRight: "1px solid #1e293b", display: "flex", flexDirection: "column", overflow: "hidden", flexShrink: 0 }}>
      <div style={{ padding: open ? "20px 20px 16px" : "20px 12px 16px", borderBottom: "1px solid #1e293b", display: "flex", alignItems: "center", gap: 12 }}>
        <div style={{ width: 36, height: 36, background: "linear-gradient(135deg,#f59e0b,#d97706)", borderRadius: 9, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 16, flexShrink: 0 }}>🏛️</div>
        {open && <span style={{ fontFamily: "'Sora',sans-serif", fontWeight: 700, fontSize: 16, whiteSpace: "nowrap" }}>CivicConnect</span>}
      </div>
      {open && user && (
        <div style={{ padding: "14px 16px", borderBottom: "1px solid #1e293b", display: "flex", alignItems: "center", gap: 10 }}>
          <div style={{ width: 34, height: 34, borderRadius: "50%", background: "linear-gradient(135deg,#f59e0b44,#d9770644)", border: "2px solid #f59e0b44", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 15, fontWeight: 700, color: "#f59e0b", flexShrink: 0 }}>{user.name?.[0]?.toUpperCase()}</div>
          <div style={{ overflow: "hidden" }}>
            <div style={{ fontSize: 13, fontWeight: 600, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{user.name}</div>
            <div style={{ fontSize: 11, color: "#f59e0b", textTransform: "uppercase", fontWeight: 600, letterSpacing: "0.05em" }}>{user.role}</div>
          </div>
        </div>
      )}
      <nav style={{ flex: 1, padding: "12px 8px", display: "flex", flexDirection: "column", gap: 4 }}>
        {navItems.map(item => (
          <div key={item.page} className={`nav-item ${page === item.page ? "active" : ""}`} onClick={() => setPage(item.page)} style={{ display: "flex", alignItems: "center", gap: 12, padding: open ? "10px 14px" : "10px", borderRadius: 9, color: "#64748b", fontSize: 14, fontWeight: 500, whiteSpace: "nowrap", borderLeft: page === item.page ? undefined : "3px solid transparent" }}>
            <span style={{ fontSize: 16, flexShrink: 0 }}>{item.icon}</span>
            {open && item.label}
          </div>
        ))}
      </nav>
      <div style={{ padding: "12px 8px", borderTop: "1px solid #1e293b" }}>
        <div className="nav-item" onClick={onLogout} style={{ display: "flex", alignItems: "center", gap: 12, padding: open ? "10px 14px" : "10px", borderRadius: 9, color: "#ef4444", fontSize: 14, fontWeight: 500 }}>
          <span style={{ fontSize: 16 }}>⎋</span>
          {open && "Logout"}
        </div>
      </div>
    </div>
  );
}

// ─── TOP BAR ──────────────────────────────────────────────────────────────────
function TopBar({ user, setPage, notifOpen, setNotifOpen, setSidebarOpen, sidebarOpen, page, notifications, unreadCount, onMarkRead }) {
  const titles = {
    "citizen-dashboard": "Dashboard", "citizen-track": "My Complaints", "citizen-submit": "File Complaint",
    "citizen-chat": "AI Assistant", "officer-dashboard": "Officer Dashboard", "admin-dashboard": "Analytics Overview",
    "admin-officers": "Manage Officers", "admin-departments": "Departments", "public-map": "Public Map",
    "complaint-detail": "Complaint Detail",
  };

  return (
    <div style={{ background: "#070c18", borderBottom: "1px solid #1e293b", padding: "14px 28px", display: "flex", alignItems: "center", justifyContent: "space-between", flexShrink: 0 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
        <button onClick={() => setSidebarOpen(p => !p)} style={{ background: "rgba(255,255,255,0.05)", border: "1px solid #1e293b", borderRadius: 8, color: "#64748b", padding: "7px 10px", cursor: "pointer", fontSize: 14 }}>☰</button>
        <div style={{ fontFamily: "'Sora',sans-serif", fontWeight: 700, fontSize: 18 }}>{titles[page] || "CivicConnect"}</div>
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 12, position: "relative" }}>
        <div style={{ position: "relative" }}>
          <button onClick={() => setNotifOpen(p => !p)} style={{ background: "rgba(255,255,255,0.05)", border: "1px solid #1e293b", borderRadius: 8, color: "#64748b", padding: "8px 12px", cursor: "pointer", fontSize: 16 }}>🔔</button>
          {unreadCount > 0 && <span style={{ position: "absolute", top: -4, right: -4, width: 17, height: 17, background: "#ef4444", borderRadius: "50%", fontSize: 10, fontWeight: 700, display: "flex", alignItems: "center", justifyContent: "center", color: "white" }}>{unreadCount > 9 ? "9+" : unreadCount}</span>}
        </div>
        {notifOpen && (
          <div style={{ position: "absolute", top: 44, right: 0, width: 340, background: "#111827", border: "1px solid #1e293b", borderRadius: 12, zIndex: 999, overflow: "hidden" }}>
            <div style={{ padding: "14px 16px", borderBottom: "1px solid #1e293b", fontWeight: 600, fontSize: 14, display: "flex", justifyContent: "space-between" }}>
              Notifications
              {unreadCount > 0 && <span onClick={async () => { await notificationsAPI.markAllRead(); }} style={{ fontSize: 12, color: "#f59e0b", cursor: "pointer" }}>Mark all read</span>}
            </div>
            {notifications.length === 0 ? (
              <div style={{ padding: "24px", textAlign: "center", color: "#475569", fontSize: 14 }}>No notifications</div>
            ) : notifications.slice(0, 8).map(n => (
              <div key={n.id} onClick={() => onMarkRead(n.id)} style={{ padding: "12px 16px", borderBottom: "1px solid #1e293b", display: "flex", gap: 12, cursor: "pointer", background: n.is_read ? "transparent" : "rgba(245,158,11,0.03)", transition: "background 0.15s" }}>
                <span style={{ width: 28, height: 28, background: "rgba(245,158,11,0.15)", borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 13, flexShrink: 0, color: "#f59e0b" }}>
                  {n.type === "success" ? "✓" : n.type === "error" ? "⚠" : "ℹ"}
                </span>
                <div>
                  <div style={{ fontSize: 13, fontWeight: n.is_read ? 400 : 600, lineHeight: 1.4 }}>{n.title}</div>
                  <div style={{ fontSize: 12, color: "#475569", marginTop: 2, lineHeight: 1.4 }}>{n.message.slice(0, 80)}{n.message.length > 80 ? "..." : ""}</div>
                </div>
              </div>
            ))}
          </div>
        )}
        {user && <div style={{ width: 34, height: 34, borderRadius: "50%", background: "linear-gradient(135deg,#f59e0b44,#d9770644)", border: "2px solid #f59e0b55", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 700, color: "#f59e0b", fontSize: 14 }}>{user.name?.[0]?.toUpperCase()}</div>}
      </div>
    </div>
  );
}

// ─── CITIZEN DASHBOARD ────────────────────────────────────────────────────────
function CitizenDashboard({ complaints, setPage, user, loading }) {
  const total = complaints.length;
  const resolved = complaints.filter(c => c.status === "resolved" || c.status === "closed").length;
  const inProgress = complaints.filter(c => c.status === "in_progress").length;
  const critical = complaints.filter(c => c.priority === "critical").length;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
      <div style={{ background: "linear-gradient(135deg,#1e293b,#111827)", border: "1px solid #334155", borderRadius: 16, padding: "28px 32px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div>
          <div style={{ color: "#94a3b8", fontSize: 14, marginBottom: 6 }}>Welcome back,</div>
          <div style={{ fontFamily: "'Sora',sans-serif", fontSize: 28, fontWeight: 700 }}>{user?.name} 👋</div>
          <div style={{ color: "#64748b", fontSize: 14, marginTop: 6 }}>You have {inProgress} active complaint{inProgress !== 1 ? "s" : ""} being processed</div>
        </div>
        <button className="btn-primary" onClick={() => setPage("citizen-submit")} style={{ padding: "14px 28px", borderRadius: 10, fontSize: 15 }}>+ File New Complaint</button>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: 16 }}>
        {[
          { label: "Total Filed", value: total, icon: "📋", color: "#3b82f6" },
          { label: "Resolved", value: resolved, icon: "✓", color: "#22c55e" },
          { label: "In Progress", value: inProgress, icon: "⚙", color: "#f59e0b" },
          { label: "Critical", value: critical, icon: "🚨", color: "#ef4444" },
        ].map(s => (
          <div key={s.label} className="card hover-lift" style={{ padding: "22px 20px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
              <div>
                <div style={{ color: "#64748b", fontSize: 13, marginBottom: 8 }}>{s.label}</div>
                <div style={{ fontFamily: "'Sora',sans-serif", fontSize: 32, fontWeight: 800, color: s.color }}>
                  {loading ? <span className="shimmer" style={{ display: "inline-block", width: 40, height: 32, borderRadius: 6 }} /> : s.value}
                </div>
              </div>
              <div style={{ fontSize: 22, background: `${s.color}18`, padding: 10, borderRadius: 10 }}>{s.icon}</div>
            </div>
          </div>
        ))}
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1.5fr 1fr", gap: 20 }}>
        <div className="card" style={{ padding: 24 }}>
          <div style={{ fontFamily: "'Sora',sans-serif", fontWeight: 600, fontSize: 16, marginBottom: 18, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            Recent Complaints
            <button className="btn-secondary" onClick={() => setPage("citizen-track")} style={{ padding: "6px 14px", borderRadius: 7, fontSize: 13 }}>View All</button>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            {loading ? Array(3).fill(0).map((_, i) => (
              <div key={i} className="shimmer" style={{ height: 60, borderRadius: 10 }} />
            )) : complaints.slice(0, 4).map(c => (
              <div key={c.id} style={{ display: "flex", alignItems: "center", gap: 14, padding: "12px 14px", background: "#0a0f1e", borderRadius: 10, border: "1px solid #1e293b" }}>
                <span style={{ fontSize: 22 }}>{DEPT_ICONS[c.department] || "📋"}</span>
                <div style={{ flex: 1, overflow: "hidden" }}>
                  <div style={{ fontSize: 14, fontWeight: 500, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{c.title}</div>
                  <div style={{ fontSize: 12, color: "#475569", marginTop: 2 }}>{c.ticket_id} · {c.created_at?.split("T")[0]}</div>
                </div>
                <StatusBadge status={c.status} />
              </div>
            ))}
            {!loading && complaints.length === 0 && (
              <div style={{ textAlign: "center", color: "#475569", padding: "30px 0", fontSize: 14 }}>
                No complaints yet. <span onClick={() => setPage("citizen-submit")} style={{ color: "#f59e0b", cursor: "pointer" }}>File your first one →</span>
              </div>
            )}
          </div>
        </div>

        <div className="card" style={{ padding: 24 }}>
          <div style={{ fontFamily: "'Sora',sans-serif", fontWeight: 600, fontSize: 16, marginBottom: 18 }}>Quick Actions</div>
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {[
              { icon: "🤖", label: "Chat with AI Assistant", sub: "Auto-classify your issue", page: "citizen-chat", accent: "#f59e0b" },
              { icon: "📍", label: "Report Near Me", sub: "Auto-detect location", page: "citizen-submit", accent: "#3b82f6" },
              { icon: "🗺️", label: "View Public Map", sub: "See issues in your area", page: "public-map", accent: "#22c55e" },
            ].map(a => (
              <div key={a.label} onClick={() => setPage(a.page)} style={{ display: "flex", alignItems: "center", gap: 14, padding: 14, background: "#0a0f1e", border: "1px solid #1e293b", borderRadius: 10, cursor: "pointer", transition: "all 0.2s" }} className="hover-lift">
                <div style={{ width: 38, height: 38, background: `${a.accent}18`, borderRadius: 9, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 18 }}>{a.icon}</div>
                <div>
                  <div style={{ fontSize: 14, fontWeight: 500 }}>{a.label}</div>
                  <div style={{ fontSize: 12, color: "#475569" }}>{a.sub}</div>
                </div>
                <span style={{ marginLeft: "auto", color: "#334155" }}>→</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── TRACK COMPLAINTS ─────────────────────────────────────────────────────────
function TrackComplaints({ complaints, filterStatus, setFilterStatus, setSelectedComplaint, setPage, loading }) {
  const filtered = filterStatus === "all" ? complaints : complaints.filter(c => c.status === filterStatus);
  const statusTabs = ["all", "submitted", "verified", "in_progress", "resolved", "closed"];

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        {statusTabs.map(s => (
          <button key={s} onClick={() => setFilterStatus(s)} style={{ padding: "8px 16px", borderRadius: 20, border: `1px solid ${filterStatus === s ? "#f59e0b" : "#1e293b"}`, background: filterStatus === s ? "rgba(245,158,11,0.15)" : "transparent", color: filterStatus === s ? "#f59e0b" : "#64748b", cursor: "pointer", fontSize: 13, fontWeight: 500, transition: "all 0.2s", textTransform: "capitalize" }}>
            {s === "all" ? `All (${complaints.length})` : `${STATUS_CONFIG[s]?.label} (${complaints.filter(c => c.status === s).length})`}
          </button>
        ))}
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
        {loading ? Array(3).fill(0).map((_, i) => <div key={i} className="shimmer" style={{ height: 100, borderRadius: 12 }} />) :
          filtered.map(c => (
            <div key={c.id} className="card hover-lift" style={{ padding: "20px 24px", cursor: "pointer" }} onClick={() => { setSelectedComplaint(c); setPage("complaint-detail"); }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                <div style={{ display: "flex", gap: 14, flex: 1 }}>
                  <div style={{ fontSize: 28, flexShrink: 0 }}>{DEPT_ICONS[c.department] || "📋"}</div>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontFamily: "'Sora',sans-serif", fontWeight: 600, fontSize: 16, marginBottom: 4 }}>{c.title}</div>
                    <div style={{ color: "#64748b", fontSize: 13, marginBottom: 10, lineHeight: 1.5 }}>{(c.description || "").slice(0, 120)}{(c.description || "").length > 120 ? "..." : ""}</div>
                    <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
                      <span style={{ fontSize: 12, color: "#475569" }}>🎫 {c.ticket_id}</span>
                      <span style={{ fontSize: 12, color: "#475569" }}>📅 {c.created_at?.split("T")[0]}</span>
                      {c.address && <span style={{ fontSize: 12, color: "#475569" }}>📍 {c.address}</span>}
                      <span style={{ fontSize: 12, color: "#3b82f6" }}>▲ {c.upvotes}</span>
                    </div>
                  </div>
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: 8, alignItems: "flex-end", flexShrink: 0, marginLeft: 16 }}>
                  <StatusBadge status={c.status} />
                  <PriorityBadge priority={c.priority} />
                </div>
              </div>
              {/* Progress bar */}
              <div style={{ marginTop: 16, paddingTop: 16, borderTop: "1px solid #1e293b" }}>
                <div style={{ display: "flex", gap: 6 }}>
                  {["submitted","verified","in_progress","resolved","closed"].map((s, i) => {
                    const cfg = STATUS_CONFIG[s];
                    const current = STATUS_CONFIG[c.status]?.step ?? 0;
                    return (
                      <div key={s} style={{ flex: 1, height: 4, borderRadius: 2, background: i <= current ? cfg.color : "#1e293b", transition: "background 0.3s" }} />
                    );
                  })}
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", marginTop: 6, fontSize: 11, color: "#334155" }}>
                  <span>Submitted</span><span>Verified</span><span>In Progress</span><span>Resolved</span><span>Closed</span>
                </div>
              </div>
            </div>
          ))}
        {!loading && filtered.length === 0 && (
          <div style={{ textAlign: "center", padding: "60px 0", color: "#475569" }}>
            <div style={{ fontSize: 40, marginBottom: 12 }}>📭</div>
            <div>No complaints found for this filter.</div>
          </div>
        )}
      </div>
    </div>
  );
}

// ─── COMPLAINT DETAIL ─────────────────────────────────────────────────────────
function ComplaintDetail({ complaint, user, setPage, showToast, setComplaints, complaints }) {
  const [detail, setDetail] = useState(complaint);
  const [updating, setUpdating] = useState(false);
  const [comment, setComment] = useState("");
  const [newStatus, setNewStatus] = useState("");

  useEffect(() => {
    if (complaint?.id) {
      complaintsAPI.get(complaint.id).then(setDetail).catch(() => {});
    }
  }, [complaint?.id]);

  if (!detail) return <div style={{ color: "#475569", padding: 40, textAlign: "center" }}>Select a complaint to view details.</div>;

  const handleStatusUpdate = async () => {
    if (!newStatus) return;
    setUpdating(true);
    try {
      const updated = await complaintsAPI.updateStatus(detail.id, newStatus, comment);
      setDetail(updated);
      setComplaints(prev => prev.map(c => c.id === updated.id ? updated : c));
      showToast("Status updated successfully!");
      setComment("");
      setNewStatus("");
    } catch (e) {
      showToast(e.message || "Update failed", "error");
    } finally {
      setUpdating(false);
    }
  };

  const handleUpvote = async () => {
    try {
      const res = await complaintsAPI.upvote(detail.id);
      setDetail(p => ({ ...p, upvotes: res.upvotes }));
    } catch {}
  };

  const updates = detail.updates || [];
  const statusFlow = ["submitted", "verified", "in_progress", "resolved", "closed"];
  const isOfficerOrAdmin = user?.role === "officer" || user?.role === "admin";
  const currentStep = STATUS_CONFIG[detail.status]?.step ?? 0;

  const nextStatusOptions = {
    submitted: ["verified"],
    verified: ["in_progress"],
    in_progress: ["resolved"],
    resolved: ["closed"],
    closed: [],
  };
  const nextOptions = user?.role === "admin"
    ? statusFlow.filter(s => s !== detail.status)
    : nextStatusOptions[detail.status] || [];

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
      <button onClick={() => setPage(user?.role === "officer" ? "officer-dashboard" : "citizen-track")} style={{ display: "flex", alignItems: "center", gap: 8, background: "transparent", border: "none", color: "#64748b", cursor: "pointer", fontSize: 14, width: "fit-content" }}>
        ← Back
      </button>

      <div className="card" style={{ padding: 28 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 20 }}>
          <div>
            <div style={{ display: "flex", gap: 10, alignItems: "center", marginBottom: 8 }}>
              <span style={{ fontSize: 28 }}>{DEPT_ICONS[detail.department] || "📋"}</span>
              <StatusBadge status={detail.status} />
              <PriorityBadge priority={detail.priority} />
              {detail.is_escalated && <span style={{ padding: "4px 10px", background: "#3b0764", border: "1px solid #ef444455", color: "#ef4444", borderRadius: 6, fontSize: 12, fontWeight: 600 }}>🚨 ESCALATED</span>}
            </div>
            <div style={{ fontFamily: "'Sora',sans-serif", fontSize: 22, fontWeight: 700, marginBottom: 6 }}>{detail.title}</div>
            <div style={{ color: "#64748b", fontSize: 14 }}>🎫 {detail.ticket_id} · 📅 {detail.created_at?.split("T")[0]}</div>
          </div>
          <button onClick={handleUpvote} style={{ display: "flex", alignItems: "center", gap: 6, background: "rgba(59,130,246,0.1)", border: "1px solid rgba(59,130,246,0.3)", borderRadius: 8, color: "#3b82f6", padding: "8px 14px", cursor: "pointer", fontSize: 14, fontWeight: 600 }}>
            ▲ {detail.upvotes}
          </button>
        </div>

        {/* Progress */}
        <div style={{ marginBottom: 24 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 0, marginBottom: 8 }}>
            {statusFlow.map((s, i) => (
              <div key={s} style={{ display: "flex", alignItems: "center", flex: i < statusFlow.length - 1 ? 1 : "none" }}>
                <div style={{ width: 30, height: 30, borderRadius: "50%", background: i <= currentStep ? STATUS_CONFIG[s].color : "#1e293b", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 12, fontWeight: 700, color: i <= currentStep ? "#0a0f1e" : "#475569", border: `2px solid ${i <= currentStep ? STATUS_CONFIG[s].color : "#334155"}`, flexShrink: 0 }}>
                  {i < currentStep ? "✓" : i + 1}
                </div>
                {i < statusFlow.length - 1 && <div style={{ flex: 1, height: 2, background: i < currentStep ? STATUS_CONFIG[statusFlow[i + 1]].color : "#1e293b" }} />}
              </div>
            ))}
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11, color: "#475569" }}>
            {statusFlow.map(s => <span key={s} style={{ color: s === detail.status ? "#f59e0b" : undefined }}>{STATUS_CONFIG[s].label}</span>)}
          </div>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, marginBottom: 20 }}>
          <div>
            <div style={{ fontSize: 12, color: "#64748b", marginBottom: 4 }}>Description</div>
            <div style={{ fontSize: 14, lineHeight: 1.6 }}>{detail.description}</div>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {detail.address && <div><span style={{ fontSize: 12, color: "#64748b" }}>📍 Location: </span><span style={{ fontSize: 14 }}>{detail.address}</span></div>}
            {detail.landmark && <div><span style={{ fontSize: 12, color: "#64748b" }}>🏷️ Landmark: </span><span style={{ fontSize: 14 }}>{detail.landmark}</span></div>}
            {detail.assigned_officer && <div><span style={{ fontSize: 12, color: "#64748b" }}>👮 Assigned: </span><span style={{ fontSize: 14 }}>{detail.assigned_officer.user?.name}</span></div>}
            {detail.ai_category && <div><span style={{ fontSize: 12, color: "#64748b" }}>🤖 AI Category: </span><span style={{ fontSize: 14, color: "#f59e0b" }}>{detail.ai_category}</span></div>}
          </div>
        </div>

        {/* Images */}
        {detail.image_urls?.length > 0 && (
          <div style={{ marginBottom: 20 }}>
            <div style={{ fontSize: 13, color: "#64748b", marginBottom: 10 }}>Attached Photos</div>
            <div style={{ display: "flex", gap: 10 }}>
              {detail.image_urls.map((url, i) => (
                <img key={i} src={url} alt="complaint" style={{ width: 100, height: 80, objectFit: "cover", borderRadius: 8, border: "1px solid #1e293b" }} />
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Officer status update panel */}
      {isOfficerOrAdmin && nextOptions.length > 0 && (
        <div className="card" style={{ padding: 24 }}>
          <div style={{ fontFamily: "'Sora',sans-serif", fontWeight: 600, fontSize: 16, marginBottom: 16 }}>Update Status</div>
          <div style={{ display: "flex", gap: 10, marginBottom: 14 }}>
            {nextOptions.map(s => (
              <button key={s} onClick={() => setNewStatus(s)} style={{ padding: "8px 16px", borderRadius: 8, border: `1px solid ${newStatus === s ? STATUS_CONFIG[s]?.color || "#f59e0b" : "#1e293b"}`, background: newStatus === s ? `${STATUS_CONFIG[s]?.bg || "#1e293b"}` : "transparent", color: newStatus === s ? STATUS_CONFIG[s]?.color || "#f59e0b" : "#64748b", cursor: "pointer", fontSize: 13, fontWeight: 500, textTransform: "capitalize" }}>
                {s.replace("_", " ")}
              </button>
            ))}
          </div>
          <textarea className="input-field" value={comment} onChange={e => setComment(e.target.value)} placeholder="Add a comment (optional)..." style={{ width: "100%", padding: "10px 14px", borderRadius: 9, resize: "vertical", minHeight: 80, fontSize: 14, marginBottom: 12 }} />
          <button className="btn-primary" onClick={handleStatusUpdate} disabled={!newStatus || updating} style={{ padding: "10px 24px", borderRadius: 9, fontSize: 14 }}>
            {updating ? "Updating..." : "Update Status"}
          </button>
        </div>
      )}

      {/* Updates timeline */}
      <div className="card" style={{ padding: 24 }}>
        <div style={{ fontFamily: "'Sora',sans-serif", fontWeight: 600, fontSize: 16, marginBottom: 20 }}>Activity Timeline</div>
        <div style={{ display: "flex", flexDirection: "column", gap: 0 }}>
          {updates.map((u, i) => {
            const cfg = STATUS_CONFIG[u.status] || STATUS_CONFIG.submitted;
            return (
              <div key={u.id} style={{ display: "flex", gap: 16, paddingBottom: i < updates.length - 1 ? 20 : 0 }}>
                <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
                  <div style={{ width: 32, height: 32, borderRadius: "50%", background: cfg.bg, border: `2px solid ${cfg.color}`, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                    <div style={{ width: 10, height: 10, borderRadius: "50%", background: cfg.color }} />
                  </div>
                  {i < updates.length - 1 && <div style={{ width: 2, flex: 1, background: "#1e293b", marginTop: 4 }} />}
                </div>
                <div style={{ paddingBottom: i < updates.length - 1 ? 16 : 0 }}>
                  <div style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 4 }}>
                    <span style={{ fontSize: 13, fontWeight: 600, color: cfg.color, textTransform: "capitalize" }}>{u.status.replace("_", " ")}</span>
                    <span style={{ fontSize: 12, color: "#334155" }}>· {u.created_at?.split("T")[0]}</span>
                    {u.updated_by && <span style={{ fontSize: 12, color: "#475569" }}>by {u.updated_by.name}</span>}
                  </div>
                  <div style={{ fontSize: 13, color: "#94a3b8", lineHeight: 1.5 }}>{u.comment}</div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

// ─── SUBMIT COMPLAINT ─────────────────────────────────────────────────────────
function SubmitComplaint({ step, setStep, formData, setFormData, onSubmit }) {
  const update = (k, v) => setFormData(p => ({ ...p, [k]: v }));
  const steps = ["Details", "Location", "Review"];
  const [locLoading, setLocLoading] = useState(false);

  const detectLocation = () => {
    setLocLoading(true);
    navigator.geolocation?.getCurrentPosition(
      pos => {
        update("latitude", pos.coords.latitude);
        update("longitude", pos.coords.longitude);
        update("address", `GPS: ${pos.coords.latitude.toFixed(4)}, ${pos.coords.longitude.toFixed(4)}`);
        setLocLoading(false);
      },
      () => setLocLoading(false)
    );
  };

  const handleFiles = (e) => {
    const files = Array.from(e.target.files || []);
    update("images", files);
  };

  return (
    <div style={{ maxWidth: 680, margin: "0 auto" }}>
      {/* Step indicator */}
      <div style={{ display: "flex", alignItems: "center", marginBottom: 32 }}>
        {steps.map((s, i) => (
          <div key={s} style={{ display: "flex", alignItems: "center", flex: i < steps.length - 1 ? 1 : "none" }}>
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 8 }}>
              <div style={{ width: 36, height: 36, borderRadius: "50%", background: step > i + 1 ? "#22c55e" : step === i + 1 ? "linear-gradient(135deg,#f59e0b,#d97706)" : "#1e293b", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 14, fontWeight: 700, color: step >= i + 1 ? "#0a0f1e" : "#64748b", border: step === i + 1 ? "none" : "1px solid #334155", transition: "all 0.3s" }}>
                {step > i + 1 ? "✓" : i + 1}
              </div>
              <div style={{ fontSize: 12, color: step === i + 1 ? "#f59e0b" : "#475569", fontWeight: step === i + 1 ? 600 : 400, whiteSpace: "nowrap" }}>{s}</div>
            </div>
            {i < steps.length - 1 && <div style={{ flex: 1, height: 2, background: step > i + 1 ? "#22c55e" : "#1e293b", margin: "0 10px", marginBottom: 24, transition: "background 0.3s" }} />}
          </div>
        ))}
      </div>

      <div className="card" style={{ padding: 36 }}>
        {step === 1 && (
          <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
            <div style={{ fontFamily: "'Sora',sans-serif", fontSize: 20, fontWeight: 700, marginBottom: 4 }}>Describe your complaint</div>
            <div>
              <label style={{ fontSize: 13, color: "#64748b", display: "block", marginBottom: 8 }}>Department *</label>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: 10 }}>
                {Object.entries(DEPT_ICONS).map(([d, icon]) => (
                  <div key={d} onClick={() => update("department", d)} style={{ padding: "14px 10px", textAlign: "center", background: formData.department === d ? "rgba(245,158,11,0.15)" : "#0a0f1e", border: `1px solid ${formData.department === d ? "#f59e0b" : "#1e293b"}`, borderRadius: 10, cursor: "pointer", transition: "all 0.2s" }}>
                    <div style={{ fontSize: 24, marginBottom: 4 }}>{icon}</div>
                    <div style={{ fontSize: 12, color: formData.department === d ? "#f59e0b" : "#64748b", fontWeight: 500 }}>{d}</div>
                  </div>
                ))}
              </div>
            </div>
            <div>
              <label style={{ fontSize: 13, color: "#64748b", display: "block", marginBottom: 8 }}>Complaint Title *</label>
              <input className="input-field" value={formData.title} onChange={e => update("title", e.target.value)} style={{ width: "100%", padding: "12px 14px", borderRadius: 10, fontSize: 14 }} placeholder="Brief title of the issue" />
            </div>
            <div>
              <label style={{ fontSize: 13, color: "#64748b", display: "block", marginBottom: 8 }}>Detailed Description *</label>
              <textarea className="input-field" value={formData.description} onChange={e => update("description", e.target.value)} style={{ width: "100%", padding: "12px 14px", borderRadius: 10, resize: "vertical", minHeight: 110, fontSize: 14 }} placeholder="Describe the issue in detail..." />
            </div>
            <div>
              <label style={{ fontSize: 13, color: "#64748b", display: "block", marginBottom: 8 }}>Priority</label>
              <div style={{ display: "flex", gap: 10 }}>
                {Object.entries(PRIORITY_CONFIG).map(([p, cfg]) => (
                  <div key={p} onClick={() => update("priority", p)} style={{ flex: 1, padding: 10, textAlign: "center", background: formData.priority === p ? cfg.bg : "#0a0f1e", border: `1px solid ${formData.priority === p ? cfg.color : "#1e293b"}`, borderRadius: 9, cursor: "pointer", transition: "all 0.2s" }}>
                    <div style={{ fontSize: 13, fontWeight: 600, color: formData.priority === p ? cfg.color : "#64748b", textTransform: "capitalize" }}>{p}</div>
                  </div>
                ))}
              </div>
            </div>
            <div>
              <label style={{ fontSize: 13, color: "#64748b", display: "block", marginBottom: 8 }}>Upload Photos</label>
              <label style={{ border: "2px dashed #1e293b", borderRadius: 12, padding: 28, textAlign: "center", cursor: "pointer", display: "block", transition: "border-color 0.2s" }} onMouseEnter={e => e.currentTarget.style.borderColor = "#f59e0b"} onMouseLeave={e => e.currentTarget.style.borderColor = "#1e293b"}>
                <div style={{ fontSize: 28, marginBottom: 8 }}>📷</div>
                <div style={{ color: "#64748b", fontSize: 14 }}>
                  {formData.images?.length > 0 ? `${formData.images.length} file(s) selected` : "Click to upload photos"}
                </div>
                <div style={{ color: "#334155", fontSize: 12, marginTop: 4 }}>Max 5MB per image · JPG, PNG, WEBP</div>
                <input type="file" accept="image/*" multiple onChange={handleFiles} style={{ display: "none" }} />
              </label>
            </div>
            <button className="btn-primary" onClick={() => setStep(2)} style={{ padding: 13, borderRadius: 10, fontSize: 15, width: "100%" }} disabled={!formData.title || !formData.department || !formData.description}>
              Continue →
            </button>
          </div>
        )}

        {step === 2 && (
          <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
            <div style={{ fontFamily: "'Sora',sans-serif", fontSize: 20, fontWeight: 700 }}>Location Details</div>
            <button onClick={detectLocation} disabled={locLoading} style={{ display: "flex", alignItems: "center", gap: 10, padding: "14px 18px", background: "rgba(59,130,246,0.1)", border: "1px solid rgba(59,130,246,0.3)", borderRadius: 10, color: "#3b82f6", cursor: "pointer", fontSize: 14, fontWeight: 500 }}>
              <span>📍</span> {locLoading ? "Detecting..." : "Auto-detect my current location"}
            </button>
            <div>
              <label style={{ fontSize: 13, color: "#64748b", display: "block", marginBottom: 8 }}>Address *</label>
              <input className="input-field" value={formData.address} onChange={e => update("address", e.target.value)} style={{ width: "100%", padding: "12px 14px", borderRadius: 10, fontSize: 14 }} placeholder="Street address or area name" />
            </div>
            <div>
              <label style={{ fontSize: 13, color: "#64748b", display: "block", marginBottom: 8 }}>Landmark (optional)</label>
              <input className="input-field" value={formData.landmark} onChange={e => update("landmark", e.target.value)} style={{ width: "100%", padding: "12px 14px", borderRadius: 10, fontSize: 14 }} placeholder="Nearest landmark or cross street" />
            </div>
            <div style={{ background: "#0a0f1e", border: "1px solid #1e293b", borderRadius: 12, height: 200, display: "flex", alignItems: "center", justifyContent: "center", flexDirection: "column", gap: 10 }}>
              <span style={{ fontSize: 40 }}>🗺️</span>
              <span style={{ color: "#475569", fontSize: 14 }}>Map view · Click to pin location</span>
              {formData.latitude && <span style={{ color: "#22c55e", fontSize: 12 }}>📍 GPS: {formData.latitude?.toFixed(4)}, {formData.longitude?.toFixed(4)}</span>}
            </div>
            <div style={{ display: "flex", gap: 12 }}>
              <button className="btn-secondary" onClick={() => setStep(1)} style={{ flex: 1, padding: 13, borderRadius: 10, fontSize: 15 }}>← Back</button>
              <button className="btn-primary" onClick={() => setStep(3)} style={{ flex: 2, padding: 13, borderRadius: 10, fontSize: 15 }} disabled={!formData.address}>Review →</button>
            </div>
          </div>
        )}

        {step === 3 && (
          <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
            <div style={{ fontFamily: "'Sora',sans-serif", fontSize: 20, fontWeight: 700, marginBottom: 4 }}>Review & Submit</div>
            <div style={{ background: "rgba(245,158,11,0.07)", border: "1px solid rgba(245,158,11,0.2)", borderRadius: 12, padding: 20 }}>
              <div style={{ display: "grid", gap: 14 }}>
                {[
                  { l: "Department", v: `${DEPT_ICONS[formData.department] || ""} ${formData.department}` },
                  { l: "Title", v: formData.title },
                  { l: "Priority", v: formData.priority?.toUpperCase() },
                  { l: "Description", v: formData.description },
                  { l: "Location", v: formData.address || "Not specified" },
                  { l: "Photos", v: formData.images?.length > 0 ? `${formData.images.length} file(s) attached` : "None" },
                ].map(row => (
                  <div key={row.l} style={{ display: "grid", gridTemplateColumns: "120px 1fr", gap: 12 }}>
                    <span style={{ fontSize: 13, color: "#64748b" }}>{row.l}</span>
                    <span style={{ fontSize: 14, fontWeight: 500 }}>{row.v || "—"}</span>
                  </div>
                ))}
              </div>
            </div>
            <div style={{ background: "rgba(34,197,94,0.08)", border: "1px solid rgba(34,197,94,0.2)", borderRadius: 10, padding: "12px 16px", fontSize: 13, color: "#22c55e" }}>
              🤖 AI Analysis: This complaint will be routed to {formData.department || "the relevant"} department with {formData.priority} priority.
            </div>
            <div style={{ display: "flex", gap: 12 }}>
              <button className="btn-secondary" onClick={() => setStep(2)} style={{ flex: 1, padding: 13, borderRadius: 10, fontSize: 15 }}>← Back</button>
              <button className="btn-primary" onClick={onSubmit} style={{ flex: 2, padding: 13, borderRadius: 10, fontSize: 15 }}>Submit Complaint 🚀</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ─── CHATBOT ──────────────────────────────────────────────────────────────────
function ChatBot({ messages, input, setInput, onSend, loading, setPage }) {
  const bottomRef = useRef(null);
  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages, loading]);

  const formatText = (text) => {
    return text.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>').replace(/\n/g, '<br/>');
  };

  return (
    <div style={{ maxWidth: 700, margin: "0 auto", display: "flex", flexDirection: "column", height: "calc(100vh - 160px)" }}>
      <div className="card" style={{ padding: "18px 24px", marginBottom: 16, display: "flex", alignItems: "center", gap: 14 }}>
        <div style={{ width: 42, height: 42, background: "linear-gradient(135deg,#f59e0b,#d97706)", borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 20 }}>🤖</div>
        <div>
          <div style={{ fontFamily: "'Sora',sans-serif", fontWeight: 700, fontSize: 16 }}>CivicAI Assistant</div>
          <div style={{ fontSize: 12, color: "#22c55e", display: "flex", alignItems: "center", gap: 4 }}>
            <span className="pulse-dot" style={{ width: 6, height: 6, background: "#22c55e", borderRadius: "50%", display: "inline-block" }} /> Online
          </div>
        </div>
        <button className="btn-primary" onClick={() => setPage("citizen-submit")} style={{ marginLeft: "auto", padding: "8px 16px", borderRadius: 8, fontSize: 13 }}>
          Go to Form →
        </button>
      </div>

      <div style={{ flex: 1, overflowY: "auto", display: "flex", flexDirection: "column", gap: 14, paddingRight: 4 }}>
        {messages.map((m, i) => (
          <div key={i} style={{ display: "flex", justifyContent: m.role === "user" ? "flex-end" : "flex-start" }}>
            {m.role === "ai" && (
              <div style={{ width: 32, height: 32, background: "linear-gradient(135deg,#f59e0b44,#d9770644)", borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 14, marginRight: 10, flexShrink: 0, marginTop: 4 }}>🤖</div>
            )}
            <div style={{ maxWidth: "75%", padding: "14px 18px", borderRadius: m.role === "user" ? "18px 18px 4px 18px" : "18px 18px 18px 4px", background: m.role === "user" ? "linear-gradient(135deg,#f59e0b,#d97706)" : "#111827", color: m.role === "user" ? "#0a0f1e" : "#f1f5f9", fontSize: 14, lineHeight: 1.6, border: m.role === "ai" ? "1px solid #1e293b" : "none" }}>
              <span dangerouslySetInnerHTML={{ __html: formatText(m.text) }} />
              {m.autofill && (
                <div style={{ marginTop: 10, paddingTop: 10, borderTop: "1px solid rgba(255,255,255,0.1)", fontSize: 12, color: "#22c55e" }}>
                  ✓ Form pre-filled with {m.autofill.department} · {m.autofill.priority}
                </div>
              )}
            </div>
          </div>
        ))}
        {loading && (
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <div style={{ width: 32, height: 32, background: "linear-gradient(135deg,#f59e0b44,#d9770644)", borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 14 }}>🤖</div>
            <div style={{ padding: "14px 18px", background: "#111827", borderRadius: "18px 18px 18px 4px", border: "1px solid #1e293b", display: "flex", gap: 6, alignItems: "center" }}>
              {[0, 1, 2].map(d => <div key={d} style={{ width: 8, height: 8, borderRadius: "50%", background: "#f59e0b", animation: `pulse 1.4s ${d * 0.2}s infinite` }} />)}
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      <div style={{ display: "flex", gap: 10, marginTop: 16 }}>
        <input className="input-field" value={input} onChange={e => setInput(e.target.value)} onKeyDown={e => e.key === "Enter" && !e.shiftKey && onSend()} placeholder="Describe your civic issue..." style={{ flex: 1, padding: "14px 16px", borderRadius: 12, fontSize: 14 }} />
        <button className="btn-primary" onClick={onSend} disabled={!input.trim() || loading} style={{ padding: "14px 20px", borderRadius: 12, fontSize: 16 }}>→</button>
      </div>

      <div style={{ display: "flex", gap: 8, marginTop: 10, flexWrap: "wrap" }}>
        {["There's a pothole on my street", "Street light not working", "Sewage overflow", "Garbage not collected"].map(s => (
          <button key={s} onClick={() => { setInput(s); }} style={{ padding: "6px 12px", background: "rgba(245,158,11,0.1)", border: "1px solid rgba(245,158,11,0.25)", borderRadius: 16, color: "#f59e0b", fontSize: 12, cursor: "pointer" }}>{s}</button>
        ))}
      </div>
    </div>
  );
}

// ─── OFFICER DASHBOARD ────────────────────────────────────────────────────────
function OfficerDashboard({ complaints, setComplaints, setSelectedComplaint, setPage, showToast, user, loading }) {
  const [search, setSearch] = useState("");
  const [filterSt, setFilterSt] = useState("all");

  const filtered = complaints.filter(c => {
    const matchSearch = !search || c.title.toLowerCase().includes(search.toLowerCase()) || c.ticket_id?.toLowerCase().includes(search.toLowerCase());
    const matchStatus = filterSt === "all" || c.status === filterSt;
    return matchSearch && matchStatus;
  });

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: 14 }}>
        {[
          { l: "Total Assigned", v: complaints.length, c: "#3b82f6" },
          { l: "In Progress", v: complaints.filter(c => c.status === "in_progress").length, c: "#f59e0b" },
          { l: "Resolved", v: complaints.filter(c => c.status === "resolved").length, c: "#22c55e" },
          { l: "Critical", v: complaints.filter(c => c.priority === "critical").length, c: "#ef4444" },
        ].map(s => (
          <div key={s.l} className="card" style={{ padding: "20px 18px" }}>
            <div style={{ color: "#64748b", fontSize: 12, marginBottom: 6 }}>{s.l}</div>
            <div style={{ fontFamily: "'Sora',sans-serif", fontSize: 28, fontWeight: 800, color: s.c }}>{s.v}</div>
          </div>
        ))}
      </div>

      <div className="card" style={{ padding: 24 }}>
        <div style={{ display: "flex", gap: 12, marginBottom: 20, flexWrap: "wrap" }}>
          <input className="input-field" value={search} onChange={e => setSearch(e.target.value)} placeholder="Search by title or ID..." style={{ flex: 1, padding: "10px 14px", borderRadius: 9, fontSize: 14, minWidth: 200 }} />
          {["all", "submitted", "verified", "in_progress", "resolved"].map(s => (
            <button key={s} onClick={() => setFilterSt(s)} style={{ padding: "8px 14px", borderRadius: 8, border: `1px solid ${filterSt === s ? "#f59e0b" : "#1e293b"}`, background: filterSt === s ? "rgba(245,158,11,0.15)" : "transparent", color: filterSt === s ? "#f59e0b" : "#64748b", cursor: "pointer", fontSize: 12, fontWeight: 500, textTransform: "capitalize" }}>
              {s === "all" ? "All" : s.replace("_", " ")}
            </button>
          ))}
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {loading ? Array(4).fill(0).map((_, i) => <div key={i} className="shimmer" style={{ height: 80, borderRadius: 10 }} />) :
            filtered.map(c => (
              <div key={c.id} className="hover-lift" style={{ display: "flex", alignItems: "center", gap: 14, padding: "16px 18px", background: "#0a0f1e", border: "1px solid #1e293b", borderRadius: 12, cursor: "pointer", transition: "all 0.2s" }} onClick={() => { setSelectedComplaint(c); setPage("complaint-detail"); }}>
                <span style={{ fontSize: 24 }}>{DEPT_ICONS[c.department] || "📋"}</span>
                <div style={{ flex: 1, overflow: "hidden" }}>
                  <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 3, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{c.title}</div>
                  <div style={{ fontSize: 12, color: "#475569" }}>
                    {c.ticket_id} · {c.created_at?.split("T")[0]} {c.address ? `· 📍 ${c.address}` : ""}
                  </div>
                </div>
                <div style={{ display: "flex", gap: 8, flexShrink: 0 }}>
                  <PriorityBadge priority={c.priority} />
                  <StatusBadge status={c.status} />
                </div>
                <span style={{ color: "#334155", fontSize: 18 }}>→</span>
              </div>
            ))}
          {!loading && filtered.length === 0 && (
            <div style={{ textAlign: "center", padding: "40px 0", color: "#475569" }}>No complaints match your filter.</div>
          )}
        </div>
      </div>
    </div>
  );
}

// ─── ADMIN DASHBOARD ──────────────────────────────────────────────────────────
function AdminDashboard() {
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    analyticsAPI.get().then(setAnalytics).catch(() => {}).finally(() => setLoading(false));
  }, []);

  if (loading) return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: 16 }}>
      {Array(8).fill(0).map((_, i) => <div key={i} className="shimmer" style={{ height: 100, borderRadius: 12 }} />)}
    </div>
  );

  if (!analytics) return <div style={{ color: "#475569", textAlign: "center", padding: 60 }}>Failed to load analytics.</div>;

  const statCards = [
    { l: "Total Complaints", v: analytics.total_complaints, c: "#3b82f6", icon: "📋" },
    { l: "Resolved", v: analytics.resolved + analytics.closed, c: "#22c55e", icon: "✓" },
    { l: "In Progress", v: analytics.in_progress, c: "#f59e0b", icon: "⚙" },
    { l: "Critical", v: analytics.critical, c: "#ef4444", icon: "🚨" },
    { l: "Resolution Rate", v: `${analytics.resolution_rate}%`, c: "#22c55e", icon: "📊" },
    { l: "Avg Resolution", v: analytics.avg_resolution_days ? `${analytics.avg_resolution_days}d` : "N/A", c: "#3b82f6", icon: "⏱" },
    { l: "Submitted", v: analytics.submitted, c: "#94a3b8", icon: "📥" },
    { l: "Verified", v: analytics.verified, c: "#3b82f6", icon: "✓" },
  ];

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: 16 }}>
        {statCards.map(s => (
          <div key={s.l} className="card hover-lift" style={{ padding: "22px 20px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
              <div>
                <div style={{ color: "#64748b", fontSize: 12, marginBottom: 6 }}>{s.l}</div>
                <div style={{ fontFamily: "'Sora',sans-serif", fontSize: 28, fontWeight: 800, color: s.c }}>{s.v}</div>
              </div>
              <div style={{ fontSize: 20, background: `${s.c}18`, padding: 10, borderRadius: 10 }}>{s.icon}</div>
            </div>
          </div>
        ))}
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20 }}>
        <div className="card" style={{ padding: 24 }}>
          <div style={{ fontFamily: "'Sora',sans-serif", fontWeight: 600, fontSize: 16, marginBottom: 18 }}>Complaints by Department</div>
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {analytics.by_department.sort((a, b) => b.count - a.count).map(d => (
              <div key={d.department} style={{ display: "flex", alignItems: "center", gap: 12 }}>
                <span style={{ fontSize: 16, width: 24 }}>{DEPT_ICONS[d.department] || "📋"}</span>
                <span style={{ fontSize: 13, width: 100, flexShrink: 0 }}>{d.department || "Other"}</span>
                <div style={{ flex: 1, height: 8, background: "#1e293b", borderRadius: 4, overflow: "hidden" }}>
                  <div style={{ height: "100%", background: "linear-gradient(90deg,#f59e0b,#d97706)", borderRadius: 4, width: `${(d.count / analytics.total_complaints) * 100}%`, transition: "width 0.5s ease" }} />
                </div>
                <span style={{ fontSize: 13, color: "#64748b", width: 30, textAlign: "right" }}>{d.count}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="card" style={{ padding: 24 }}>
          <div style={{ fontFamily: "'Sora',sans-serif", fontWeight: 600, fontSize: 16, marginBottom: 18 }}>7-Day Trend</div>
          <div style={{ display: "flex", alignItems: "flex-end", gap: 8, height: 160 }}>
            {analytics.recent_trend.map((d, i) => {
              const max = Math.max(...analytics.recent_trend.map(t => t.count), 1);
              const h = (d.count / max) * 130;
              return (
                <div key={i} style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: 4 }}>
                  <div style={{ fontSize: 11, color: "#64748b" }}>{d.count}</div>
                  <div style={{ width: "100%", height: h || 4, background: "linear-gradient(180deg,#f59e0b,#d97706)", borderRadius: "4px 4px 0 0", transition: "height 0.5s ease", minHeight: 4 }} />
                  <div style={{ fontSize: 10, color: "#334155", textAlign: "center" }}>{d.date.slice(5)}</div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <div className="card" style={{ padding: 24 }}>
        <div style={{ fontFamily: "'Sora',sans-serif", fontWeight: 600, fontSize: 16, marginBottom: 18 }}>Status Overview</div>
        <div style={{ display: "flex", gap: 8 }}>
          {[
            { l: "Submitted", v: analytics.submitted, c: "#94a3b8" },
            { l: "Verified", v: analytics.verified, c: "#3b82f6" },
            { l: "In Progress", v: analytics.in_progress, c: "#f59e0b" },
            { l: "Resolved", v: analytics.resolved, c: "#22c55e" },
            { l: "Closed", v: analytics.closed, c: "#6b7280" },
          ].map(s => {
            const pct = analytics.total_complaints > 0 ? (s.v / analytics.total_complaints) * 100 : 0;
            return (
              <div key={s.l} style={{ flex: pct || 1, height: 12, background: s.c, borderRadius: 6, position: "relative", cursor: "default", transition: "flex 0.5s ease", minWidth: 8 }} title={`${s.l}: ${s.v}`} />
            );
          })}
        </div>
        <div style={{ display: "flex", gap: 16, marginTop: 12, flexWrap: "wrap" }}>
          {[
            { l: "Submitted", v: analytics.submitted, c: "#94a3b8" },
            { l: "Verified", v: analytics.verified, c: "#3b82f6" },
            { l: "In Progress", v: analytics.in_progress, c: "#f59e0b" },
            { l: "Resolved", v: analytics.resolved, c: "#22c55e" },
            { l: "Closed", v: analytics.closed, c: "#6b7280" },
          ].map(s => (
            <div key={s.l} style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <div style={{ width: 10, height: 10, borderRadius: "50%", background: s.c }} />
              <span style={{ fontSize: 12, color: "#64748b" }}>{s.l}: {s.v}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ─── ADMIN OFFICERS ───────────────────────────────────────────────────────────
function AdminOfficers({ showToast }) {
  const [officers, setOfficers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [users, setUsers] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [form, setForm] = useState({ user_id: "", department_id: "", badge_number: "", designation: "" });

  useEffect(() => {
    Promise.all([officersAPI.list(), usersAPI.list(), departmentsAPI.list()])
      .then(([o, u, d]) => { setOfficers(o); setUsers(u); setDepartments(d); })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const handleAdd = async () => {
    try {
      const created = await officersAPI.create({
        user_id: parseInt(form.user_id),
        department_id: parseInt(form.department_id),
        badge_number: form.badge_number,
        designation: form.designation,
      });
      setOfficers(p => [created, ...p]);
      setShowAdd(false);
      setForm({ user_id: "", department_id: "", badge_number: "", designation: "" });
      showToast("Officer created successfully!");
    } catch (e) {
      showToast(e.message || "Failed to create officer", "error");
    }
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div style={{ fontFamily: "'Sora',sans-serif", fontSize: 20, fontWeight: 700 }}>Manage Officers</div>
        <button className="btn-primary" onClick={() => setShowAdd(p => !p)} style={{ padding: "10px 20px", borderRadius: 9, fontSize: 14 }}>+ Add Officer</button>
      </div>

      {showAdd && (
        <div className="card" style={{ padding: 24 }}>
          <div style={{ fontFamily: "'Sora',sans-serif", fontWeight: 600, fontSize: 16, marginBottom: 16 }}>Add New Officer</div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
            <div>
              <label style={{ fontSize: 13, color: "#64748b", display: "block", marginBottom: 6 }}>User</label>
              <select className="input-field" value={form.user_id} onChange={e => setForm(p => ({ ...p, user_id: e.target.value }))} style={{ width: "100%", padding: "10px 14px", borderRadius: 9, fontSize: 14 }}>
                <option value="">Select user...</option>
                {users.filter(u => u.role === "citizen" || u.role === "officer").map(u => (
                  <option key={u.id} value={u.id}>{u.name} ({u.email})</option>
                ))}
              </select>
            </div>
            <div>
              <label style={{ fontSize: 13, color: "#64748b", display: "block", marginBottom: 6 }}>Department</label>
              <select className="input-field" value={form.department_id} onChange={e => setForm(p => ({ ...p, department_id: e.target.value }))} style={{ width: "100%", padding: "10px 14px", borderRadius: 9, fontSize: 14 }}>
                <option value="">Select department...</option>
                {departments.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
              </select>
            </div>
            <div>
              <label style={{ fontSize: 13, color: "#64748b", display: "block", marginBottom: 6 }}>Badge Number</label>
              <input className="input-field" value={form.badge_number} onChange={e => setForm(p => ({ ...p, badge_number: e.target.value }))} placeholder="e.g. BLR-ROD-042" style={{ width: "100%", padding: "10px 14px", borderRadius: 9, fontSize: 14 }} />
            </div>
            <div>
              <label style={{ fontSize: 13, color: "#64748b", display: "block", marginBottom: 6 }}>Designation</label>
              <input className="input-field" value={form.designation} onChange={e => setForm(p => ({ ...p, designation: e.target.value }))} placeholder="e.g. Junior Engineer" style={{ width: "100%", padding: "10px 14px", borderRadius: 9, fontSize: 14 }} />
            </div>
          </div>
          <div style={{ display: "flex", gap: 10, marginTop: 16 }}>
            <button className="btn-secondary" onClick={() => setShowAdd(false)} style={{ padding: "10px 20px", borderRadius: 9, fontSize: 14 }}>Cancel</button>
            <button className="btn-primary" onClick={handleAdd} disabled={!form.user_id || !form.department_id || !form.badge_number} style={{ padding: "10px 20px", borderRadius: 9, fontSize: 14 }}>Create Officer</button>
          </div>
        </div>
      )}

      <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        {loading ? Array(4).fill(0).map((_, i) => <div key={i} className="shimmer" style={{ height: 80, borderRadius: 12 }} />) :
          officers.map(o => (
            <div key={o.id} className="card" style={{ padding: "18px 22px", display: "flex", alignItems: "center", gap: 16 }}>
              <div style={{ width: 44, height: 44, borderRadius: "50%", background: "linear-gradient(135deg,#f59e0b44,#d9770644)", border: "2px solid #f59e0b44", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 18, fontWeight: 700, color: "#f59e0b" }}>
                {o.user?.name?.[0]?.toUpperCase()}
              </div>
              <div style={{ flex: 1 }}>
                <div style={{ fontWeight: 600, fontSize: 15, marginBottom: 3 }}>{o.user?.name}</div>
                <div style={{ fontSize: 13, color: "#64748b" }}>{o.designation} · {DEPT_ICONS[o.department?.name]} {o.department?.name}</div>
                <div style={{ fontSize: 12, color: "#475569", marginTop: 2 }}>Badge: {o.badge_number} · {o.user?.email}</div>
              </div>
              <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                <span style={{ padding: "4px 10px", background: o.is_available ? "#052e16" : "#292524", border: `1px solid ${o.is_available ? "#22c55e55" : "#f59e0b55"}`, color: o.is_available ? "#22c55e" : "#f59e0b", borderRadius: 6, fontSize: 12, fontWeight: 600 }}>
                  {o.is_available ? "Available" : "Busy"}
                </span>
              </div>
            </div>
          ))}
        {!loading && officers.length === 0 && (
          <div style={{ textAlign: "center", color: "#475569", padding: "40px 0" }}>No officers found. Add one above.</div>
        )}
      </div>
    </div>
  );
}

// ─── ADMIN DEPARTMENTS ────────────────────────────────────────────────────────
function AdminDepartments() {
  const [departments, setDepartments] = useState([]);
  const [complaints, setComplaints] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState({ name: "", description: "", icon: "📋" });

  useEffect(() => {
    Promise.all([departmentsAPI.list(), complaintsAPI.publicList(0, 200)])
      .then(([d, c]) => { setDepartments(d); setComplaints(c); })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const handleAdd = async () => {
    try {
      const created = await departmentsAPI.create(form);
      setDepartments(p => [...p, created]);
      setShowAdd(false);
      setForm({ name: "", description: "", icon: "📋" });
    } catch (e) {
      alert(e.message || "Failed");
    }
  };

  const handleDelete = async (id) => {
    if (!confirm("Deactivate this department?")) return;
    try {
      await departmentsAPI.delete(id);
      setDepartments(p => p.filter(d => d.id !== id));
    } catch {}
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div style={{ fontFamily: "'Sora',sans-serif", fontSize: 20, fontWeight: 700 }}>Departments</div>
        <button className="btn-primary" onClick={() => setShowAdd(p => !p)} style={{ padding: "10px 20px", borderRadius: 9, fontSize: 14 }}>+ Add Department</button>
      </div>

      {showAdd && (
        <div className="card" style={{ padding: 24 }}>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr auto", gap: 12, alignItems: "end" }}>
            <div>
              <label style={{ fontSize: 13, color: "#64748b", display: "block", marginBottom: 6 }}>Name</label>
              <input className="input-field" value={form.name} onChange={e => setForm(p => ({ ...p, name: e.target.value }))} placeholder="Department name" style={{ width: "100%", padding: "10px 14px", borderRadius: 9, fontSize: 14 }} />
            </div>
            <div>
              <label style={{ fontSize: 13, color: "#64748b", display: "block", marginBottom: 6 }}>Icon (emoji)</label>
              <input className="input-field" value={form.icon} onChange={e => setForm(p => ({ ...p, icon: e.target.value }))} placeholder="📋" style={{ width: "100%", padding: "10px 14px", borderRadius: 9, fontSize: 14 }} />
            </div>
            <button className="btn-primary" onClick={handleAdd} disabled={!form.name} style={{ padding: "10px 20px", borderRadius: 9, fontSize: 14 }}>Add</button>
          </div>
        </div>
      )}

      <div style={{ display: "grid", gridTemplateColumns: "repeat(2,1fr)", gap: 16 }}>
        {loading ? Array(6).fill(0).map((_, i) => <div key={i} className="shimmer" style={{ height: 120, borderRadius: 12 }} />) :
          departments.map(d => {
            const deptComplaints = complaints.filter(c => c.department === d.name);
            const inProg = deptComplaints.filter(c => c.status === "in_progress").length;
            const resolved = deptComplaints.filter(c => c.status === "resolved" || c.status === "closed").length;
            return (
              <div key={d.id} className="card" style={{ padding: 20 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 14 }}>
                  <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
                    <span style={{ fontSize: 28 }}>{d.icon}</span>
                    <div>
                      <div style={{ fontWeight: 600, fontSize: 15 }}>{d.name}</div>
                      <div style={{ fontSize: 12, color: "#475569", marginTop: 2 }}>{d.description || "No description"}</div>
                    </div>
                  </div>
                  <button onClick={() => handleDelete(d.id)} style={{ background: "rgba(239,68,68,0.1)", border: "1px solid rgba(239,68,68,0.3)", color: "#ef4444", borderRadius: 7, padding: "5px 10px", cursor: "pointer", fontSize: 12 }}>
                    Deactivate
                  </button>
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 10 }}>
                  {[{ l: "Total", v: deptComplaints.length, c: "#94a3b8" }, { l: "In Progress", v: inProg, c: "#f59e0b" }, { l: "Resolved", v: resolved, c: "#22c55e" }].map(s => (
                    <div key={s.l} style={{ background: "#0a0f1e", borderRadius: 9, padding: 10, textAlign: "center" }}>
                      <div style={{ fontFamily: "'Sora',sans-serif", fontWeight: 700, fontSize: 18, color: s.c }}>{s.v}</div>
                      <div style={{ fontSize: 11, color: "#475569", marginTop: 2 }}>{s.l}</div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
      </div>
    </div>
  );
}

// ─── PUBLIC TRANSPARENCY ──────────────────────────────────────────────────────
function PublicTransparency() {
  const [complaints, setComplaints] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    complaintsAPI.publicList().then(setComplaints).catch(() => {}).finally(() => setLoading(false));
  }, []);

  const total = complaints.length;
  const resolved = complaints.filter(c => c.status === "resolved" || c.status === "closed").length;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      <div style={{ background: "linear-gradient(135deg,#111827,#1e293b)", border: "1px solid #334155", borderRadius: 16, padding: "24px 32px" }}>
        <div style={{ fontFamily: "'Sora',sans-serif", fontSize: 22, fontWeight: 700, marginBottom: 6 }}>🗺️ Civic Issues — Public Dashboard</div>
        <div style={{ color: "#64748b", fontSize: 14 }}>Live view of all civic complaints. Data updated in real-time.</div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: 14 }}>
        {[
          { label: "Active Issues", value: total - resolved, color: "#f59e0b" },
          { label: "Resolved", value: resolved, color: "#22c55e" },
          { label: "Total Filed", value: total, color: "#3b82f6" },
          { label: "Departments", value: Object.keys(DEPT_ICONS).length, color: "#14b8a6" },
        ].map(s => (
          <div key={s.label} className="card" style={{ padding: "18px 20px" }}>
            <div style={{ fontFamily: "'Sora',sans-serif", fontSize: 26, fontWeight: 800, color: s.color }}>{s.value}</div>
            <div style={{ color: "#64748b", fontSize: 13, marginTop: 4 }}>{s.label}</div>
          </div>
        ))}
      </div>

      {/* Map placeholder */}
      <div style={{ background: "#111827", border: "1px solid #1e293b", borderRadius: 16, height: 380, display: "flex", alignItems: "center", justifyContent: "center", flexDirection: "column", gap: 16, position: "relative", overflow: "hidden" }}>
        <div style={{ position: "absolute", inset: 0, opacity: 0.06, backgroundImage: "radial-gradient(circle,#f59e0b 1px,transparent 1px)", backgroundSize: "30px 30px" }} />
        {complaints.slice(0, 10).map((c, i) => {
          const colors = { submitted: "#94a3b8", verified: "#3b82f6", in_progress: "#f59e0b", resolved: "#22c55e", closed: "#6b7280" };
          return (
            <div key={c.id} title={`${c.title} — ${c.status}`} style={{ position: "absolute", left: `${15 + (i * 11) % 70}%`, top: `${20 + (i * 17) % 60}%`, width: c.priority === "critical" ? 18 : c.priority === "high" ? 14 : 11, height: c.priority === "critical" ? 18 : c.priority === "high" ? 14 : 11, borderRadius: "50%", background: colors[c.status], border: `2px solid ${colors[c.status]}88`, boxShadow: `0 0 ${c.priority === "critical" ? "12px" : "6px"} ${colors[c.status]}66`, cursor: "pointer" }} />
          );
        })}
        <div style={{ zIndex: 1, textAlign: "center" }}>
          <div style={{ fontSize: 36, marginBottom: 8 }}>🗺️</div>
          <div style={{ color: "#64748b", fontSize: 15 }}>Interactive Map View</div>
          <div style={{ color: "#334155", fontSize: 13, marginTop: 4 }}>Mapbox GL integration available</div>
        </div>
      </div>

      <div className="card" style={{ padding: 24 }}>
        <div style={{ fontFamily: "'Sora',sans-serif", fontWeight: 600, fontSize: 16, marginBottom: 18 }}>All Public Complaints</div>
        {loading ? Array(5).fill(0).map((_, i) => <div key={i} className="shimmer" style={{ height: 60, borderRadius: 10, marginBottom: 10 }} />) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {complaints.map(c => (
              <div key={c.id} style={{ display: "flex", gap: 14, alignItems: "center", padding: "12px 16px", background: "#0a0f1e", border: "1px solid #1e293b", borderRadius: 10 }}>
                <span style={{ fontSize: 20 }}>{DEPT_ICONS[c.department] || "📋"}</span>
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: 500, fontSize: 14 }}>{c.title}</div>
                  <div style={{ fontSize: 12, color: "#475569", marginTop: 2 }}>
                    {c.address && `📍 ${c.address} · `}▲ {c.upvotes} upvotes · {c.created_at?.split("T")[0]}
                  </div>
                </div>
                <StatusBadge status={c.status} />
                <PriorityBadge priority={c.priority} />
              </div>
            ))}
            {complaints.length === 0 && <div style={{ textAlign: "center", color: "#475569", padding: "30px 0" }}>No public complaints available.</div>}
          </div>
        )}
      </div>
    </div>
  );
}

// ─── SHARED BADGE COMPONENTS ──────────────────────────────────────────────────
function StatusBadge({ status }) {
  const cfg = STATUS_CONFIG[status] || STATUS_CONFIG.submitted;
  return (
    <span style={{ padding: "4px 10px", background: cfg.bg, border: `1px solid ${cfg.color}55`, color: cfg.color, borderRadius: 6, fontSize: 12, fontWeight: 600, whiteSpace: "nowrap", textTransform: "capitalize" }}>
      {cfg.label}
    </span>
  );
}

function PriorityBadge({ priority }) {
  const cfg = PRIORITY_CONFIG[priority] || PRIORITY_CONFIG.medium;
  return (
    <span style={{ padding: "4px 10px", background: cfg.bg, border: `1px solid ${cfg.color}55`, color: cfg.color, borderRadius: 6, fontSize: 12, fontWeight: 600, whiteSpace: "nowrap", textTransform: "capitalize" }}>
      {cfg.label}
    </span>
  );
}
