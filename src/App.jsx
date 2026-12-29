import { Route, Routes } from 'react-router-dom';
import Layout from './components/Layout.jsx';
import { GuestOnly, RequireAdmin, RequireSignedIn } from './auth/guards.jsx';
import HomePage from './pages/HomePage.jsx';
import SemesterPage from './pages/SemesterPage.jsx';
import SubjectPage from './pages/SubjectPage.jsx';
import SectionPage from './pages/SectionPage.jsx';
import ResourcePage from './pages/ResourcePage.jsx';
import SearchPage from './pages/SearchPage.jsx';
import LoginPage from './pages/LoginPage.jsx';
import RegisterPage from './pages/RegisterPage.jsx';
import RecoverPage from './pages/RecoverPage.jsx';
import ReaderPage from './pages/ReaderPage.jsx';
import BookmarksPage from './pages/BookmarksPage.jsx';
import HistoryPage from './pages/HistoryPage.jsx';
import NotificationsPage from './pages/NotificationsPage.jsx';
import LeaderboardPage from './pages/LeaderboardPage.jsx';
import SettingsPage from './pages/SettingsPage.jsx';
import AdminOverviewPage from './pages/AdminOverviewPage.jsx';
import AdminUsersPage from './pages/AdminUsersPage.jsx';
import AdminContentPage from './pages/AdminContentPage.jsx';
import AdminUploadPage from './pages/AdminUploadPage.jsx';
import AdminNotifyPage from './pages/AdminNotifyPage.jsx';
import NotFoundPage from './pages/NotFoundPage.jsx';

// The route table. Access is set by the guard elements (see src/auth/guards.jsx):
//   open            → anyone
//   GuestOnly       → signed-out users only (login, register, recover)
//   RequireSignedIn → any signed-in user
//   RequireAdmin    → admins only
// Pages never fetch data directly from the browser's fetch; they call functions in src/api.
export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<HomePage />} />
        <Route path="semesters/:semesterId" element={<SemesterPage />} />
        <Route path="subjects/:subjectId" element={<SubjectPage />} />
        <Route path="sections/:sectionId" element={<SectionPage />} />
        <Route path="resources/:id" element={<ResourcePage />} />
        <Route path="search" element={<SearchPage />} />

        <Route element={<GuestOnly />}>
          <Route path="login" element={<LoginPage />} />
          <Route path="register" element={<RegisterPage />} />
          <Route path="recover" element={<RecoverPage />} />
        </Route>

        <Route element={<RequireSignedIn />}>
          <Route path="resources/:id/read" element={<ReaderPage />} />
          <Route path="bookmarks" element={<BookmarksPage />} />
          <Route path="history" element={<HistoryPage />} />
          <Route path="notifications" element={<NotificationsPage />} />
          <Route path="leaderboard" element={<LeaderboardPage />} />
          <Route path="settings" element={<SettingsPage />} />
        </Route>

        <Route element={<RequireAdmin />}>
          <Route path="admin" element={<AdminOverviewPage />} />
          <Route path="admin/users" element={<AdminUsersPage />} />
          <Route path="admin/content" element={<AdminContentPage />} />
          <Route path="admin/upload" element={<AdminUploadPage />} />
          <Route path="admin/notifications" element={<AdminNotifyPage />} />
        </Route>

        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
