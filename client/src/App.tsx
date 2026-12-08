import { Switch, Route } from "wouter";
import { QueryClientProvider } from "@tanstack/react-query";
import { queryClient } from "./lib/queryClient";
import { Toaster } from "@/components/ui/toaster";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { Layout } from "./components/Layout";
import Dashboard from "./pages/Dashboard";
import Apps from "./pages/Apps";
import Gaming from "./pages/Gaming";
import Activities from "./pages/Activities";
import Analytics from "./pages/Analytics";
import Coach from "./pages/Coach";
import Notifications from "./pages/Notifications";
import Settings from "./pages/Settings";
import { LoginPage, RegisterPage, ForgotPasswordPage } from "./pages/Auth";

function Protected({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) return <div className="p-6">Loading...</div>;
  if (!user) { window.location.href = "/login"; return null; }
  return <Layout>{children}</Layout>;
}

function Router() {
  return (
    <Switch>
      <Route path="/login" component={LoginPage} />
      <Route path="/register" component={RegisterPage} />
      <Route path="/forgot-password" component={ForgotPasswordPage} />
      <Route path="/">{() => <Protected><Dashboard /></Protected>}</Route>
      <Route path="/apps">{() => <Protected><Apps /></Protected>}</Route>
      <Route path="/gaming">{() => <Protected><Gaming /></Protected>}</Route>
      <Route path="/activities">{() => <Protected><Activities /></Protected>}</Route>
      <Route path="/analytics">{() => <Protected><Analytics /></Protected>}</Route>
      <Route path="/coach">{() => <Protected><Coach /></Protected>}</Route>
      <Route path="/notifications">{() => <Protected><Notifications /></Protected>}</Route>
      <Route path="/settings">{() => <Protected><Settings /></Protected>}</Route>
    </Switch>
  );
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <Router />
        <Toaster />
      </AuthProvider>
    </QueryClientProvider>
  );
}
