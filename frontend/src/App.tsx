import React, { Suspense, lazy } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AuthProvider } from "./context/AuthContext";
import { ToastProvider } from "./context/ToastContext";
import { ThemeProvider } from "./context/ThemeContext";
import { ErrorBoundary } from "./components/common/ErrorBoundary";
import { AdminRoute, MainLayout, ProtectedRoute } from "./components/layout/Layouts";

const LandingPage = lazy(() => import("./pages/LandingPage").then((m) => ({ default: m.LandingPage })));
const LoginPage = lazy(() => import("./pages/AuthPages").then((m) => ({ default: m.LoginPage })));
const RegisterPage = lazy(() => import("./pages/AuthPages").then((m) => ({ default: m.RegisterPage })));
const ForgotPasswordPage = lazy(() => import("./pages/AuthPages").then((m) => ({ default: m.ForgotPasswordPage })));
const ResetPasswordPage = lazy(() => import("./pages/AuthPages").then((m) => ({ default: m.ResetPasswordPage })));
const VerifyEmailPage = lazy(() => import("./pages/AuthPages").then((m) => ({ default: m.VerifyEmailPage })));
const DestinationsPage = lazy(() => import("./pages/DestinationsPage").then((m) => ({ default: m.DestinationsPage })));
const DestinationDetailPage = lazy(() => import("./pages/DestinationDetailPage").then((m) => ({ default: m.DestinationDetailPage })));
const HotelsRestaurantsPage = lazy(() => import("./pages/HotelsRestaurantsPage").then((m) => ({ default: m.HotelsRestaurantsPage })));
const OnboardingPage = lazy(() => import("./pages/OnboardingPage").then((m) => ({ default: m.OnboardingPage })));
const DashboardPage = lazy(() => import("./pages/DashboardPage").then((m) => ({ default: m.DashboardPage })));
const RecommendationsPage = lazy(() => import("./pages/RecommendationsPage").then((m) => ({ default: m.RecommendationsPage })));
const TripsPage = lazy(() => import("./pages/TripsPage").then((m) => ({ default: m.TripsPage })));
const TripDetailPage = lazy(() => import("./pages/TripDetailPage").then((m) => ({ default: m.TripDetailPage })));
const SharedTripPage = lazy(() => import("./pages/TripDetailPage").then((m) => ({ default: m.SharedTripPage })));
const WishlistPage = lazy(() => import("./pages/WishlistPage").then((m) => ({ default: m.WishlistPage })));
const AssistantPage = lazy(() => import("./pages/AssistantPage").then((m) => ({ default: m.AssistantPage })));
const ProfilePreferencesPage = lazy(() => import("./pages/ProfilePreferencesPage").then((m) => ({ default: m.ProfilePreferencesPage })));
const AdminDashboardPage = lazy(() => import("./pages/AdminDashboardPage").then((m) => ({ default: m.AdminDashboardPage })));

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 30_000,
      refetchOnWindowFocus: false,
    },
  },
});

function PageLoader() {
  return (
    <div className="min-h-[60vh] flex items-center justify-center">
      <div className="w-8 h-8 border-4 border-tealaccent-600 border-t-transparent rounded-full animate-spin" />
    </div>
  );
}

export function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <QueryClientProvider client={queryClient}>
          <ToastProvider>
            <AuthProvider>
              <BrowserRouter>
                <Suspense fallback={<PageLoader />}>
                  <Routes>
                    <Route element={<MainLayout />}>
                      <Route path="/" element={<LandingPage />} />
                      <Route path="/login" element={<LoginPage />} />
                      <Route path="/register" element={<RegisterPage />} />
                      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
                      <Route path="/reset-password" element={<ResetPasswordPage />} />
                      <Route path="/verify-email" element={<VerifyEmailPage />} />
                      <Route path="/destinations" element={<DestinationsPage />} />
                      <Route path="/destinations/:slug" element={<DestinationDetailPage />} />
                      <Route path="/stays-dining" element={<HotelsRestaurantsPage />} />
                      <Route path="/trips/shared/:token" element={<SharedTripPage />} />

                      <Route element={<ProtectedRoute />}>
                        <Route path="/onboarding" element={<OnboardingPage />} />
                        <Route path="/dashboard" element={<DashboardPage />} />
                        <Route path="/recommendations" element={<RecommendationsPage />} />
                        <Route path="/trips" element={<TripsPage />} />
                        <Route path="/trips/:id" element={<TripDetailPage />} />
                        <Route path="/wishlist" element={<WishlistPage />} />
                        <Route path="/assistant" element={<AssistantPage />} />
                        <Route path="/profile" element={<ProfilePreferencesPage />} />
                      </Route>

                      <Route element={<AdminRoute />}>
                        <Route path="/admin" element={<AdminDashboardPage />} />
                      </Route>

                      <Route path="*" element={<Navigate to="/" replace />} />
                    </Route>
                  </Routes>
                </Suspense>
              </BrowserRouter>
            </AuthProvider>
          </ToastProvider>
        </QueryClientProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}

export default App;
