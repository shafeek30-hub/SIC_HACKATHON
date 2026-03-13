import { useState, useEffect, useRef, useCallback } from "react";

// ─── MOCK DATA ────────────────────────────────────────────────────────────────
const MOCK_COMPLAINTS = [
  { id: "CC-25-ROA-100001", title: "Large pothole on MG Road near bus stop", department: "Roads", priority: "high", status: "in_progress", date: "2025-03-01", description: "There's a dangerous pothole causing accidents near the central bus stop on MG Road. Multiple two-wheelers have been affected.", location: "MG Road, Bangalore", upvotes: 47, updates: [ { status: "submitted", comment: "Complaint received and logged.", date: "2025-03-01", by: "System" }, { status: "verified", comment: "Field verification completed. Issue confirmed.", date: "2025-03-02", by: "Rajan Kumar" }, { status: "in_progress", comment: "Repair crew dispatched. Work to begin on 5th.", date: "2025-03-04", by: "Rajan Kumar" } ] },
  { id: "CC-25-ELE-100002", title: "Street light non-functional for 2 weeks", department: "Electricity", priority: "medium", status: "verified", date: "2025-03-03", description: "The street light at the junction of 5th Cross and 12th Main has been non-functional creating safety hazards.", location: "Indiranagar, Bangalore", upvotes: 23, updates: [ { status: "submitted", comment: "Complaint received.", date: "2025-03-03", by: "System" }, { status: "verified", comment: "Issue verified by electrical team.", date: "2025-03-05", by: "Priya S." } ] },
  { id: "CC-25-WAT-100003", title: "Sewage overflow on residential street", department: "Water", priority: "critical", status: "submitted", date: "2025-03-06", description: "Raw sewage is overflowing onto the road creating health hazards for residents.", location: "JP Nagar, Bangalore", upvotes: 89, updates: [ { status: "submitted", comment: "Complaint received.", date: "2025-03-06", by: "System" } ] },
  { id: "CC-25-SAN-100004", title: "Garbage not collected for 5 days", department: "Sanitation", priority: "high", status: "resolved", date: "2025-02-20", description: "Municipal garbage truck has not visited our area for 5 days. Waste is piling up attracting stray animals.", location: "Whitefield, Bangalore", upvotes: 31, updates: [ { status: "submitted", comment: "Complaint received.", date: "2025-02-20", by: "System" }, { status: "in_progress", comment: "Extra trucks deployed.", date: "2025-02-21", by: "Mohan D." }, { status: "resolved", comment: "Area cleaned. Regular schedule restored.", date: "2025-02-23", by: "Mohan D." } ] },
  { id: "CC-25-POL-100005", title: "Illegal parking blocking fire hydrant", department: "Police", priority: "medium", status: "closed", date: "2025-02-15", description: "Vehicles regularly parked blocking fire hydrants on Brigade Road.", location: "Brigade Road, Bangalore", upvotes: 12, updates: [ { status: "submitted", comment: "Complaint received.", date: "2025-02-15", by: "System" }, { status: "resolved", comment: "Warning notices issued. Area cleared.", date: "2025-02-17", by: "Inspector Nair" }, { status: "closed", comment: "Issue resolved. Closed.", date: "2025-02-20", by: "System" } ] },
  { id: "CC-25-ROA-100006", title: "Broken footpath tiles causing injuries", department: "Roads", priority: "medium", status: "in_progress", date: "2025-03-05", description: "Broken footpath tiles near the school have caused injuries to children and elderly pedestrians.", location: "Koramangala, Bangalore", upvotes: 56, updates: [ { status: "submitted", comment: "Complaint received.", date: "2025-03-05", by: "System" }, { status: "in_progress", comment: "Assessment done. Repair scheduled.", date: "2025-03-07", by: "Rajan Kumar" } ] },
];

const MOCK_OFFICERS = [
  { id: "O1", name: "Rajan Kumar", department: "Roads", badge: "BLR-ROD-042", designation: "Junior Engineer", complaints: 14, resolved: 11, avgTime: "3.2 days", status: "active" },
  { id: "O2", name: "Priya Sharma", department: "Electricity", badge: "BLR-ELE-019", designation: "Field Supervisor", complaints: 9, resolved: 8, avgTime: "2.1 days", status: "active" },
  { id: "O3", name: "Mohan Das", department: "Sanitation", badge: "BLR-SAN-007", designation: "Ward Officer", complaints: 22, resolved: 19, avgTime: "1.8 days", status: "active" },
  { id: "O4", name: "Inspector Nair", department: "Police", badge: "BLR-POL-115", designation: "Sub Inspector", complaints: 6, resolved: 6, avgTime: "1.5 days", status: "active" },
  { id: "O5", name: "Kavitha R.", department: "Water", badge: "BLR-WAT-033", designation: "Engineer", complaints: 11, resolved: 7, avgTime: "4.5 days", status: "busy" },
];

const DEPT_ICONS = { Roads: "🛣️", Electricity: "⚡", Water: "💧", Sanitation: "🗑️", Police: "🚔", Health: "🏥", Education: "🎓", Other: "📋" };
const PRIORITY_CONFIG = { low: { color: "#22c55e", bg: "#052e16", label: "Low" }, medium: { color: "#f59e0b", bg: "#292524", label: "Medium" }, high: { color: "#f97316", bg: "#431407", label: "High" }, critical: { color: "#ef4444", bg: "#3b0764", label: "Critical" } };
const STATUS_CONFIG = { submitted: { color: "#94a3b8", bg: "#1e293b", label: "Submitted", step: 0 }, verified: { color: "#3b82f6", bg: "#1e3a5f", label: "Verified", step: 1 }, in_progress: { color: "#f59e0b", bg: "#292524", label: "In Progress", step: 2 }, resolved: { color: "#22c55e", bg: "#052e16", label: "Resolved", step: 3 }, closed: { color: "#6b7280", bg: "#1e293b", label: "Closed", step: 4 } };

// ─── MAIN APP ─────────────────────────────────────────────────────────────────
export default function CivicConnect() {
  const [page, setPage] = useState("landing");
  const [role, setRole] = useState(null);
  const [user, setUser] = useState(null);
  const [complaints, setComplaints] = useState(MOCK_COMPLAINTS);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [notifOpen, setNotifOpen] = useState(false);
  const [selectedComplaint, setSelectedComplaint] = useState(null);
  const [submitStep, setSubmitStep] = useState(1);
  const [formData, setFormData] = useState({ title: "", description: "", department: "", priority: "medium", address: "", landmark: "", images: [] });
  const [chatMessages, setChatMessages] = useState([{ role: "ai", text: "Hello! I'm CivicAI 🤖\n\nDescribe your civic issue in plain language and I'll help classify, prioritize and file your complaint automatically." }]);
  const [chatInput, setChatInput] = useState("");
  const [chatLoading, setChatLoading] = useState(false);
  const [filterStatus, setFilterStatus] = useState("all");
  const [toasts, setToasts] = useState([]);

  const showToast = (msg, type = "success") => {
    const id = Date.now();
    setToasts(p => [...p, { id, msg, type }]);
    setTimeout(() => setToasts(p => p.filter(t => t.id !== id)), 4000);
  };

  const login = (selectedRole) => {
    const names = { citizen: "Arjun Mehta", officer: "Rajan Kumar", admin: "Admin Sharma" };
    setRole(selectedRole);
    setUser({ name: names[selectedRole], role: selectedRole, email: `${selectedRole}@civicconnect.gov.in`, avatar: names[selectedRole][0] });
    setPage(selectedRole === "citizen" ? "citizen-dashboard" : selectedRole === "officer" ? "officer-dashboard" : "admin-dashboard");
    showToast(`Welcome back, ${names[selectedRole]}!`);
  };

  const logout = () => { setRole(null); setUser(null); setPage("landing"); };

  const sendChat = async () => {
    if (!chatInput.trim()) return;
    const userMsg = chatInput;
    setChatInput("");
    setChatMessages(p => [...p, { role: "user", text: userMsg }]);
    setChatLoading(true);
    await new Promise(r => setTimeout(r, 1400));
    const lower = userMsg.toLowerCase();
    let reply = "";
    let autofill = null;
    if (lower.includes("pothole") || lower.includes("road")) {
      reply = "🛣️ I've detected a **Roads & Infrastructure** issue.\n\nPriority: **High**\nCategory: Road Damage\n\nI've pre-filled the complaint form for you. Shall I also set the location to your current GPS coordinates?";
      autofill = { department: "Roads", priority: "high", title: "Road damage / pothole complaint" };
    } else if (lower.includes("light") || lower.includes("electricity") || lower.includes("power")) {
      reply = "⚡ This looks like an **Electricity** issue.\n\nPriority: **Medium**\nCategory: Street Lighting / Power\n\nForm pre-filled! Do you want to attach a photo of the issue?";
      autofill = { department: "Electricity", priority: "medium", title: "Electricity / lighting complaint" };
    } else if (lower.includes("water") || lower.includes("sewage") || lower.includes("drain")) {
      reply = "💧 Detected a **Water & Sewerage** issue.\n\nPriority: **Critical** (health risk)\nCategory: Sewage/Water Supply\n\nThis has been flagged as high priority. Form ready for submission.";
      autofill = { department: "Water", priority: "critical", title: "Water / sewage issue" };
    } else if (lower.includes("garbage") || lower.includes("waste") || lower.includes("trash")) {
      reply = "🗑️ This is a **Sanitation** issue.\n\nPriority: **High**\nCategory: Waste Collection\n\nForm pre-filled. I recommend attaching a photo for faster resolution.";
      autofill = { department: "Sanitation", priority: "high", title: "Garbage / waste collection complaint" };
    } else {
      reply = "I've analyzed your complaint. Could you clarify:\n\n1. What type of civic issue is this? (Roads, Water, Electricity, Sanitation, Police)\n2. How urgent is it?\n3. What's the approximate location?\n\nThis helps me route your complaint to the right department faster! 🎯";
    }
    setChatLoading(false);
    setChatMessages(p => [...p, { role: "ai", text: reply, autofill }]);
    if (autofill) setFormData(prev => ({ ...prev, ...autofill }));
  };

  const submitComplaint = () => {
    const newComplaint = {
      id: `CC-25-${formData.department?.substring(0,3).toUpperCase() || "OTH"}-${100007 + complaints.length}`,
      title: formData.title || "New Complaint",
      department: formData.department || "Other",
      priority: formData.priority,
      status: "submitted",
      date: new Date().toISOString().split("T")[0],
      description: formData.description,
      location: formData.address,
      upvotes: 0,
      updates: [{ status: "submitted", comment: "Your complaint has been received and logged.", date: new Date().toISOString().split("T")[0], by: "System" }]
    };
    setComplaints(p => [newComplaint, ...p]);
    setFormData({ title: "", description: "", department: "", priority: "medium", address: "", landmark: "", images: [] });
    setSubmitStep(1);
    showToast(`Complaint filed! ID: ${newComplaint.id}`);
    setPage("citizen-track");
  };

  const PAGES = { landing: <LandingPage onLogin={login} />, "citizen-dashboard": <CitizenDashboard complaints={complaints} setPage={setPage} user={user} />, "citizen-track": <TrackComplaints complaints={complaints} filterStatus={filterStatus} setFilterStatus={setFilterStatus} setSelectedComplaint={setSelectedComplaint} setPage={setPage} />, "citizen-submit": <SubmitComplaint step={submitStep} setStep={setSubmitStep} formData={formData} setFormData={setFormData} onSubmit={submitComplaint} />, "citizen-chat": <ChatBot messages={chatMessages} input={chatInput} setInput={setChatInput} onSend={sendChat} loading={chatLoading} setPage={setPage} />, "complaint-detail": <ComplaintDetail complaint={selectedComplaint} user={user} setPage={setPage} />, "officer-dashboard": <OfficerDashboard complaints={complaints} setComplaints={setComplaints} setSelectedComplaint={setSelectedComplaint} setPage={setPage} showToast={showToast} user={user} />, "admin-dashboard": <AdminDashboard complaints={complaints} officers={MOCK_OFFICERS} />, "admin-officers": <AdminOfficers officers={MOCK_OFFICERS} showToast={showToast} />, "admin-departments": <AdminDepartments complaints={complaints} />, "public-map": <PublicTransparency complaints={complaints} />, };

  const isAuth = !!user;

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
          <Sidebar role={role} page={page} setPage={setPage} open={sidebarOpen} setOpen={setSidebarOpen} onLogout={logout} user={user} />
          <div style={{ flex: 1, display: "flex", flexDirection: "column", overflow: "hidden" }}>
            <TopBar user={user} setPage={setPage} notifOpen={notifOpen} setNotifOpen={setNotifOpen} setSidebarOpen={setSidebarOpen} sidebarOpen={sidebarOpen} page={page} />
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
function LandingPage({ onLogin }) {
  const [loginMode, setLoginMode] = useState(false);
  const [loginRole, setLoginRole] = useState("citizen");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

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
      <style>{`@import url('https://fonts.googleapis.com/css2?family=Sora:wght@300;400;600;700;800&family=DM+Sans:wght@300;400;500;600&display=swap'); * { box-sizing: border-box; } .btn-primary { background: linear-gradient(135deg, #f59e0b, #d97706); color: #0a0f1e; border: none; cursor: pointer; font-family: 'DM Sans', sans-serif; font-weight: 600; transition: all 0.2s ease; } .btn-primary:hover { transform: translateY(-2px); box-shadow: 0 6px 24px rgba(245,158,11,0.45); } .input-field { background: rgba(255,255,255,0.05); border: 1px solid #1e293b; color: #f1f5f9; font-family: 'DM Sans', sans-serif; transition: border-color 0.2s; outline: none; } .input-field:focus { border-color: #f59e0b; } .input-field::placeholder { color: #475569; }`}</style>

      {/* NAV */}
      <nav style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "18px 60px", borderBottom: "1px solid #1e293b", position: "sticky", top: 0, background: "rgba(10,15,30,0.95)", backdropFilter: "blur(10px)", zIndex: 100 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <div style={{ width: 38, height: 38, background: "linear-gradient(135deg, #f59e0b, #d97706)", borderRadius: 10, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 18 }}>🏛️</div>
          <span style={{ fontFamily: "'Sora', sans-serif", fontWeight: 700, fontSize: 20 }}>CivicConnect</span>
          <span style={{ background: "#1e293b", color: "#94a3b8", fontSize: 11, padding: "2px 8px", borderRadius: 20, fontWeight: 500 }}>BETA</span>
        </div>
        <div style={{ display: "flex", gap: 12 }}>
          <button className="btn-primary" onClick={() => setLoginMode(true)} style={{ padding: "10px 24px", borderRadius: 8, fontSize: 14 }}>Sign In</button>
        </div>
      </nav>

      {/* HERO */}
      <div style={{ padding: "90px 60px 70px", display: "grid", gridTemplateColumns: "1fr 1fr", gap: 60, alignItems: "center", maxWidth: 1200, margin: "0 auto" }}>
        <div>
          <div style={{ display: "inline-flex", alignItems: "center", gap: 8, background: "rgba(245,158,11,0.12)", border: "1px solid rgba(245,158,11,0.3)", borderRadius: 20, padding: "6px 14px", fontSize: 13, color: "#f59e0b", marginBottom: 24, fontWeight: 500 }}>
            <span className="pulse-dot" style={{ width: 7, height: 7, background: "#f59e0b", borderRadius: "50%", display: "inline-block" }}></span>
            Live System — Government of India Initiative
          </div>
          <h1 style={{ fontFamily: "'Sora', sans-serif", fontSize: 52, fontWeight: 800, lineHeight: 1.12, marginBottom: 22 }}>
            Your Voice.<br />
            <span style={{ color: "#f59e0b" }}>Their Responsibility.</span>
          </h1>
          <p style={{ color: "#94a3b8", fontSize: 18, lineHeight: 1.7, marginBottom: 36, maxWidth: 480 }}>
            CivicConnect bridges the gap between citizens and government. File complaints, track resolutions, and hold authorities accountable — all in one place.
          </p>
          <div style={{ display: "flex", gap: 14, flexWrap: "wrap" }}>
            <button className="btn-primary" onClick={() => setLoginMode(true)} style={{ padding: "14px 32px", borderRadius: 10, fontSize: 15 }}>File a Complaint →</button>
            <button onClick={() => {}} style={{ padding: "14px 28px", borderRadius: 10, fontSize: 15, background: "transparent", border: "1px solid #334155", color: "#94a3b8", cursor: "pointer", transition: "all 0.2s" }}>View Public Map 🗺️</button>
          </div>
        </div>

        {/* Login Card */}
        {loginMode ? (
          <div style={{ background: "#111827", border: "1px solid #1e293b", borderRadius: 16, padding: 36 }}>
            <div style={{ fontFamily: "'Sora', sans-serif", fontWeight: 700, fontSize: 22, marginBottom: 6 }}>Sign In to CivicConnect</div>
            <div style={{ color: "#64748b", fontSize: 14, marginBottom: 24 }}>Government Portal — Secure Access</div>

            <div style={{ display: "flex", gap: 8, marginBottom: 24, background: "#1e293b", borderRadius: 10, padding: 4 }}>
              {["citizen", "officer", "admin"].map(r => (
                <button key={r} onClick={() => setLoginRole(r)} style={{ flex: 1, padding: "8px 0", borderRadius: 8, border: "none", cursor: "pointer", fontSize: 13, fontWeight: 600, transition: "all 0.2s", background: loginRole === r ? "linear-gradient(135deg, #f59e0b, #d97706)" : "transparent", color: loginRole === r ? "#0a0f1e" : "#64748b", textTransform: "capitalize" }}>
                  {r === "citizen" ? "👤" : r === "officer" ? "🏅" : "⚙️"} {r}
                </button>
              ))}
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
              <input className="input-field" style={{ padding: "12px 16px", borderRadius: 8, fontSize: 14, width: "100%" }} placeholder={`${loginRole}@civicconnect.gov.in`} value={email} onChange={e => setEmail(e.target.value)} />
              <input className="input-field" type="password" style={{ padding: "12px 16px", borderRadius: 8, fontSize: 14, width: "100%" }} placeholder="••••••••" value={password} onChange={e => setPassword(e.target.value)} />
              <button className="btn-primary" onClick={() => onLogin(loginRole)} style={{ padding: "13px", borderRadius: 8, fontSize: 15, width: "100%" }}>
                Sign In as {loginRole.charAt(0).toUpperCase() + loginRole.slice(1)}
              </button>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 8, marginTop: 20 }}>
              {["citizen","officer","admin"].map(r => (
                <button key={r} onClick={() => onLogin(r)} style={{ padding: "8px", background: "rgba(255,255,255,0.04)", border: "1px solid #1e293b", borderRadius: 8, color: "#64748b", fontSize: 12, cursor: "pointer", transition: "all 0.15s" }}>
                  Demo {r}
                </button>
              ))}
            </div>
            <div style={{ textAlign: "center", color: "#475569", fontSize: 12, marginTop: 10 }}>Click any Demo button to explore instantly</div>
          </div>
        ) : (
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
            {stats.map(s => (
              <div key={s.l} style={{ background: "#111827", border: "1px solid #1e293b", borderRadius: 14, padding: "28px 24px" }}>
                <div style={{ fontFamily: "'Sora', sans-serif", fontSize: 30, fontWeight: 800, color: "#f59e0b" }}>{s.n}</div>
                <div style={{ color: "#64748b", fontSize: 14, marginTop: 4 }}>{s.l}</div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* FEATURES */}
      <div style={{ padding: "60px", background: "#070c18", borderTop: "1px solid #1e293b" }}>
        <div style={{ maxWidth: 1100, margin: "0 auto" }}>
          <div style={{ textAlign: "center", marginBottom: 48 }}>
            <div style={{ fontFamily: "'Sora', sans-serif", fontSize: 34, fontWeight: 700, marginBottom: 12 }}>Built for every citizen</div>
            <div style={{ color: "#64748b", fontSize: 16 }}>A platform designed for transparency, speed, and accountability</div>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 20 }}>
            {features.map(f => (
              <div key={f.title} style={{ background: "#111827", border: "1px solid #1e293b", borderRadius: 14, padding: "28px 24px", transition: "all 0.2s", cursor: "default" }} className="hover-lift">
                <div style={{ fontSize: 32, marginBottom: 14 }}>{f.icon}</div>
                <div style={{ fontFamily: "'Sora', sans-serif", fontWeight: 600, fontSize: 16, marginBottom: 8 }}>{f.title}</div>
                <div style={{ color: "#64748b", fontSize: 14, lineHeight: 1.6 }}>{f.desc}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── SIDEBAR ──────────────────────────────────────────────────────────────────
function Sidebar({ role, page, setPage, open, setOpen, onLogout, user }) {
  const citizenNav = [
    { icon: "⊞", label: "Dashboard", page: "citizen-dashboard" },
    { icon: "✚", label: "File Complaint", page: "citizen-submit" },
    { icon: "📋", label: "My Complaints", page: "citizen-track" },
    { icon: "🤖", label: "AI Assistant", page: "citizen-chat" },
    { icon: "🗺️", label: "Public Map", page: "public-map" },
  ];
  const officerNav = [
    { icon: "⊞", label: "Dashboard", page: "officer-dashboard" },
    { icon: "🗺️", label: "Public Map", page: "public-map" },
  ];
  const adminNav = [
    { icon: "⊞", label: "Analytics", page: "admin-dashboard" },
    { icon: "🏅", label: "Officers", page: "admin-officers" },
    { icon: "🏛️", label: "Departments", page: "admin-departments" },
    { icon: "🗺️", label: "Public Map", page: "public-map" },
  ];
  const navItems = role === "citizen" ? citizenNav : role === "officer" ? officerNav : adminNav;

  return (
    <div className="sidebar-transition" style={{ width: open ? 240 : 64, background: "#070c18", borderRight: "1px solid #1e293b", display: "flex", flexDirection: "column", overflow: "hidden", flexShrink: 0 }}>
      <div style={{ padding: open ? "20px 20px 16px" : "20px 12px 16px", borderBottom: "1px solid #1e293b", display: "flex", alignItems: "center", gap: 12 }}>
        <div style={{ width: 36, height: 36, background: "linear-gradient(135deg, #f59e0b, #d97706)", borderRadius: 9, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 16, flexShrink: 0 }}>🏛️</div>
        {open && <span style={{ fontFamily: "'Sora', sans-serif", fontWeight: 700, fontSize: 16, whiteSpace: "nowrap" }}>CivicConnect</span>}
      </div>

      {open && user && (
        <div style={{ padding: "14px 16px", borderBottom: "1px solid #1e293b", display: "flex", alignItems: "center", gap: 10 }}>
          <div style={{ width: 34, height: 34, borderRadius: "50%", background: "linear-gradient(135deg, #f59e0b44, #d9770644)", border: "2px solid #f59e0b44", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 15, fontWeight: 700, color: "#f59e0b", flexShrink: 0 }}>{user.avatar}</div>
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
function TopBar({ user, setPage, notifOpen, setNotifOpen, setSidebarOpen, sidebarOpen, page }) {
  const titles = { "citizen-dashboard": "Dashboard", "citizen-track": "My Complaints", "citizen-submit": "File Complaint", "citizen-chat": "AI Assistant", "officer-dashboard": "Officer Dashboard", "admin-dashboard": "Analytics Overview", "admin-officers": "Manage Officers", "admin-departments": "Departments", "public-map": "Public Map", "complaint-detail": "Complaint Detail" };
  const notifs = [
    { icon: "✓", text: "Your complaint CC-25-ROA-100001 is In Progress", time: "2h ago", color: "#f59e0b" },
    { icon: "💬", text: "Officer commented on your pothole report", time: "5h ago", color: "#3b82f6" },
    { icon: "📋", text: "New complaint assigned to your department", time: "1d ago", color: "#22c55e" },
  ];

  return (
    <div style={{ background: "#070c18", borderBottom: "1px solid #1e293b", padding: "14px 28px", display: "flex", alignItems: "center", justifyContent: "space-between", flexShrink: 0 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
        <button onClick={() => setSidebarOpen(p => !p)} style={{ background: "rgba(255,255,255,0.05)", border: "1px solid #1e293b", borderRadius: 8, color: "#64748b", padding: "7px 10px", cursor: "pointer", fontSize: 14 }}>☰</button>
        <div style={{ fontFamily: "'Sora', sans-serif", fontWeight: 700, fontSize: 18 }}>{titles[page] || "CivicConnect"}</div>
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 12, position: "relative" }}>
        <div style={{ position: "relative" }}>
          <button onClick={() => setNotifOpen(p => !p)} style={{ background: "rgba(255,255,255,0.05)", border: "1px solid #1e293b", borderRadius: 8, color: "#64748b", padding: "8px 12px", cursor: "pointer", fontSize: 16 }}>🔔</button>
          <span style={{ position: "absolute", top: -4, right: -4, width: 17, height: 17, background: "#ef4444", borderRadius: "50%", fontSize: 10, fontWeight: 700, display: "flex", alignItems: "center", justifyContent: "center", color: "white" }}>3</span>
        </div>
        {notifOpen && (
          <div style={{ position: "absolute", top: 44, right: 0, width: 320, background: "#111827", border: "1px solid #1e293b", borderRadius: 12, padding: 0, zIndex: 999, overflow: "hidden" }}>
            <div style={{ padding: "14px 16px", borderBottom: "1px solid #1e293b", fontWeight: 600, fontSize: 14 }}>Notifications</div>
            {notifs.map((n, i) => (
              <div key={i} style={{ padding: "12px 16px", borderBottom: "1px solid #1e293b", display: "flex", gap: 12, cursor: "pointer", transition: "background 0.15s" }} onMouseEnter={e => e.currentTarget.style.background = "rgba(255,255,255,0.04)"} onMouseLeave={e => e.currentTarget.style.background = "transparent"}>
                <span style={{ width: 28, height: 28, background: `${n.color}22`, borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 13, flexShrink: 0, color: n.color }}>{n.icon}</span>
                <div>
                  <div style={{ fontSize: 13, lineHeight: 1.4 }}>{n.text}</div>
                  <div style={{ color: "#475569", fontSize: 11, marginTop: 3 }}>{n.time}</div>
                </div>
              </div>
            ))}
          </div>
        )}
        {user && <div style={{ width: 34, height: 34, borderRadius: "50%", background: "linear-gradient(135deg, #f59e0b44, #d9770644)", border: "2px solid #f59e0b55", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 700, color: "#f59e0b", fontSize: 14 }}>{user.avatar}</div>}
      </div>
    </div>
  );
}

// ─── CITIZEN DASHBOARD ────────────────────────────────────────────────────────
function CitizenDashboard({ complaints, setPage, user }) {
  const total = complaints.length;
  const resolved = complaints.filter(c => c.status === "resolved" || c.status === "closed").length;
  const inProgress = complaints.filter(c => c.status === "in_progress").length;
  const critical = complaints.filter(c => c.priority === "critical").length;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
      <div style={{ background: "linear-gradient(135deg, #1e293b, #111827)", border: "1px solid #334155", borderRadius: 16, padding: "28px 32px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div>
          <div style={{ color: "#94a3b8", fontSize: 14, marginBottom: 6 }}>Welcome back,</div>
          <div style={{ fontFamily: "'Sora', sans-serif", fontSize: 28, fontWeight: 700 }}>{user?.name} 👋</div>
          <div style={{ color: "#64748b", fontSize: 14, marginTop: 6 }}>You have {inProgress} active complaints being processed</div>
        </div>
        <button className="btn-primary" onClick={() => setPage("citizen-submit")} style={{ padding: "14px 28px", borderRadius: 10, fontSize: 15 }}>+ File New Complaint</button>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 16 }}>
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
                <div style={{ fontFamily: "'Sora', sans-serif", fontSize: 32, fontWeight: 800, color: s.color }}>{s.value}</div>
              </div>
              <div style={{ fontSize: 22, background: `${s.color}18`, padding: 10, borderRadius: 10 }}>{s.icon}</div>
            </div>
          </div>
        ))}
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1.5fr 1fr", gap: 20 }}>
        <div className="card" style={{ padding: 24 }}>
          <div style={{ fontFamily: "'Sora', sans-serif", fontWeight: 600, fontSize: 16, marginBottom: 18, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            Recent Complaints
            <button className="btn-secondary" onClick={() => setPage("citizen-track")} style={{ padding: "6px 14px", borderRadius: 7, fontSize: 13 }}>View All</button>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            {complaints.slice(0, 4).map(c => (
              <div key={c.id} style={{ display: "flex", alignItems: "center", gap: 14, padding: "12px 14px", background: "#0a0f1e", borderRadius: 10, border: "1px solid #1e293b" }}>
                <span style={{ fontSize: 22 }}>{DEPT_ICONS[c.department] || "📋"}</span>
                <div style={{ flex: 1, overflow: "hidden" }}>
                  <div style={{ fontSize: 14, fontWeight: 500, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{c.title}</div>
                  <div style={{ fontSize: 12, color: "#475569", marginTop: 2 }}>{c.id} · {c.date}</div>
                </div>
                <StatusBadge status={c.status} />
              </div>
            ))}
          </div>
        </div>

        <div className="card" style={{ padding: 24 }}>
          <div style={{ fontFamily: "'Sora', sans-serif", fontWeight: 600, fontSize: 16, marginBottom: 18 }}>Quick Actions</div>
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {[
              { icon: "🤖", label: "Chat with AI Assistant", sub: "Auto-classify your issue", page: "citizen-chat", accent: "#f59e0b" },
              { icon: "📍", label: "Report Near Me", sub: "Auto-detect location", page: "citizen-submit", accent: "#3b82f6" },
              { icon: "🗺️", label: "View Public Map", sub: "See issues in your area", page: "public-map", accent: "#22c55e" },
            ].map(a => (
              <div key={a.label} onClick={() => setPage(a.page)} style={{ display: "flex", alignItems: "center", gap: 14, padding: "14px", background: "#0a0f1e", border: "1px solid #1e293b", borderRadius: 10, cursor: "pointer", transition: "all 0.2s" }} className="hover-lift">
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
function TrackComplaints({ complaints, filterStatus, setFilterStatus, setSelectedComplaint, setPage }) {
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
        {filtered.map(c => (
          <div key={c.id} className="card hover-lift" style={{ padding: "20px 24px", cursor: "pointer" }} onClick={() => { setSelectedComplaint(c); setPage("complaint-detail"); }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
              <div style={{ display: "flex", gap: 14, flex: 1 }}>
                <div style={{ fontSize: 28, flexShrink: 0 }}>{DEPT_ICONS[c.department] || "📋"}</div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontFamily: "'Sora', sans-serif", fontWeight: 600, fontSize: 16, marginBottom: 4 }}>{c.title}</div>
                  <div style={{ color: "#64748b", fontSize: 13, marginBottom: 10, lineHeight: 1.5 }}>{c.description.slice(0, 120)}...</div>
                  <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
                    <span style={{ fontSize: 12, color: "#475569" }}>🎫 {c.id}</span>
                    <span style={{ fontSize: 12, color: "#475569" }}>📅 {c.date}</span>
                    <span style={{ fontSize: 12, color: "#475569" }}>📍 {c.location}</span>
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
            <div style={{ marginTop: 16, display: "flex", gap: 4 }}>
              {["submitted", "verified", "in_progress", "resolved", "closed"].map((s, i) => {
                const cfg = STATUS_CONFIG[c.status];
                const filled = i <= (cfg?.step ?? 0);
                return <div key={s} style={{ flex: 1, height: 4, borderRadius: 2, background: filled ? cfg?.color : "#1e293b", transition: "background 0.3s" }} />;
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ─── COMPLAINT DETAIL ─────────────────────────────────────────────────────────
function ComplaintDetail({ complaint, user, setPage }) {
  if (!complaint) return <div style={{ textAlign: "center", color: "#475569", paddingTop: 60 }}>No complaint selected. <span style={{ color: "#f59e0b", cursor: "pointer" }} onClick={() => setPage("citizen-track")}>Go back</span></div>;
  const [comment, setComment] = useState("");

  return (
    <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr", gap: 24 }}>
      <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
        <div className="card" style={{ padding: 28 }}>
          <button className="btn-secondary" onClick={() => setPage(user?.role === "officer" ? "officer-dashboard" : "citizen-track")} style={{ padding: "8px 16px", borderRadius: 8, fontSize: 13, marginBottom: 20 }}>← Back</button>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 20 }}>
            <div>
              <div style={{ fontFamily: "'Sora', sans-serif", fontSize: 22, fontWeight: 700, marginBottom: 6 }}>{complaint.title}</div>
              <div style={{ color: "#64748b", fontSize: 13 }}>🎫 {complaint.id} · 📅 {complaint.date}</div>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              <StatusBadge status={complaint.status} />
              <PriorityBadge priority={complaint.priority} />
            </div>
          </div>
          <div style={{ color: "#94a3b8", lineHeight: 1.7, marginBottom: 20, fontSize: 15 }}>{complaint.description}</div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
            {[{ l: "Department", v: `${DEPT_ICONS[complaint.department]} ${complaint.department}` }, { l: "Location", v: `📍 ${complaint.location}` }].map(info => (
              <div key={info.l} style={{ background: "#0a0f1e", borderRadius: 10, padding: "12px 14px", border: "1px solid #1e293b" }}>
                <div style={{ fontSize: 12, color: "#475569", marginBottom: 4 }}>{info.l}</div>
                <div style={{ fontSize: 14, fontWeight: 500 }}>{info.v}</div>
              </div>
            ))}
          </div>
        </div>

        <div className="card" style={{ padding: 24 }}>
          <div style={{ fontFamily: "'Sora', sans-serif", fontWeight: 600, fontSize: 16, marginBottom: 18 }}>Add Comment</div>
          <textarea className="input-field" value={comment} onChange={e => setComment(e.target.value)} style={{ width: "100%", padding: "12px 14px", borderRadius: 10, resize: "vertical", minHeight: 90, fontSize: 14 }} placeholder="Write a comment or update..." />
          <button className="btn-primary" style={{ marginTop: 12, padding: "10px 20px", borderRadius: 8, fontSize: 14 }}>Post Comment</button>
        </div>
      </div>

      <div className="card" style={{ padding: 24, alignSelf: "start" }}>
        <div style={{ fontFamily: "'Sora', sans-serif", fontWeight: 600, fontSize: 16, marginBottom: 20 }}>Activity Timeline</div>
        <div style={{ display: "flex", flexDirection: "column", position: "relative" }}>
          <div style={{ position: "absolute", left: 10, top: 20, bottom: 20, width: 2, background: "#1e293b" }} />
          {complaint.updates?.map((u, i) => {
            const cfg = STATUS_CONFIG[u.status];
            return (
              <div key={i} style={{ display: "flex", gap: 16, marginBottom: 22, position: "relative" }}>
                <div style={{ width: 22, height: 22, borderRadius: "50%", background: cfg?.bg, border: `2px solid ${cfg?.color}`, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, zIndex: 1 }}>
                  <div style={{ width: 7, height: 7, borderRadius: "50%", background: cfg?.color }} />
                </div>
                <div style={{ flex: 1 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
                    <span style={{ fontSize: 13, color: cfg?.color, fontWeight: 600, textTransform: "capitalize" }}>{STATUS_CONFIG[u.status]?.label}</span>
                    <span style={{ fontSize: 11, color: "#475569" }}>{u.date}</span>
                  </div>
                  <div style={{ fontSize: 13, color: "#94a3b8", lineHeight: 1.5 }}>{u.comment}</div>
                  <div style={{ fontSize: 12, color: "#475569", marginTop: 4 }}>by {u.by}</div>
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
  const steps = ["Category & Details", "Location", "Review & Submit"];

  return (
    <div style={{ maxWidth: 720, margin: "0 auto" }}>
      {/* Stepper */}
      <div style={{ display: "flex", alignItems: "center", marginBottom: 36 }}>
        {steps.map((s, i) => (
          <div key={s} style={{ display: "flex", alignItems: "center", flex: i < steps.length - 1 ? 1 : undefined }}>
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 8 }}>
              <div style={{ width: 36, height: 36, borderRadius: "50%", background: step > i + 1 ? "#22c55e" : step === i + 1 ? "linear-gradient(135deg, #f59e0b, #d97706)" : "#1e293b", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 14, fontWeight: 700, color: step > i + 1 ? "#0a0f1e" : step === i + 1 ? "#0a0f1e" : "#64748b", border: step === i + 1 ? "none" : "1px solid #334155", transition: "all 0.3s" }}>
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
            <div style={{ fontFamily: "'Sora', sans-serif", fontSize: 20, fontWeight: 700, marginBottom: 4 }}>Describe your complaint</div>
            <div>
              <label style={{ fontSize: 13, color: "#64748b", display: "block", marginBottom: 8 }}>Department *</label>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 10 }}>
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
                  <div key={p} onClick={() => update("priority", p)} style={{ flex: 1, padding: "10px", textAlign: "center", background: formData.priority === p ? cfg.bg : "#0a0f1e", border: `1px solid ${formData.priority === p ? cfg.color : "#1e293b"}`, borderRadius: 9, cursor: "pointer", transition: "all 0.2s" }}>
                    <div style={{ fontSize: 13, fontWeight: 600, color: formData.priority === p ? cfg.color : "#64748b", textTransform: "capitalize" }}>{p}</div>
                  </div>
                ))}
              </div>
            </div>
            <div>
              <label style={{ fontSize: 13, color: "#64748b", display: "block", marginBottom: 8 }}>Upload Photos</label>
              <div style={{ border: "2px dashed #1e293b", borderRadius: 12, padding: "28px", textAlign: "center", cursor: "pointer", transition: "border-color 0.2s" }} onMouseEnter={e => e.currentTarget.style.borderColor = "#f59e0b"} onMouseLeave={e => e.currentTarget.style.borderColor = "#1e293b"}>
                <div style={{ fontSize: 28, marginBottom: 8 }}>📷</div>
                <div style={{ color: "#64748b", fontSize: 14 }}>Drag & drop images or click to upload</div>
                <div style={{ color: "#334155", fontSize: 12, marginTop: 4 }}>Max 5MB per image · JPG, PNG, WEBP</div>
              </div>
            </div>
            <button className="btn-primary" onClick={() => setStep(2)} style={{ padding: "13px", borderRadius: 10, fontSize: 15, width: "100%" }} disabled={!formData.title || !formData.department}>Continue →</button>
          </div>
        )}

        {step === 2 && (
          <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
            <div style={{ fontFamily: "'Sora', sans-serif", fontSize: 20, fontWeight: 700 }}>Location Details</div>
            <button style={{ display: "flex", alignItems: "center", gap: 10, padding: "14px 18px", background: "rgba(59,130,246,0.1)", border: "1px solid rgba(59,130,246,0.3)", borderRadius: 10, color: "#3b82f6", cursor: "pointer", fontSize: 14, fontWeight: 500 }}>
              <span>📍</span> Auto-detect my current location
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
              <span style={{ color: "#334155", fontSize: 12 }}>Mapbox integration in production</span>
            </div>
            <div style={{ display: "flex", gap: 12 }}>
              <button className="btn-secondary" onClick={() => setStep(1)} style={{ flex: 1, padding: "13px", borderRadius: 10, fontSize: 15 }}>← Back</button>
              <button className="btn-primary" onClick={() => setStep(3)} style={{ flex: 2, padding: "13px", borderRadius: 10, fontSize: 15 }}>Review Complaint →</button>
            </div>
          </div>
        )}

        {step === 3 && (
          <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
            <div style={{ fontFamily: "'Sora', sans-serif", fontSize: 20, fontWeight: 700, marginBottom: 4 }}>Review & Submit</div>
            <div style={{ background: "rgba(245,158,11,0.07)", border: "1px solid rgba(245,158,11,0.2)", borderRadius: 12, padding: 20 }}>
              <div style={{ display: "grid", gap: 14 }}>
                {[
                  { l: "Department", v: `${DEPT_ICONS[formData.department]} ${formData.department}` },
                  { l: "Title", v: formData.title },
                  { l: "Priority", v: formData.priority?.toUpperCase() },
                  { l: "Description", v: formData.description },
                  { l: "Location", v: formData.address || "Not specified" },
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
              <button className="btn-secondary" onClick={() => setStep(2)} style={{ flex: 1, padding: "13px", borderRadius: 10, fontSize: 15 }}>← Back</button>
              <button className="btn-primary" onClick={onSubmit} style={{ flex: 2, padding: "13px", borderRadius: 10, fontSize: 15 }}>Submit Complaint 🚀</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ─── CHAT BOT ─────────────────────────────────────────────────────────────────
function ChatBot({ messages, input, setInput, onSend, loading, setPage }) {
  const chatEndRef = useRef(null);
  useEffect(() => chatEndRef.current?.scrollIntoView({ behavior: "smooth" }), [messages, loading]);

  return (
    <div style={{ maxWidth: 760, margin: "0 auto", display: "flex", flexDirection: "column", gap: 20, height: "calc(100vh - 160px)" }}>
      <div className="card" style={{ flex: 1, display: "flex", flexDirection: "column", overflow: "hidden" }}>
        <div style={{ padding: "18px 22px", borderBottom: "1px solid #1e293b", display: "flex", alignItems: "center", gap: 14 }}>
          <div style={{ width: 42, height: 42, background: "linear-gradient(135deg, #f59e0b22, #3b82f622)", border: "2px solid #f59e0b55", borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 20 }}>🤖</div>
          <div>
            <div style={{ fontFamily: "'Sora', sans-serif", fontWeight: 700, fontSize: 16 }}>CivicAI Assistant</div>
            <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12, color: "#22c55e" }}>
              <span className="pulse-dot" style={{ width: 7, height: 7, background: "#22c55e", borderRadius: "50%", display: "inline-block" }}></span>
              Online · Powered by NLP
            </div>
          </div>
          <button className="btn-primary" onClick={() => setPage("citizen-submit")} style={{ marginLeft: "auto", padding: "8px 16px", borderRadius: 8, fontSize: 13 }}>File Complaint →</button>
        </div>

        <div style={{ flex: 1, overflowY: "auto", padding: "20px 22px", display: "flex", flexDirection: "column", gap: 14 }}>
          {messages.map((m, i) => (
            <div key={i} className="tag-animate" style={{ display: "flex", justifyContent: m.role === "user" ? "flex-end" : "flex-start", gap: 10 }}>
              {m.role === "ai" && <div style={{ width: 32, height: 32, borderRadius: "50%", background: "#1e293b", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 14, flexShrink: 0 }}>🤖</div>}
              <div style={{ maxWidth: "72%", padding: "12px 16px", borderRadius: m.role === "user" ? "16px 16px 4px 16px" : "16px 16px 16px 4px", background: m.role === "user" ? "linear-gradient(135deg, #f59e0b, #d97706)" : "#1e293b", color: m.role === "user" ? "#0a0f1e" : "#f1f5f9", fontSize: 14, lineHeight: 1.6, whiteSpace: "pre-wrap" }}>
                {m.text}
                {m.autofill && <div style={{ marginTop: 10, padding: "8px 10px", background: "rgba(34,197,94,0.12)", border: "1px solid rgba(34,197,94,0.25)", borderRadius: 8, fontSize: 12, color: "#22c55e" }}>✓ Form pre-filled: {m.autofill.department} · {m.autofill.priority} priority</div>}
              </div>
              {m.role === "user" && <div style={{ width: 32, height: 32, borderRadius: "50%", background: "#f59e0b22", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 14, flexShrink: 0, color: "#f59e0b" }}>A</div>}
            </div>
          ))}
          {loading && (
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <div style={{ width: 32, height: 32, borderRadius: "50%", background: "#1e293b", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 14 }}>🤖</div>
              <div style={{ padding: "12px 18px", background: "#1e293b", borderRadius: "16px 16px 16px 4px", display: "flex", gap: 6, alignItems: "center" }}>
                {[0, 1, 2].map(d => <div key={d} style={{ width: 7, height: 7, borderRadius: "50%", background: "#f59e0b", animation: `pulse 1.2s ease ${d * 0.2}s infinite` }} />)}
              </div>
            </div>
          )}
          <div ref={chatEndRef} />
        </div>

        <div style={{ padding: "16px 20px", borderTop: "1px solid #1e293b", display: "flex", gap: 10 }}>
          <input className="input-field" value={input} onChange={e => setInput(e.target.value)} onKeyDown={e => e.key === "Enter" && onSend()} style={{ flex: 1, padding: "12px 14px", borderRadius: 10, fontSize: 14 }} placeholder="Describe your civic issue... (e.g. there's a big pothole near the school)" />
          <button className="btn-primary" onClick={onSend} style={{ padding: "12px 20px", borderRadius: 10, fontSize: 16 }}>↑</button>
        </div>
      </div>

      <div style={{ display: "flex", gap: 10 }}>
        {["🛣️ Pothole on road", "⚡ No electricity", "💧 Water supply issue", "🗑️ Garbage not collected"].map(q => (
          <button key={q} onClick={() => { setInput(q.slice(3)); }} className="btn-secondary" style={{ padding: "8px 14px", borderRadius: 20, fontSize: 13, flexShrink: 0 }}>{q}</button>
        ))}
      </div>
    </div>
  );
}

// ─── OFFICER DASHBOARD ────────────────────────────────────────────────────────
function OfficerDashboard({ complaints, setComplaints, setSelectedComplaint, setPage, showToast, user }) {
  const [filter, setFilter] = useState("all");
  const assigned = complaints.filter(c => ["submitted", "verified", "in_progress"].includes(c.status));

  const updateStatus = (id, newStatus) => {
    setComplaints(prev => prev.map(c => c.id === id ? { ...c, status: newStatus, updates: [...(c.updates || []), { status: newStatus, comment: `Status updated to ${STATUS_CONFIG[newStatus]?.label}`, date: new Date().toISOString().split("T")[0], by: user?.name || "Officer" }] } : c));
    showToast(`Status updated to ${STATUS_CONFIG[newStatus]?.label}`);
  };

  const filtered = filter === "all" ? assigned : assigned.filter(c => c.status === filter);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 16 }}>
        {[
          { label: "Assigned", value: assigned.length, color: "#3b82f6", icon: "📋" },
          { label: "In Progress", value: assigned.filter(c => c.status === "in_progress").length, color: "#f59e0b", icon: "⚙" },
          { label: "Critical", value: assigned.filter(c => c.priority === "critical").length, color: "#ef4444", icon: "🚨" },
          { label: "Resolved Today", value: 3, color: "#22c55e", icon: "✓" },
        ].map(s => (
          <div key={s.label} className="card hover-lift" style={{ padding: "20px" }}>
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <div>
                <div style={{ color: "#64748b", fontSize: 13, marginBottom: 6 }}>{s.label}</div>
                <div style={{ fontFamily: "'Sora', sans-serif", fontSize: 30, fontWeight: 800, color: s.color }}>{s.value}</div>
              </div>
              <div style={{ fontSize: 22, background: `${s.color}18`, padding: 10, borderRadius: 10, alignSelf: "flex-start" }}>{s.icon}</div>
            </div>
          </div>
        ))}
      </div>

      <div className="card" style={{ padding: 24 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 18 }}>
          <div style={{ fontFamily: "'Sora', sans-serif", fontWeight: 600, fontSize: 17 }}>Assigned Complaints</div>
          <div style={{ display: "flex", gap: 8 }}>
            {["all", "submitted", "verified", "in_progress"].map(s => (
              <button key={s} onClick={() => setFilter(s)} style={{ padding: "7px 14px", borderRadius: 18, border: `1px solid ${filter === s ? "#f59e0b" : "#1e293b"}`, background: filter === s ? "rgba(245,158,11,0.15)" : "transparent", color: filter === s ? "#f59e0b" : "#64748b", cursor: "pointer", fontSize: 12, fontWeight: 500, transition: "all 0.2s", textTransform: "capitalize" }}>
                {s === "all" ? "All" : STATUS_CONFIG[s]?.label}
              </button>
            ))}
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {filtered.map(c => (
            <div key={c.id} className="card" style={{ padding: "18px 20px", borderColor: c.priority === "critical" ? "rgba(239,68,68,0.3)" : "#1e293b" }}>
              <div style={{ display: "flex", gap: 14, alignItems: "flex-start" }}>
                <span style={{ fontSize: 26 }}>{DEPT_ICONS[c.department] || "📋"}</span>
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: 600, fontSize: 15, marginBottom: 4 }}>{c.title}</div>
                  <div style={{ color: "#64748b", fontSize: 13, marginBottom: 10 }}>{c.id} · {c.location} · Filed {c.date}</div>
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                    <StatusBadge status={c.status} />
                    <PriorityBadge priority={c.priority} />
                    <span style={{ fontSize: 12, color: "#3b82f6", background: "rgba(59,130,246,0.1)", padding: "3px 8px", borderRadius: 6 }}>▲ {c.upvotes} upvotes</span>
                  </div>
                </div>
                <div style={{ display: "flex", gap: 8, flexShrink: 0 }}>
                  <button onClick={() => { setSelectedComplaint(c); setPage("complaint-detail"); }} className="btn-secondary" style={{ padding: "8px 14px", borderRadius: 8, fontSize: 13 }}>View</button>
                  {c.status === "submitted" && <button onClick={() => updateStatus(c.id, "verified")} style={{ padding: "8px 14px", background: "rgba(59,130,246,0.15)", border: "1px solid rgba(59,130,246,0.3)", color: "#3b82f6", borderRadius: 8, fontSize: 13, cursor: "pointer" }}>Verify</button>}
                  {c.status === "verified" && <button onClick={() => updateStatus(c.id, "in_progress")} style={{ padding: "8px 14px", background: "rgba(245,158,11,0.15)", border: "1px solid rgba(245,158,11,0.3)", color: "#f59e0b", borderRadius: 8, fontSize: 13, cursor: "pointer" }}>Start</button>}
                  {c.status === "in_progress" && <button onClick={() => updateStatus(c.id, "resolved")} style={{ padding: "8px 14px", background: "rgba(34,197,94,0.15)", border: "1px solid rgba(34,197,94,0.3)", color: "#22c55e", borderRadius: 8, fontSize: 13, cursor: "pointer" }}>Resolve ✓</button>}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ─── ADMIN DASHBOARD ──────────────────────────────────────────────────────────
function AdminDashboard({ complaints, officers }) {
  const total = complaints.length;
  const resolved = complaints.filter(c => c.status === "resolved" || c.status === "closed").length;
  const pending = complaints.filter(c => c.status === "submitted" || c.status === "verified").length;
  const critical = complaints.filter(c => c.priority === "critical").length;
  const rate = Math.round((resolved / total) * 100);

  const deptData = Object.entries(DEPT_ICONS).map(([d]) => ({
    dept: d, count: complaints.filter(c => c.department === d).length, resolved: complaints.filter(c => c.department === d && (c.status === "resolved" || c.status === "closed")).length,
  })).filter(d => d.count > 0);

  const weeks = ["W1", "W2", "W3", "W4", "W5", "W6", "W7", "W8"];
  const weekData = weeks.map((w, i) => ({ w, filed: Math.floor(Math.random() * 30) + 10, resolved: Math.floor(Math.random() * 25) + 8 }));

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(5, 1fr)", gap: 16 }}>
        {[
          { label: "Total Complaints", value: total, color: "#3b82f6", icon: "📋" },
          { label: "Resolved", value: resolved, color: "#22c55e", icon: "✓" },
          { label: "Pending", value: pending, color: "#f59e0b", icon: "⏳" },
          { label: "Critical", value: critical, color: "#ef4444", icon: "🚨" },
          { label: "Resolution Rate", value: `${rate}%`, color: "#14b8a6", icon: "📊" },
        ].map(s => (
          <div key={s.label} className="card hover-lift" style={{ padding: "20px 18px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
              <div>
                <div style={{ color: "#64748b", fontSize: 12, marginBottom: 6 }}>{s.label}</div>
                <div style={{ fontFamily: "'Sora', sans-serif", fontSize: 26, fontWeight: 800, color: s.color }}>{s.value}</div>
              </div>
              <div style={{ fontSize: 18, background: `${s.color}18`, padding: 8, borderRadius: 9 }}>{s.icon}</div>
            </div>
          </div>
        ))}
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1.5fr 1fr", gap: 20 }}>
        <div className="card" style={{ padding: 24 }}>
          <div style={{ fontFamily: "'Sora', sans-serif", fontWeight: 600, fontSize: 16, marginBottom: 20 }}>Weekly Trends</div>
          <div style={{ display: "flex", alignItems: "flex-end", gap: 8, height: 160 }}>
            {weekData.map((w, i) => (
              <div key={w.w} style={{ flex: 1, display: "flex", flexDirection: "column", gap: 4, alignItems: "center" }}>
                <div style={{ width: "100%", display: "flex", flexDirection: "column", gap: 2, justifyContent: "flex-end", height: 120 }}>
                  <div style={{ background: "#22c55e", height: `${(w.resolved / 38) * 100}%`, borderRadius: "3px 3px 0 0", opacity: 0.85 }} title={`Resolved: ${w.resolved}`} />
                  <div style={{ background: "#3b82f6", height: `${((w.filed - w.resolved) / 38) * 60}%`, opacity: 0.6 }} title={`Pending: ${w.filed - w.resolved}`} />
                </div>
                <div style={{ fontSize: 11, color: "#475569" }}>{w.w}</div>
              </div>
            ))}
          </div>
          <div style={{ display: "flex", gap: 16, marginTop: 12 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12, color: "#64748b" }}><div style={{ width: 12, height: 12, background: "#22c55e", borderRadius: 3 }} />Resolved</div>
            <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12, color: "#64748b" }}><div style={{ width: 12, height: 12, background: "#3b82f6", borderRadius: 3 }} />Filed</div>
          </div>
        </div>

        <div className="card" style={{ padding: 24 }}>
          <div style={{ fontFamily: "'Sora', sans-serif", fontWeight: 600, fontSize: 16, marginBottom: 20 }}>By Department</div>
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            {deptData.map(d => (
              <div key={d.dept}>
                <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 5 }}>
                  <span style={{ fontSize: 13, color: "#94a3b8" }}>{DEPT_ICONS[d.dept]} {d.dept}</span>
                  <span style={{ fontSize: 13, color: "#64748b" }}>{d.resolved}/{d.count}</span>
                </div>
                <div style={{ height: 6, background: "#1e293b", borderRadius: 3, overflow: "hidden" }}>
                  <div style={{ height: "100%", background: "linear-gradient(90deg, #22c55e, #14b8a6)", width: `${d.count ? (d.resolved / d.count) * 100 : 0}%`, borderRadius: 3, transition: "width 0.5s ease" }} />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="card" style={{ padding: 24 }}>
        <div style={{ fontFamily: "'Sora', sans-serif", fontWeight: 600, fontSize: 16, marginBottom: 18 }}>Recent Activity</div>
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          {complaints.slice(0, 5).map(c => (
            <div key={c.id} style={{ display: "flex", gap: 14, alignItems: "center", padding: "12px 14px", background: "#0a0f1e", borderRadius: 10, border: "1px solid #1e293b" }}>
              <span style={{ fontSize: 20 }}>{DEPT_ICONS[c.department]}</span>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 14, fontWeight: 500 }}>{c.title}</div>
                <div style={{ fontSize: 12, color: "#475569" }}>{c.id} · {c.date}</div>
              </div>
              <StatusBadge status={c.status} />
              <PriorityBadge priority={c.priority} />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ─── ADMIN OFFICERS ───────────────────────────────────────────────────────────
function AdminOfficers({ officers, showToast }) {
  const [search, setSearch] = useState("");
  const [showAdd, setShowAdd] = useState(false);
  const filtered = officers.filter(o => o.name.toLowerCase().includes(search.toLowerCase()) || o.department.toLowerCase().includes(search.toLowerCase()));

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      <div style={{ display: "flex", gap: 14, alignItems: "center" }}>
        <input className="input-field" value={search} onChange={e => setSearch(e.target.value)} style={{ flex: 1, padding: "11px 14px", borderRadius: 10, fontSize: 14 }} placeholder="Search officers by name or department..." />
        <button className="btn-primary" onClick={() => { setShowAdd(true); showToast("Add Officer form opened"); }} style={{ padding: "11px 22px", borderRadius: 10, fontSize: 14, whiteSpace: "nowrap" }}>+ Add Officer</button>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: 16 }}>
        {filtered.map(o => (
          <div key={o.id} className="card hover-lift" style={{ padding: "22px 24px" }}>
            <div style={{ display: "flex", gap: 14, alignItems: "flex-start" }}>
              <div style={{ width: 48, height: 48, borderRadius: "50%", background: "linear-gradient(135deg, #f59e0b33, #3b82f633)", border: "2px solid #f59e0b44", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 18, fontWeight: 700, color: "#f59e0b", flexShrink: 0 }}>
                {o.name[0]}
              </div>
              <div style={{ flex: 1 }}>
                <div style={{ fontFamily: "'Sora', sans-serif", fontWeight: 600, fontSize: 16 }}>{o.name}</div>
                <div style={{ color: "#64748b", fontSize: 13 }}>{o.designation} · {DEPT_ICONS[o.department]} {o.department}</div>
                <div style={{ color: "#475569", fontSize: 12, marginTop: 2 }}>🏅 {o.badge}</div>
              </div>
              <div style={{ display: "flex", gap: 6 }}>
                <span style={{ padding: "4px 10px", background: o.status === "active" ? "rgba(34,197,94,0.12)" : "rgba(245,158,11,0.12)", border: `1px solid ${o.status === "active" ? "rgba(34,197,94,0.3)" : "rgba(245,158,11,0.3)"}`, color: o.status === "active" ? "#22c55e" : "#f59e0b", borderRadius: 6, fontSize: 12, fontWeight: 600 }}>
                  {o.status === "active" ? "● Active" : "● Busy"}
                </span>
              </div>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 12, marginTop: 18 }}>
              {[{ l: "Assigned", v: o.complaints }, { l: "Resolved", v: o.resolved }, { l: "Avg Time", v: o.avgTime }].map(stat => (
                <div key={stat.l} style={{ background: "#0a0f1e", borderRadius: 9, padding: "10px 12px", textAlign: "center" }}>
                  <div style={{ fontFamily: "'Sora', sans-serif", fontWeight: 700, fontSize: 18, color: "#f1f5f9" }}>{stat.v}</div>
                  <div style={{ fontSize: 11, color: "#475569", marginTop: 2 }}>{stat.l}</div>
                </div>
              ))}
            </div>
            <div style={{ display: "flex", gap: 8, marginTop: 16 }}>
              <button className="btn-secondary" style={{ flex: 1, padding: "8px", borderRadius: 8, fontSize: 13 }}>View Profile</button>
              <button className="btn-secondary" style={{ flex: 1, padding: "8px", borderRadius: 8, fontSize: 13 }} onClick={() => showToast("Complaint assigned!")}>Assign Complaint</button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ─── ADMIN DEPARTMENTS ────────────────────────────────────────────────────────
function AdminDepartments({ complaints }) {
  const depts = Object.entries(DEPT_ICONS).map(([d, icon]) => {
    const total = complaints.filter(c => c.department === d).length;
    const resolved = complaints.filter(c => c.department === d && (c.status === "resolved" || c.status === "closed")).length;
    const inProg = complaints.filter(c => c.department === d && c.status === "in_progress").length;
    return { name: d, icon, total, resolved, inProg, rate: total ? Math.round((resolved / total) * 100) : 0 };
  }).filter(d => d.total > 0);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: 18 }}>
        {depts.map(d => (
          <div key={d.name} className="card hover-lift" style={{ padding: "24px" }}>
            <div style={{ display: "flex", gap: 14, alignItems: "flex-start", marginBottom: 18 }}>
              <div style={{ width: 50, height: 50, background: "#1e293b", borderRadius: 13, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 24, flexShrink: 0 }}>{d.icon}</div>
              <div>
                <div style={{ fontFamily: "'Sora', sans-serif", fontWeight: 600, fontSize: 17 }}>{d.name}</div>
                <div style={{ color: "#64748b", fontSize: 13 }}>{d.total} total complaints</div>
              </div>
              <div style={{ marginLeft: "auto", textAlign: "right" }}>
                <div style={{ fontFamily: "'Sora', sans-serif", fontSize: 22, fontWeight: 800, color: d.rate > 70 ? "#22c55e" : d.rate > 40 ? "#f59e0b" : "#ef4444" }}>{d.rate}%</div>
                <div style={{ fontSize: 11, color: "#475569" }}>resolution rate</div>
              </div>
            </div>
            <div style={{ height: 8, background: "#1e293b", borderRadius: 4, overflow: "hidden", marginBottom: 14 }}>
              <div style={{ height: "100%", background: `linear-gradient(90deg, ${d.rate > 70 ? "#22c55e" : d.rate > 40 ? "#f59e0b" : "#ef4444"}, ${d.rate > 70 ? "#14b8a6" : d.rate > 40 ? "#d97706" : "#dc2626"})`, width: `${d.rate}%`, borderRadius: 4, transition: "width 0.6s ease" }} />
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 10 }}>
              {[{ l: "Total", v: d.total, c: "#94a3b8" }, { l: "In Progress", v: d.inProg, c: "#f59e0b" }, { l: "Resolved", v: d.resolved, c: "#22c55e" }].map(s => (
                <div key={s.l} style={{ background: "#0a0f1e", borderRadius: 9, padding: "10px", textAlign: "center" }}>
                  <div style={{ fontFamily: "'Sora', sans-serif", fontWeight: 700, fontSize: 18, color: s.c }}>{s.v}</div>
                  <div style={{ fontSize: 11, color: "#475569", marginTop: 2 }}>{s.l}</div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ─── PUBLIC TRANSPARENCY MAP ──────────────────────────────────────────────────
function PublicTransparency({ complaints }) {
  const total = complaints.length;
  const resolved = complaints.filter(c => c.status === "resolved" || c.status === "closed").length;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      <div style={{ background: "linear-gradient(135deg, #111827, #1e293b)", border: "1px solid #334155", borderRadius: 16, padding: "24px 32px" }}>
        <div style={{ fontFamily: "'Sora', sans-serif", fontSize: 22, fontWeight: 700, marginBottom: 6 }}>🗺️ Civic Issues — Public Dashboard</div>
        <div style={{ color: "#64748b", fontSize: 14 }}>Live view of all civic complaints in Bangalore. Data updated in real-time.</div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 14 }}>
        {[
          { label: "Active Issues", value: total - resolved, color: "#f59e0b" },
          { label: "Resolved This Month", value: resolved, color: "#22c55e" },
          { label: "Avg Resolution", value: "4.2d", color: "#3b82f6" },
          { label: "Citizen Reports", value: "1,248", color: "#14b8a6" },
        ].map(s => (
          <div key={s.label} className="card" style={{ padding: "18px 20px" }}>
            <div style={{ fontFamily: "'Sora', sans-serif", fontSize: 26, fontWeight: 800, color: s.color }}>{s.value}</div>
            <div style={{ color: "#64748b", fontSize: 13, marginTop: 4 }}>{s.label}</div>
          </div>
        ))}
      </div>

      <div style={{ background: "#111827", border: "1px solid #1e293b", borderRadius: 16, height: 380, display: "flex", alignItems: "center", justifyContent: "center", flexDirection: "column", gap: 16, position: "relative", overflow: "hidden" }}>
        <div style={{ position: "absolute", inset: 0, opacity: 0.06, backgroundImage: "radial-gradient(circle, #f59e0b 1px, transparent 1px)", backgroundSize: "30px 30px" }} />
        <div style={{ position: "absolute", inset: 0, background: "radial-gradient(ellipse at 40% 50%, rgba(245,158,11,0.06), transparent 60%)" }} />
        {complaints.slice(0, 8).map((c, i) => {
          const colors = { submitted: "#94a3b8", verified: "#3b82f6", in_progress: "#f59e0b", resolved: "#22c55e", closed: "#6b7280" };
          return <div key={c.id} style={{ position: "absolute", left: `${15 + (i * 11) % 70}%`, top: `${20 + (i * 17) % 60}%`, width: c.priority === "critical" ? 18 : c.priority === "high" ? 14 : 11, height: c.priority === "critical" ? 18 : c.priority === "high" ? 14 : 11, borderRadius: "50%", background: colors[c.status], border: `2px solid ${colors[c.status]}88`, boxShadow: `0 0 ${c.priority === "critical" ? "12px" : "6px"} ${colors[c.status]}66`, cursor: "pointer", transition: "transform 0.2s" }} title={`${c.title} — ${c.status}`} />;
        })}
        <div style={{ zIndex: 1, textAlign: "center" }}>
          <div style={{ fontSize: 36, marginBottom: 8 }}>🗺️</div>
          <div style={{ color: "#64748b", fontSize: 15 }}>Interactive Map View</div>
          <div style={{ color: "#334155", fontSize: 13, marginTop: 4 }}>Mapbox GL integration in production</div>
        </div>
      </div>

      <div className="card" style={{ padding: 24 }}>
        <div style={{ fontFamily: "'Sora', sans-serif", fontWeight: 600, fontSize: 16, marginBottom: 18 }}>All Public Complaints</div>
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          {complaints.filter(c => c.status !== "closed").map(c => (
            <div key={c.id} style={{ display: "flex", gap: 14, alignItems: "center", padding: "12px 16px", background: "#0a0f1e", border: "1px solid #1e293b", borderRadius: 10 }}>
              <span style={{ fontSize: 20 }}>{DEPT_ICONS[c.department]}</span>
              <div style={{ flex: 1 }}>
                <div style={{ fontWeight: 500, fontSize: 14 }}>{c.title}</div>
                <div style={{ fontSize: 12, color: "#475569", marginTop: 2 }}>📍 {c.location} · ▲ {c.upvotes} upvotes</div>
              </div>
              <StatusBadge status={c.status} />
              <PriorityBadge priority={c.priority} />
            </div>
          ))}
        </div>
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
