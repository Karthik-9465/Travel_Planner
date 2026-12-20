import React, { useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Compass, CheckCircle2 } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { authApi } from "../api/services";
import { extractApiError } from "../api/client";
import { loginSchema, registerSchema } from "../validations/schemas";
import { Button } from "../components/common/Button";

export function LoginPage() {
  const { login } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from || "/dashboard";
  const [submitting, setSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<{ email: string; password: string }>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
    mode: "onSubmit",
  });

  const onSubmit = async (vals: { email: string; password: string }) => {
    setSubmitting(true);
    try {
      const user = await login(vals.email, vals.password);
      showToast("Welcome back!", "success");
      navigate(user.onboarding_completed ? from : "/onboarding", { replace: true });
    } catch (err) {
      showToast(extractApiError(err, "Invalid email or password."), "error");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-[78vh] flex items-center justify-center px-4 py-12">
      <div className="card-surface max-w-4xl w-full overflow-hidden grid grid-cols-1 md:grid-cols-2 shadow-elevated">
        <div className="hidden md:flex flex-col justify-between p-9 bg-forest-800 text-white relative overflow-hidden">
          <div className="absolute -bottom-16 -right-16 w-56 h-56 rounded-full bg-amberaccent-500/20 blur-2xl pointer-events-none" />
          <div className="relative space-y-2">
            <span className="inline-block text-[11px] font-semibold uppercase tracking-widest text-amberaccent-400">
              VoyageAI Travel Planner
            </span>
            <h2 className="font-display text-2xl font-extrabold leading-snug">
              Curated Indian journeys, guided by live maps &amp; AI.
            </h2>
          </div>
          <p className="relative text-xs text-sand-100/75 leading-relaxed">
            Access your saved trips, INR budgets, personalized recommendations, live Ola Maps discovery, and AI travel assistant.
          </p>
        </div>
        <div className="p-8 sm:p-10 space-y-6">
          <div className="text-center space-y-2">
          <div className="w-11 h-11 rounded-xl bg-tealaccent-600 text-white flex items-center justify-center mx-auto">
            <Compass className="w-6 h-6" />
          </div>
          <h1 className="text-2xl font-bold text-navy-900 dark:text-white">Sign in to VoyageAI</h1>
          <p className="text-sm text-slate-600 dark:text-slate-300">Access your trips, personalized matches, and AI assistant.</p>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
          <div>
            <label htmlFor="login-email" className="block text-sm font-medium mb-1">Email</label>
            <input
              id="login-email"
              type="email"
              autoComplete="email"
              {...register("email")}
              placeholder="you@example.com"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-navy-600 bg-white dark:bg-navy-900 text-sm"
            />
            {errors.email && <p className="text-xs text-rose-600 mt-1">{errors.email.message}</p>}
          </div>
          <div>
            <div className="flex items-center justify-between mb-1">
              <label htmlFor="login-password" className="text-sm font-medium">Password</label>
              <Link to="/forgot-password" className="text-xs text-tealaccent-600 hover:underline">
                Forgot password?
              </Link>
            </div>
            <input
              id="login-password"
              type="password"
              autoComplete="current-password"
              {...register("password")}
              placeholder="••••••••"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-navy-600 bg-white dark:bg-navy-900 text-sm"
            />
            {errors.password && <p className="text-xs text-rose-600 mt-1">{errors.password.message}</p>}
          </div>
          <Button type="submit" className="w-full" loading={submitting}>
            Sign In
          </Button>
        </form>

        <p className="text-center text-sm text-slate-600 dark:text-slate-300">
          Don&apos;t have an account?{" "}
          <Link to="/register" className="text-tealaccent-600 font-semibold hover:underline">
            Create Account
          </Link>
        </p>
        </div>
      </div>
    </div>
  );
}

export function RegisterPage() {
  const { register: registerUser } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [submitting, setSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(registerSchema),
  });

  const onSubmit = async (vals: Record<string, string>) => {
    setSubmitting(true);
    try {
      await registerUser(vals);
      showToast("Account created! Let's personalize your travel profile.", "success");
      navigate("/onboarding", { replace: true });
    } catch (err) {
      showToast(extractApiError(err, "Registration failed."), "error");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-[75vh] flex items-center justify-center px-4 py-12">
      <div className="card-surface max-w-md w-full p-8 space-y-6">
        <div className="text-center space-y-1.5">
          <h1 className="text-2xl font-bold text-navy-900 dark:text-white">Create your VoyageAI account</h1>
          <p className="text-sm text-slate-600 dark:text-slate-300">Start building personalized itineraries in minutes.</p>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
          <div>
            <label htmlFor="register-full-name" className="block text-sm font-medium mb-1">Full Name</label>
            <input
              id="register-full-name"
              autoComplete="name"
              {...register("full_name")}
              placeholder="Alex Rivera"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-navy-600 bg-white dark:bg-navy-900 text-sm"
            />
            {errors.full_name && <p className="text-xs text-rose-600 mt-1">{String(errors.full_name.message)}</p>}
          </div>
          <div>
            <label htmlFor="register-username" className="block text-sm font-medium mb-1">Username</label>
            <input
              id="register-username"
              autoComplete="username"
              {...register("username")}
              placeholder="alex_travels"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-navy-600 bg-white dark:bg-navy-900 text-sm"
            />
            {errors.username && <p className="text-xs text-rose-600 mt-1">{String(errors.username.message)}</p>}
          </div>
          <div>
            <label htmlFor="register-email" className="block text-sm font-medium mb-1">Email</label>
            <input
              id="register-email"
              type="email"
              autoComplete="email"
              {...register("email")}
              placeholder="alex@example.com"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-navy-600 bg-white dark:bg-navy-900 text-sm"
            />
            {errors.email && <p className="text-xs text-rose-600 mt-1">{String(errors.email.message)}</p>}
          </div>
          <div>
            <label htmlFor="register-password" className="block text-sm font-medium mb-1">Password</label>
            <input
              id="register-password"
              type="password"
              autoComplete="new-password"
              {...register("password")}
              placeholder="At least 8 characters"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-navy-600 bg-white dark:bg-navy-900 text-sm"
            />
            {errors.password && <p className="text-xs text-rose-600 mt-1">{String(errors.password.message)}</p>}
          </div>
          <div>
            <label htmlFor="register-confirm-password" className="block text-sm font-medium mb-1">Confirm Password</label>
            <input
              id="register-confirm-password"
              type="password"
              autoComplete="new-password"
              {...register("confirm_password")}
              placeholder="Repeat password"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-navy-600 bg-white dark:bg-navy-900 text-sm"
            />
            {errors.confirm_password && (
              <p className="text-xs text-rose-600 mt-1">{String(errors.confirm_password.message)}</p>
            )}
          </div>
          <Button type="submit" className="w-full" loading={submitting}>
            Create Account
          </Button>
        </form>

        <p className="text-center text-sm text-slate-600 dark:text-slate-300">
          Already registered?{" "}
          <Link to="/login" className="text-tealaccent-600 font-semibold hover:underline">
            Sign In
          </Link>
        </p>
      </div>
    </div>
  );
}

export function ForgotPasswordPage() {
  const { showToast } = useToast();
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await authApi.requestPasswordReset(email);
      setSent(true);
      showToast("Reset instructions dispatched if account exists.", "success");
    } catch (err) {
      showToast(extractApiError(err), "error");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[70vh] flex items-center justify-center px-4">
      <div className="card-surface max-w-md w-full p-8 space-y-5">
        <h1 className="text-xl font-bold text-navy-900 dark:text-white">Reset your password</h1>
        {sent ? (
          <div className="space-y-4">
            <p className="text-sm text-slate-600 dark:text-slate-300">
              If an account exists for <strong>{email}</strong>, password reset instructions have been sent.
            </p>
            <Link to="/login" className="text-sm font-semibold text-tealaccent-600 hover:underline">
              Return to Sign In
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Enter your account email"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-navy-600 bg-white dark:bg-navy-900 text-sm"
            />
            <Button type="submit" className="w-full" loading={loading}>
              Send Reset Link
            </Button>
          </form>
        )}
      </div>
    </div>
  );
}

export function ResetPasswordPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [newPassword, setNewPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const uid = params.get("uid") || "";
  const token = params.get("token") || "";

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await authApi.confirmPasswordReset({ uid, token, new_password: newPassword });
      showToast("Password reset successful. Sign in with your new password.", "success");
      navigate("/login");
    } catch (err) {
      showToast(extractApiError(err), "error");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[70vh] flex items-center justify-center px-4">
      <div className="card-surface max-w-md w-full p-8 space-y-5">
        <h1 className="text-xl font-bold text-navy-900 dark:text-white">Choose a new password</h1>
        <form onSubmit={handleSubmit} className="space-y-4">
          <input
            type="password"
            required
            minLength={8}
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="New password (min 8 chars)"
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-navy-600 bg-white dark:bg-navy-900 text-sm"
          />
          <Button type="submit" className="w-full" loading={loading} disabled={!uid || !token}>
            Update Password
          </Button>
        </form>
      </div>
    </div>
  );
}

export function VerifyEmailPage() {
  const [params] = useSearchParams();
  const token = params.get("token") || "";
  const [status, setStatus] = useState<"idle" | "done" | "error">("idle");
  const { showToast } = useToast();

  const verify = async () => {
    try {
      await authApi.verifyEmail(token);
      setStatus("done");
      showToast("Email verified!", "success");
    } catch (err) {
      setStatus("error");
      showToast(extractApiError(err), "error");
    }
  };

  return (
    <div className="min-h-[70vh] flex items-center justify-center px-4">
      <div className="card-surface max-w-md w-full p-8 text-center space-y-4">
        <CheckCircle2 className="w-10 h-10 text-tealaccent-600 mx-auto" />
        <h1 className="text-xl font-bold text-navy-900 dark:text-white">Email Verification</h1>
        {status === "done" ? (
          <p className="text-sm text-emerald-700 dark:text-emerald-300">Your email has been verified.</p>
        ) : (
          <>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              Click below to confirm your email verification token.
            </p>
            <Button onClick={verify} disabled={!token}>
              Verify Email
            </Button>
          </>
        )}
      </div>
    </div>
  );
}
