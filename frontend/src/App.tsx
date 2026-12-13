import React from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { SplashScreen } from './components/SplashScreen';
import { AuthProvider } from './contexts/AuthContext';
import { FavoritesProvider } from './contexts/FavoritesContext';
import { LocaleProvider } from './contexts/LocaleContext';
import { ThemeProvider } from './contexts/ThemeContext';
import { StoreLayout } from './layouts/StoreLayout';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { AppDetailPage } from './pages/AppDetailPage';
import { ForgotPasswordPage, ResetPasswordPage, VerifyEmailPage } from './pages/AuthRecoveryPages';
import { CategoriesPage } from './pages/CategoriesPage';
import { DeveloperPortalPage } from './pages/DeveloperPortalPage';
import { FavoritesPage } from './pages/FavoritesPage';
import { HomePage } from './pages/HomePage';
import { LoginPage } from './pages/LoginPage';
import { ProfilePage } from './pages/ProfilePage';
import { RegisterPage } from './pages/RegisterPage';
import { SearchPage } from './pages/SearchPage';
import { ProtectedRoute } from './routes/ProtectedRoute';

export const App: React.FC = () => {
  return (
    <BrowserRouter>
      <ThemeProvider>
        <LocaleProvider>
          <AuthProvider>
            <FavoritesProvider>
              <SplashScreen />
              <StoreLayout>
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
              </StoreLayout>
            </FavoritesProvider>
          </AuthProvider>
        </LocaleProvider>
      </ThemeProvider>
    </BrowserRouter>
  );
};

export default App;
