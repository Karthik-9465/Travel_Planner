import React, { useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { Compass, Menu, Moon, Sun, X, LogOut, ShieldCheck } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { useTheme } from "../../context/ThemeContext";
import { Button } from "../common/Button";

export function Navbar() {
  const { user, logout } = useAuth();
  const { dark, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLogout = async () => {
    await logout();
    navigate("/");
    setMobileOpen(false);
  };

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `text-[13px] font-medium px-3 py-2 rounded-full whitespace-nowrap transition-all duration-150 ${
      isActive
        ? "bg-forest-800 text-white shadow-sm dark:bg-tealaccent-600 dark:text-white"
        : "text-charcoal/80 dark:text-slate-200 hover:bg-sand-100 hover:text-forest-800 dark:hover:bg-navy-800 dark:hover:text-white"
    }`;

  const userInitial = (user?.full_name || user?.username || "V").charAt(0).toUpperCase();

  return (
    <header className="sticky top-0 z-40 border-b border-sand-200/90 dark:border-navy-700 bg-sand-50/90 dark:bg-navy-950/90 backdrop-blur-md">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        <Link
          to="/"
          className="flex items-center gap-2.5 text-forest-800 dark:text-white font-display font-extrabold text-lg tracking-tight shrink-0"
        >
          <span className="relative w-9 h-9 rounded-xl bg-forest-800 text-white flex items-center justify-center shadow-soft">
            <Compass className="w-5 h-5" />
            <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-amberaccent-500 ring-2 ring-sand-50 dark:ring-navy-950" />
          </span>
          <span>
            Voyage<span className="text-tealaccent-600 dark:text-amberaccent-400">AI</span>
          </span>
        </Link>

        <nav className="hidden lg:flex items-center gap-1 bg-white/80 dark:bg-navy-900/70 border border-sand-200/80 dark:border-navy-700 rounded-full px-1.5 py-1 shadow-soft" aria-label="Main navigation">
          <NavLink to="/destinations" className={navLinkClass}>
            Destinations
          </NavLink>
          <NavLink to="/stays-dining" className={navLinkClass}>
            Hotels &amp; Dining
          </NavLink>
          {user && (
            <>
              <NavLink to="/dashboard" className={navLinkClass}>
                Dashboard
              </NavLink>
              <NavLink to="/recommendations" className={navLinkClass}>
                For You
              </NavLink>
              <NavLink to="/trips" className={navLinkClass}>
                Trips
              </NavLink>
              <NavLink to="/wishlist" className={navLinkClass}>
                Wishlist
              </NavLink>
              <NavLink to="/assistant" className={navLinkClass}>
                AI Assistant
              </NavLink>
              {user.is_staff && (
                <NavLink to="/admin" className={navLinkClass}>
                  <span className="inline-flex items-center gap-1">
                    <ShieldCheck className="w-3.5 h-3.5" /> Admin
                  </span>
                </NavLink>
              )}
            </>
          )}
        </nav>

        <div className="hidden lg:flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={toggleTheme}
            className="w-9 h-9 rounded-full border border-sand-200 dark:border-navy-700 bg-white dark:bg-navy-900 text-charcoal/80 dark:text-slate-200 hover:border-tealaccent-200 hover:text-forest-800 dark:hover:text-amberaccent-400 flex items-center justify-center transition-colors"
            aria-label="Toggle color theme"
          >
            {dark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
          {user ? (
            <>
              <Link
                to="/profile"
                className="inline-flex items-center gap-2 pl-1.5 pr-3 py-1 rounded-full border border-sand-200 dark:border-navy-700 bg-white dark:bg-navy-900 text-xs font-semibold text-charcoal dark:text-slate-100 hover:border-tealaccent-200 transition-colors"
              >
                <span className="w-7 h-7 rounded-full bg-forest-800 text-amberaccent-400 flex items-center justify-center text-xs font-bold">
                  {userInitial}
                </span>
                <span className="max-w-[120px] truncate">{user.full_name || user.username}</span>
              </Link>
              <Button variant="outline" size="sm" className="rounded-full" onClick={handleLogout}>
                <LogOut className="w-3.5 h-3.5" /> Sign Out
              </Button>
            </>
          ) : (
            <>
              <Button variant="ghost" size="sm" className="rounded-full" onClick={() => navigate("/login")}>
                Sign In
              </Button>
              <Button size="sm" className="rounded-full" onClick={() => navigate("/register")}>
                Create Account
              </Button>
            </>
          )}
        </div>

        <button
          type="button"
          className="lg:hidden p-2 rounded-xl border border-sand-200 dark:border-navy-700 bg-white dark:bg-navy-900 text-forest-800 dark:text-slate-100"
          onClick={() => setMobileOpen((o) => !o)}
          aria-label="Toggle mobile menu"
        >
          {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {mobileOpen && (
        <div className="lg:hidden border-t border-sand-200 dark:border-navy-700 bg-white dark:bg-navy-900 px-4 py-4 space-y-3 shadow-elevated">
          <div className="flex flex-col gap-1">
            <NavLink to="/destinations" className={navLinkClass} onClick={() => setMobileOpen(false)}>
              Destinations
            </NavLink>
            <NavLink to="/stays-dining" className={navLinkClass} onClick={() => setMobileOpen(false)}>
              Hotels &amp; Dining
            </NavLink>
            {user && (
              <>
                <NavLink to="/dashboard" className={navLinkClass} onClick={() => setMobileOpen(false)}>
                  Dashboard
                </NavLink>
                <NavLink to="/recommendations" className={navLinkClass} onClick={() => setMobileOpen(false)}>
                  For You — AI Recommendations
                </NavLink>
                <NavLink to="/trips" className={navLinkClass} onClick={() => setMobileOpen(false)}>
                  Trips
                </NavLink>
                <NavLink to="/wishlist" className={navLinkClass} onClick={() => setMobileOpen(false)}>
                  Wishlist
                </NavLink>
                <NavLink to="/assistant" className={navLinkClass} onClick={() => setMobileOpen(false)}>
                  AI Assistant
                </NavLink>
                <NavLink to="/profile" className={navLinkClass} onClick={() => setMobileOpen(false)}>
                  Profile &amp; Preferences
                </NavLink>
                {user.is_staff && (
                  <NavLink to="/admin" className={navLinkClass} onClick={() => setMobileOpen(false)}>
                    Admin Dashboard
                  </NavLink>
                )}
              </>
            )}
          </div>
          <div className="pt-3 border-t border-sand-200 dark:border-navy-700 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={toggleTheme}
              className="inline-flex items-center gap-2 text-sm text-charcoal dark:text-slate-200 px-2 py-1"
            >
              {dark ? <Sun className="w-4 h-4 text-amberaccent-500" /> : <Moon className="w-4 h-4 text-forest-800" />}
              <span>{dark ? "Light Mode" : "Dark Mode"}</span>
            </button>
            {user ? (
              <Button variant="outline" size="sm" className="rounded-full" onClick={handleLogout}>
                Sign Out
              </Button>
            ) : (
              <div className="flex gap-2">
                <Button variant="outline" size="sm" className="rounded-full" onClick={() => { setMobileOpen(false); navigate("/login"); }}>
                  Sign In
                </Button>
                <Button size="sm" className="rounded-full" onClick={() => { setMobileOpen(false); navigate("/register"); }}>
                  Create Account
                </Button>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
}

export function Footer() {
  return (
    <footer className="bg-forest-800 text-sand-100 mt-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-10">
        <div className="space-y-4">
          <div className="flex items-center gap-2.5 font-display font-extrabold text-white text-xl">
            <span className="w-9 h-9 rounded-xl bg-white/10 text-amberaccent-400 flex items-center justify-center">
              <Compass className="w-5 h-5" />
            </span>
            <span>
              Voyage<span className="text-amberaccent-400">AI</span>
            </span>
          </div>
          <p className="text-sm text-sand-100/75 leading-relaxed">
            Intelligent travel planning combining curated Indian destinations, live Ola Maps discovery, weather insights, and explainable recommendations.
          </p>
        </div>
        <div>
          <h4 className="font-display font-semibold text-sm uppercase tracking-wider text-amberaccent-400 mb-4">
            Explore
          </h4>
          <ul className="space-y-2.5 text-sm text-sand-100/80">
            <li><Link to="/destinations" className="hover:text-white transition-colors">Destinations</Link></li>
            <li><Link to="/stays-dining" className="hover:text-white transition-colors">Hotels &amp; Dining</Link></li>
            <li><Link to="/recommendations" className="hover:text-white transition-colors">AI Recommendations</Link></li>
          </ul>
        </div>
        <div>
          <h4 className="font-display font-semibold text-sm uppercase tracking-wider text-amberaccent-400 mb-4">
            Planning Tools
          </h4>
          <ul className="space-y-2.5 text-sm text-sand-100/80">
            <li><Link to="/trips" className="hover:text-white transition-colors">Smart Trip Planner</Link></li>
            <li><Link to="/wishlist" className="hover:text-white transition-colors">Wishlist &amp; Saved Trips</Link></li>
            <li><Link to="/assistant" className="hover:text-white transition-colors">AI Travel Assistant</Link></li>
          </ul>
        </div>
        <div>
          <h4 className="font-display font-semibold text-sm uppercase tracking-wider text-amberaccent-400 mb-4">
            Account &amp; Transparency
          </h4>
          <ul className="space-y-2.5 text-sm text-sand-100/80">
            <li><Link to="/login" className="hover:text-white transition-colors">Sign In</Link></li>
            <li><Link to="/register" className="hover:text-white transition-colors">Create Account</Link></li>
            <li className="text-xs text-sand-100/60 leading-relaxed pt-1">
              Curated catalog entries are clearly labeled separately from live Ola Maps &amp; OpenWeatherMap data.
            </li>
          </ul>
        </div>
      </div>
      <div className="border-t border-white/10 py-5 text-center text-xs text-sand-100/60">
        © {new Date().getFullYear()} VoyageAI Travel Planner. Crafted for thoughtful exploration.
      </div>
    </footer>
  );
}
