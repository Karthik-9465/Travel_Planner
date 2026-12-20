import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ShieldCheck, Sliders, User as UserIcon } from "lucide-react";
import { authApi, profileApi } from "../api/services";
import { extractApiError } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { Button } from "../components/common/Button";
import { Badge } from "../components/common/UiAtoms";

export function ProfilePreferencesPage() {
  const { user, refreshUser } = useAuth();
  const { showToast } = useToast();
  const [profileForm, setProfileForm] = useState({
    full_name: "",
    phone: "",
    country: "",
    bio: "",
    preferred_currency: "INR",
  });
  const [pwForm, setPwForm] = useState({ current_password: "", new_password: "" });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    profileApi.getProfile().then((p) => {
      setProfileForm({
        full_name: p.full_name || "",
        phone: p.phone || "",
        country: p.country || "",
        bio: p.bio || "",
        preferred_currency: p.preferred_currency || "INR",
      });
    });
  }, []);

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await profileApi.updateProfile(profileForm);
      await refreshUser();
      showToast("Profile updated.", "success");
    } catch (err) {
      showToast(extractApiError(err), "error");
    } finally {
      setSaving(false);
    }
  };

  const changePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await authApi.changePassword(pwForm);
      setPwForm({ current_password: "", new_password: "" });
      showToast("Password changed successfully.", "success");
    } catch (err) {
      showToast(extractApiError(err), "error");
    }
  };

  const resendVerify = async () => {
    try {
      await authApi.resendVerification();
      showToast("Verification email sent.", "success");
    } catch (err) {
      showToast(extractApiError(err), "error");
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-navy-900 dark:text-white">Profile &amp; Settings</h1>
          <p className="text-sm text-slate-600 dark:text-slate-300">{user?.email}</p>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant={user?.is_email_verified ? "teal" : "amber"}>
            {user?.is_email_verified ? "Email Verified" : "Email Unverified"}
          </Badge>
          {!user?.is_email_verified && (
            <Button size="sm" variant="outline" onClick={resendVerify}>
              Resend Verification
            </Button>
          )}
          <Link to="/onboarding">
            <Button size="sm" variant="secondary">
              <Sliders className="w-4 h-4" /> Edit Travel Preferences
            </Button>
          </Link>
        </div>
      </div>

      <form onSubmit={saveProfile} className="card-surface p-6 space-y-4">
        <h2 className="font-semibold text-navy-900 dark:text-white flex items-center gap-2">
          <UserIcon className="w-4 h-4 text-tealaccent-600" /> Personal Details
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium mb-1">Full Name</label>
            <input
              value={profileForm.full_name}
              onChange={(e) => setProfileForm({ ...profileForm, full_name: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-navy-600 bg-white dark:bg-navy-900 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Home Country</label>
            <input
              value={profileForm.country}
              onChange={(e) => setProfileForm({ ...profileForm, country: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-navy-600 bg-white dark:bg-navy-900 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Phone</label>
            <input
              value={profileForm.phone}
              onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-navy-600 bg-white dark:bg-navy-900 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Preferred Currency</label>
            <select
              value={profileForm.preferred_currency}
              onChange={(e) => setProfileForm({ ...profileForm, preferred_currency: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-navy-600 bg-white dark:bg-navy-900 text-sm"
            >
              {["USD", "EUR", "GBP", "INR", "JPY", "CAD", "AUD"].map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium mb-1">Travel Bio</label>
            <textarea
              rows={3}
              value={profileForm.bio}
              onChange={(e) => setProfileForm({ ...profileForm, bio: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-navy-600 bg-white dark:bg-navy-900 text-sm"
            />
          </div>
        </div>
        <Button type="submit" loading={saving}>Save Profile</Button>
      </form>

      <form onSubmit={changePassword} className="card-surface p-6 space-y-4">
        <h2 className="font-semibold text-navy-900 dark:text-white flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-tealaccent-600" /> Security — Change Password
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <input
            type="password"
            required
            placeholder="Current password"
            value={pwForm.current_password}
            onChange={(e) => setPwForm({ ...pwForm, current_password: e.target.value })}
            className="px-3 py-2 rounded-xl border border-slate-200 dark:border-navy-600 bg-white dark:bg-navy-900 text-sm"
          />
          <input
            type="password"
            required
            minLength={8}
            placeholder="New password (min 8 chars)"
            value={pwForm.new_password}
            onChange={(e) => setPwForm({ ...pwForm, new_password: e.target.value })}
            className="px-3 py-2 rounded-xl border border-slate-200 dark:border-navy-600 bg-white dark:bg-navy-900 text-sm"
          />
        </div>
        <Button type="submit" variant="outline">Update Password</Button>
      </form>
    </div>
  );
}
