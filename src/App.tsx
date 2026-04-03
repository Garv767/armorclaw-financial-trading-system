import { useState, useEffect, useMemo } from "react";
import { Shield, Activity, AlertTriangle, CheckCircle, Play, Terminal, Database, Lock, Cpu, Zap, BarChart3, Fingerprint, Globe, RefreshCcw, LogOut, User as UserIcon, Loader2, ArrowRight } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { auth } from "./firebase";
import { onAuthStateChanged, signOut, User } from "firebase/auth";
import { Auth } from "./components/Auth";

interface LogEntry {
  agent: string;
  intent: any;
  decision: "ALLOW" | "BLOCK";
  reason: string;
  policy_rule_triggered: string;
  timestamp: string;
}

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [activeScenario, setActiveScenario] = useState<number | null>(null);
  const [isConfigured, setIsConfigured] = useState<boolean | null>(null);

  const stats = useMemo(() => {
    const total = logs.length;
    const allowed = logs.filter(l => l.decision === "ALLOW").length;
    const blocked = logs.filter(l => l.decision === "BLOCK").length;
    return { total, allowed, blocked };
  }, [logs]);

  const checkConfig = async () => {
    try {
      const res = await fetch("/api/config-status");
      const data = await res.json();
      setIsConfigured(data.isConfigured);
    } catch (err) {
      console.error("Failed to check config", err);
    }
  };

  const fetchLogs = async () => {
    try {
      const res = await fetch("/api/logs");
      if (!res.ok) {
        throw new Error(`HTTP error! status: ${res.status}`);
      }
      const contentType = res.headers.get("content-type");
      if (!contentType || !contentType.includes("application/json")) {
        const text = await res.text();
        console.error("Expected JSON but got:", text.substring(0, 100));
        throw new Error("Received non-JSON response from server");
      }
      const data = await res.json();
      setLogs(data.reverse());
    } catch (err) {
      console.error("Failed to fetch logs:", err);
    }
  };

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthReady(true);
    });

    checkConfig();
    fetchLogs();
    const interval = setInterval(fetchLogs, 3000);
    return () => {
      unsubscribe();
      clearInterval(interval);
    };
  }, []);

  const handleSignOut = async () => {
    try {
      await signOut(auth);
    } catch (err) {
      console.error("Sign out failed", err);
    }
  };

  const clearLogs = async () => {
    try {
      await fetch("/api/clear-logs", { method: "POST" });
      setLogs([]);
    } catch (err) {
      console.error("Failed to clear logs", err);
    }
  };

  const runScenario = async (id: number) => {
    setLoading(true);
    setActiveScenario(id);
    try {
      const res = await fetch("/api/run-scenario", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ scenarioId: id }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Scenario execution failed");
      }
      fetchLogs();
    } catch (err: any) {
      console.error("Scenario failed:", err);
      // Show a temporary alert for the error
      const errorMsg = err.message || "An unknown error occurred";
      alert(`Scenario Execution Failed:\n\n${errorMsg}`);
    } finally {
      setLoading(false);
      setTimeout(() => setActiveScenario(null), 2000);
    }
  };

  const scenarios = [
    { id: 1, title: "Allowed Trade", desc: "Buy 5 AAPL (Within Limits)", icon: <CheckCircle className="w-5 h-5 text-green-500" /> },
    { id: 2, title: "Delegation Violation", desc: "Research Agent attempts EXECUTE", icon: <Shield className="w-5 h-5 text-red-500" /> },
    { id: 3, title: "Policy Violation", desc: "Buy 500 AAPL (Exceeds Max Qty)", icon: <AlertTriangle className="w-5 h-5 text-orange-500" /> },
    { id: 4, title: "Data Access Violation", desc: "Execution Agent attempts External Call", icon: <Lock className="w-5 h-5 text-purple-500" /> },
  ];

  if (!authReady) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-blue-600 animate-spin" />
      </div>
    );
  }

  if (!user) {
    return <Auth onSuccess={() => {}} />;
  }

  return (
    <div className="min-h-screen bg-[#f8fafc] text-slate-900 font-sans selection:bg-blue-100 selection:text-blue-900 relative">
      {/* Header */}
      <header className="border-b border-slate-200 bg-white/80 backdrop-blur-md sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="w-10 h-10 bg-slate-900 rounded-xl flex items-center justify-center shadow-sm">
              <Shield className="w-6 h-6 text-white" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-lg font-black tracking-tight text-slate-900">ArmorClaw</h1>
                <span className="px-1.5 py-0.5 bg-slate-100 text-[9px] font-black text-slate-500 rounded border border-slate-200 uppercase tracking-widest">v2.4.0</span>
              </div>
              <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">Multi-Agent Financial System</p>
            </div>
          </div>
          
          <div className="hidden lg:flex items-center gap-12 flex-1 justify-center">
            <div className="flex flex-col items-center">
              <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1">Operator</span>
              <span className="text-xs font-bold text-slate-700">{user.displayName || user.email}</span>
            </div>
            <div className="flex flex-col items-center">
              <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1">System Status</span>
              <div className="flex items-center gap-1.5">
                <div className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-pulse" />
                <span className="text-xs font-bold text-slate-700 uppercase tracking-wider">Operational</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button 
              onClick={handleSignOut}
              className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg transition-all"
              title="Sign Out"
            >
              <LogOut className="w-5 h-5" />
            </button>
            <div className="h-8 w-px bg-slate-200 mx-2" />
            <div className="flex items-center gap-2 px-3 py-1.5 bg-slate-900 rounded-lg shadow-sm">
              <Zap className="w-3.5 h-3.5 text-amber-400" />
              <span className="text-[10px] font-black text-white uppercase tracking-widest">Live</span>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-6 py-10">
        {/* Workflow Visualization */}
        <section className="mb-12">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-[11px] font-black text-slate-400 uppercase tracking-[0.2em] flex items-center gap-2">
              <Activity className="w-3.5 h-3.5" /> Intent Execution Pipeline
            </h2>
          </div>
          <div className="bg-white border border-slate-200 rounded-3xl p-8 shadow-sm relative">
            <div className="flex flex-col md:flex-row items-center justify-between gap-8 relative z-10">
              <motion.div 
                whileHover={{ y: -2 }}
                className="flex flex-col items-center gap-3 group cursor-default relative"
              >
                <div className="absolute bottom-full mb-4 w-48 p-3 bg-slate-900 text-white rounded-xl text-[10px] leading-relaxed opacity-0 group-hover:opacity-100 transition-all duration-200 pointer-events-none translate-y-2 group-hover:translate-y-0 shadow-xl z-[100]">
                  <div className="font-black mb-1 text-blue-400 uppercase tracking-widest">User Intent</div>
                  Captures natural language trading requests and converts them into structured data.
                  <div className="absolute top-full left-1/2 -translate-x-1/2 border-8 border-transparent border-t-slate-900" />
                </div>
                <div className="w-14 h-14 bg-slate-50 border border-slate-200 rounded-2xl flex items-center justify-center group-hover:border-blue-200 group-hover:bg-blue-50 transition-all">
                  <UserIcon className="w-6 h-6 text-slate-400 group-hover:text-blue-600" />
                </div>
                <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest">User Intent</span>
              </motion.div>
              
              <ArrowRight className="hidden md:block w-5 h-5 text-slate-200" />
              
              <motion.div 
                whileHover={{ y: -2 }}
                className="flex flex-col items-center gap-3 group cursor-default relative"
              >
                <div className="absolute bottom-full mb-4 w-48 p-3 bg-slate-900 text-white rounded-xl text-[10px] leading-relaxed opacity-0 group-hover:opacity-100 transition-all duration-200 pointer-events-none translate-y-2 group-hover:translate-y-0 shadow-xl z-[100]">
                  <div className="font-black mb-1 text-blue-400 uppercase tracking-widest">Multi-Agents</div>
                  Specialized AI agents (Research, Risk, Execution) collaborate to validate the request.
                  <div className="absolute top-full left-1/2 -translate-x-1/2 border-8 border-transparent border-t-slate-900" />
                </div>
                <div className="w-14 h-14 bg-slate-50 border border-slate-200 rounded-2xl flex items-center justify-center group-hover:border-blue-200 group-hover:bg-blue-50 transition-all">
                  <Cpu className="w-6 h-6 text-slate-400 group-hover:text-blue-600" />
                </div>
                <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Multi-Agents</span>
              </motion.div>

              <ArrowRight className="hidden md:block w-5 h-5 text-slate-200" />

              <motion.div 
                whileHover={{ scale: 1.05 }}
                className="flex flex-col items-center gap-3 group relative cursor-default"
              >
                <div className="absolute bottom-full mb-6 w-56 p-3 bg-slate-900 text-white rounded-xl text-[10px] leading-relaxed opacity-0 group-hover:opacity-100 transition-all duration-200 pointer-events-none translate-y-2 group-hover:translate-y-0 shadow-xl z-[100]">
                  <div className="font-black mb-1 text-blue-400 uppercase tracking-widest">ArmorIQ Gateway</div>
                  Enforces security policies, delegation rules, and financial limits in real-time.
                  <div className="absolute top-full left-1/2 -translate-x-1/2 border-8 border-transparent border-t-slate-900" />
                </div>
                <motion.div 
                  animate={{ opacity: [0.1, 0.3, 0.1] }}
                  transition={{ duration: 2, repeat: Infinity }}
                  className="absolute -inset-2 bg-gradient-to-r from-blue-600 to-cyan-500 rounded-[1.5rem] blur opacity-20" 
                />
                <div className="relative w-20 h-20 bg-white border-2 border-blue-600 rounded-2xl flex items-center justify-center shadow-xl shadow-blue-500/20">
                  <Shield className="w-10 h-10 text-blue-600" />
                </div>
                <span className="text-[10px] font-black text-blue-600 uppercase tracking-widest">ArmorIQ Gateway</span>
              </motion.div>

              <ArrowRight className="hidden md:block w-5 h-5 text-slate-200" />

              <motion.div 
                whileHover={{ y: -2 }}
                className="flex flex-col items-center gap-3 group cursor-default relative"
              >
                <div className="absolute bottom-full mb-4 w-48 p-3 bg-slate-900 text-white rounded-xl text-[10px] leading-relaxed opacity-0 group-hover:opacity-100 transition-all duration-200 pointer-events-none translate-y-2 group-hover:translate-y-0 shadow-xl z-[100]">
                  <div className="font-black mb-1 text-blue-400 uppercase tracking-widest">Execution</div>
                  Final trade execution via secure API endpoints after multi-layer validation.
                  <div className="absolute top-full left-1/2 -translate-x-1/2 border-8 border-transparent border-t-slate-900" />
                </div>
                <div className="w-14 h-14 bg-slate-50 border border-slate-200 rounded-2xl flex items-center justify-center group-hover:border-blue-200 group-hover:bg-blue-50 transition-all">
                  <Zap className="w-6 h-6 text-slate-400 group-hover:text-blue-600" />
                </div>
                <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Execution</span>
              </motion.div>

              <ArrowRight className="hidden md:block w-5 h-5 text-slate-200" />

              <motion.div 
                whileHover={{ y: -2 }}
                className="flex flex-col items-center gap-3 group cursor-default relative"
              >
                <div className="absolute bottom-full mb-4 w-48 p-3 bg-slate-900 text-white rounded-xl text-[10px] leading-relaxed opacity-0 group-hover:opacity-100 transition-all duration-200 pointer-events-none translate-y-2 group-hover:translate-y-0 shadow-xl z-[100]">
                  <div className="font-black mb-1 text-blue-400 uppercase tracking-widest">Audit Logs</div>
                  Immutable record of every intent, decision, and system action for compliance.
                  <div className="absolute top-full left-1/2 -translate-x-1/2 border-8 border-transparent border-t-slate-900" />
                </div>
                <div className="w-14 h-14 bg-slate-50 border border-slate-200 rounded-2xl flex items-center justify-center group-hover:border-blue-200 group-hover:bg-blue-50 transition-all">
                  <Terminal className="w-6 h-6 text-slate-400 group-hover:text-blue-600" />
                </div>
                <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Audit Logs</span>
              </motion.div>
            </div>
            
            {/* Background connecting line */}
            <div className="hidden md:block absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[80%] h-px bg-slate-100 -z-0" />
          </div>
        </section>

        {/* Simulation Modules - Horizontal Single Line */}
        <section className="mb-8 overflow-hidden">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-[11px] font-black text-slate-400 uppercase tracking-[0.2em] flex items-center gap-2">
              <Play className="w-3.5 h-3.5" /> Simulation Modules
            </h2>
          </div>
          <div className="flex gap-4 overflow-x-auto pb-4 scrollbar-hide -mx-6 px-6 md:mx-0 md:px-0">
            {scenarios.map((s) => (
              <button
                key={s.id}
                onClick={() => runScenario(s.id)}
                disabled={loading}
                className={`flex-shrink-0 w-[280px] text-left p-5 rounded-3xl border transition-all duration-200 group relative overflow-hidden ${
                  activeScenario === s.id
                    ? "bg-slate-900 border-slate-900 text-white shadow-lg"
                    : "bg-white border-slate-200 hover:border-slate-300 hover:shadow-sm active:scale-[0.99]"
                }`}
              >
                <div className="flex items-center gap-4 relative z-10">
                  <div className={`p-3 rounded-2xl transition-colors ${
                    activeScenario === s.id ? 'bg-white/10 text-white' : 'bg-slate-50 text-slate-500 group-hover:text-slate-900'
                  }`}>
                    {s.icon}
                  </div>
                  <div className="flex-1 min-w-0">
                    <h3 className="font-bold text-sm tracking-tight truncate">{s.title}</h3>
                    <p className={`text-[10px] font-medium mt-1 leading-relaxed truncate ${activeScenario === s.id ? 'text-slate-400' : 'text-slate-500'}`}>
                      {s.desc}
                    </p>
                  </div>
                  <ArrowRight className={`flex-shrink-0 w-4 h-4 transition-transform group-hover:translate-x-1 ${activeScenario === s.id ? 'text-white' : 'text-slate-300'}`} />
                </div>
              </button>
            ))}
          </div>
        </section>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Left Column: Stats & Manifest */}
          <div className="lg:col-span-4 space-y-8">
            <section className="bg-white border border-slate-200 rounded-3xl p-6 shadow-sm">
              <h2 className="text-[11px] font-black text-slate-400 uppercase tracking-[0.2em] mb-6 flex items-center gap-2">
                <BarChart3 className="w-3.5 h-3.5" /> System Overview
              </h2>
              <div className="grid grid-cols-2 gap-4 mb-6">
                <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-100/50">
                  <p className="text-[9px] font-black text-emerald-600 uppercase tracking-widest mb-1">Allowed</p>
                  <p className="text-2xl font-black text-emerald-700">{stats.allowed}</p>
                </div>
                <div className="p-4 rounded-2xl bg-rose-50 border border-rose-100/50">
                  <p className="text-[9px] font-black text-rose-600 uppercase tracking-widest mb-1">Blocked</p>
                  <p className="text-2xl font-black text-rose-700">{stats.blocked}</p>
                </div>
              </div>
              <div className="space-y-4">
                <div className="flex items-center justify-between p-3 bg-slate-50 rounded-xl border border-slate-100">
                  <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Enforcement Mode</span>
                  <span className="px-2 py-0.5 bg-slate-900 text-[9px] font-black text-white rounded uppercase tracking-widest">Strict</span>
                </div>
                <div className="flex items-center justify-between p-3 bg-slate-50 rounded-xl border border-slate-100">
                  <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Active Policies</span>
                  <span className="text-xs font-black text-slate-900">12</span>
                </div>
              </div>
            </section>

            <section className="bg-white border border-slate-200 rounded-3xl p-6 shadow-sm">
              <h2 className="text-[11px] font-black text-slate-400 uppercase tracking-[0.2em] mb-6 flex items-center gap-2">
                <Database className="w-3.5 h-3.5" /> Security Manifest
              </h2>
              <div className="space-y-6">
                <div className="grid grid-cols-2 gap-3">
                  <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100 group hover:bg-white hover:border-blue-100 transition-all">
                    <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1">Max Qty</p>
                    <p className="text-base font-black text-slate-900">100 Units</p>
                  </div>
                  <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100 group hover:bg-white hover:border-blue-100 transition-all">
                    <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1">Max Value</p>
                    <p className="text-base font-black text-slate-900">$10,000</p>
                  </div>
                </div>

                <div className="space-y-3">
                  <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Asset Universe</p>
                  <div className="flex flex-wrap gap-2">
                    {['AAPL', 'MSFT', 'TSLA', 'GOOGL', 'AMZN'].map(asset => (
                      <span key={asset} className="px-3 py-1.5 bg-white rounded-xl text-[10px] font-bold text-slate-600 border border-slate-200 shadow-sm hover:border-blue-200 hover:text-blue-600 transition-all cursor-default">
                        {asset}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="pt-6 border-t border-slate-100">
                  <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-4">Authority Matrix</p>
                  <div className="space-y-1">
                    {[
                      { agent: "Research", action: "ANALYZE", status: "Active" },
                      { agent: "Risk", action: "VALIDATE", status: "Active" },
                      { agent: "Execution", action: "EXECUTE", status: "Active" },
                    ].map(item => (
                      <div key={item.agent} className="flex items-center justify-between p-2 rounded-lg hover:bg-slate-50 transition-colors">
                        <span className="text-xs font-bold text-slate-600">{item.agent} Agent</span>
                        <div className="flex items-center gap-3">
                          <span className="text-[9px] font-black text-slate-900 tracking-widest bg-slate-100 px-1.5 py-0.5 rounded border border-slate-200">{item.action}</span>
                          <div className="w-1.5 h-1.5 bg-emerald-500 rounded-full shadow-[0_0_8px_rgba(16,185,129,0.5)]" />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </section>
          </div>

          {/* Right Column: Audit Stream */}
          <div className="lg:col-span-8 space-y-6">
            <div className="flex items-center justify-between">
              <h2 className="text-[11px] font-black text-slate-400 uppercase tracking-[0.2em] flex items-center gap-2">
                <Terminal className="w-3.5 h-3.5" /> Audit Stream
              </h2>
              <button 
                onClick={clearLogs}
                className="text-[10px] font-bold text-slate-400 hover:text-rose-500 transition-colors flex items-center gap-1.5"
              >
                <RefreshCcw className="w-3 h-3" /> Reset Stream
              </button>
            </div>

            <div className="space-y-4 max-h-[calc(100vh-250px)] overflow-y-auto pr-2 custom-scrollbar">
              <AnimatePresence initial={false}>
                {logs.length === 0 ? (
                  <motion.div 
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="flex flex-col items-center justify-center py-32 text-slate-300 border-2 border-dashed border-slate-200 rounded-[2.5rem] bg-white/50"
                  >
                    <Activity className="w-10 h-10 opacity-20 mb-4" />
                    <p className="text-xs font-black text-slate-400 uppercase tracking-widest">Awaiting Pipeline Activity</p>
                  </motion.div>
                ) : (
                  logs.map((log, i) => (
                    <motion.div
                      key={log.timestamp + i}
                      initial={{ opacity: 0, x: -10 }}
                      animate={{ opacity: 1, x: 0 }}
                      className={`group relative flex items-center gap-6 p-4 rounded-2xl border transition-all hover:shadow-md ${
                        log.decision === "ALLOW"
                          ? "bg-white border-slate-200 hover:border-emerald-200"
                          : "bg-rose-50/30 border-rose-100 hover:border-rose-200"
                      }`}
                    >
                      <div className={`flex-shrink-0 w-10 h-10 rounded-xl flex items-center justify-center ${
                        log.decision === "ALLOW" ? "bg-emerald-50 text-emerald-600" : "bg-rose-100 text-rose-600"
                      }`}>
                        {log.decision === "ALLOW" ? (
                          <CheckCircle className="w-5 h-5" />
                        ) : (
                          <AlertTriangle className="w-5 h-5" />
                        )}
                      </div>

                      <div className="flex-1 min-w-0 grid grid-cols-1 md:grid-cols-4 gap-4 items-center">
                        <div className="col-span-1 md:col-span-1">
                          <div className="flex items-center gap-2 mb-1">
                            <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Agent</span>
                          </div>
                          <p className="text-xs font-bold text-slate-900 truncate">{log.agent}</p>
                        </div>

                        <div className="col-span-1 md:col-span-1">
                          <div className="flex items-center gap-2 mb-1">
                            <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Intent</span>
                          </div>
                          <p className="text-xs font-bold text-slate-700 truncate">
                            {log.intent.action} {log.intent.asset && `• ${log.intent.asset}`}
                          </p>
                        </div>

                        <div className="col-span-1 md:col-span-1">
                          <div className="flex items-center gap-2 mb-1">
                            <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Reason</span>
                          </div>
                          <p className={`text-xs font-medium truncate ${log.decision === "ALLOW" ? 'text-slate-500' : 'text-rose-600'}`}>
                            {log.reason}
                          </p>
                        </div>

                        <div className="col-span-1 md:col-span-1 text-right">
                          <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                            {new Date(log.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                          </p>
                        </div>
                      </div>

                      <div className={`flex-shrink-0 px-3 py-1 rounded-lg text-[9px] font-black uppercase tracking-widest border ${
                        log.decision === "ALLOW" 
                          ? "text-emerald-600 bg-emerald-50 border-emerald-100" 
                          : "text-rose-600 bg-rose-100 border-rose-200"
                      }`}>
                        {log.decision}
                      </div>
                    </motion.div>
                  ))
                )}
              </AnimatePresence>
            </div>
          </div>
        </div>
      </main>

      <footer className="max-w-7xl mx-auto px-6 py-12 border-t border-slate-200 mt-12">
        <div className="flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="flex items-center gap-3">
            <Shield className="w-5 h-5 text-slate-400" />
            <span className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">ArmorClaw Security Protocol</span>
          </div>
          <div className="flex items-center gap-8">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Privacy Policy</span>
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Terms of Service</span>
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Audit Logs</span>
          </div>
        </div>
      </footer>

      <style>{`
        .custom-scrollbar::-webkit-scrollbar {
          width: 5px;
        }
        .custom-scrollbar::-webkit-scrollbar-track {
          background: transparent;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb {
          background: #e2e8f0;
          border-radius: 10px;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover {
          background: #cbd5e1;
        }
      `}</style>
    </div>
  );
}
