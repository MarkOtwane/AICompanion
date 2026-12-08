import { useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { useLocation } from "wouter";

function AuthForm({ mode }: { mode: "login" | "register" }) {
  const { login, register } = useAuth();
  const [, setLocation] = useLocation();
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState("");
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (mode === "login") await login(username, password);
      else await register(username, email, password);
      setLocation("/");
    } catch (e: any) { setErr(e.message); }
  };
  return (
    <div className="max-w-sm mx-auto mt-20 space-y-4">
      <h1 className="text-2xl font-semibold">{mode === "login" ? "Login" : "Register"}</h1>
      <form onSubmit={submit} className="space-y-3">
        <input className="w-full border rounded px-3 py-2" placeholder="Username" value={username} onChange={(e) => setUsername(e.target.value)} />
        {mode === "register" && <input className="w-full border rounded px-3 py-2" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} />}
        <input className="w-full border rounded px-3 py-2" type="password" placeholder="Password" value={password} onChange={(e) => setPassword(e.target.value)} />
        {err && <div className="text-red-500 text-sm">{err}</div>}
        <button className="w-full rounded bg-primary px-3 py-2 text-primary-foreground">{mode === "login" ? "Login" : "Register"}</button>
      </form>
      <a className="text-sm underline" href={mode === "login" ? "/register" : "/login"}>{mode === "login" ? "Need an account?" : "Have an account?"}</a>
    </div>
  );
}

export function LoginPage() { return <AuthForm mode="login" />; }
export function RegisterPage() { return <AuthForm mode="register" />; }

export function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [msg, setMsg] = useState("");
  return (
    <div className="max-w-sm mx-auto mt-20 space-y-4">
      <h1 className="text-2xl font-semibold">Forgot Password</h1>
      <input className="w-full border rounded px-3 py-2" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} />
      <button className="w-full rounded bg-primary px-3 py-2 text-primary-foreground" onClick={async () => {
        const r = await fetch("/api/auth/password-reset/request", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email }) });
        setMsg(await r.text());
      }}>Send Reset</button>
      {msg && <div className="text-sm">{msg}</div>}
    </div>
  );
}
