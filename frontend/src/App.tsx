import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { PageRouteSkeleton } from './components/PageRouteSkeleton';
import { SplashScreen } from './components/SplashScreen';
import { AuthProvider } from './contexts/AuthContext';
import { FavoritesProvider } from './contexts/FavoritesContext';
import { LocaleProvider } from './contexts/LocaleContext';
import { ThemeProvider } from './contexts/ThemeContext';
import { StoreLayout } from './layouts/StoreLayout';
import {
  loadAdminDashboardPage,
  loadAppDetailPage,
  loadCategoriesPage,
  loadDeveloperPortalPage,
  loadFavoritesPage,
  loadForgotPasswordPage,
  loadLoginPage,
  loadProfilePage,
  loadRegisterPage,
  loadResetPasswordPage,
  loadSearchPage,
  loadVerifyEmailPage,
} from './lib/prefetch';
import { HomePage } from './pages/HomePage';
import { ProtectedRoute } from './routes/ProtectedRoute';

const CategoriesPage = lazy(loadCategoriesPage);
const SearchPage = lazy(loadSearchPage);
const AppDetailPage = lazy(loadAppDetailPage);
const FavoritesPage = lazy(loadFavoritesPage);
const ProfilePage = lazy(loadProfilePage);
const DeveloperPortalPage = lazy(loadDeveloperPortalPage);
const AdminDashboardPage = lazy(loadAdminDashboardPage);
const LoginPage = lazy(loadLoginPage);
const RegisterPage = lazy(loadRegisterPage);
const VerifyEmailPage = lazy(loadVerifyEmailPage);
const ForgotPasswordPage = lazy(loadForgotPasswordPage);
const ResetPasswordPage = lazy(loadResetPasswordPage);

export const App: React.FC = () => {
  return (
    <BrowserRouter>
      <ThemeProvider>
        <LocaleProvider>
          <AuthProvider>
            <FavoritesProvider>
              <SplashScreen />
              <StoreLayout>
                <Suspense fallback={<PageRouteSkeleton />}>
                  <Routes>
                    <Route path="/" element={<HomePage />} />
                    <Route path="/categories" element={<CategoriesPage />} />
                    <Route path="/search" element={<SearchPage />} />
                    <Route path="/apps/:slug" element={<AppDetailPage />} />
                    <Route path="/favorites" element={<FavoritesPage />} />
                    <Route path="/profile" element={<ProfilePage />} />
                    <Route path="/developer" element={<DeveloperPortalPage />} />
                    <Route path="/developer/dashboard" element={<DeveloperPortalPage />} />
                    <Route
                      path="/admin"
                      element={
                        <ProtectedRoute requiredPermission="admin.dashboard.view">
                          <AdminDashboardPage />
                        </ProtectedRoute>
                      }
                    />
                    <Route path="/login" element={<LoginPage />} />
                    <Route path="/register" element={<RegisterPage />} />
                    <Route path="/verify-email" element={<VerifyEmailPage />} />
                    <Route path="/forgot-password" element={<ForgotPasswordPage />} />
                    <Route path="/reset-password" element={<ResetPasswordPage />} />
                    <Route path="*" element={<HomePage />} />
                  </Routes>
                </Suspense>
              </StoreLayout>
            </FavoritesProvider>
          </AuthProvider>
        </LocaleProvider>
      </ThemeProvider>
    </BrowserRouter>
  );
};

export default App;
