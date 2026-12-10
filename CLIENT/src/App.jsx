import { Routes, Route } from 'react-router-dom';
import Header from './components/Header';
import ITMBranding from './components/ITMBranding';
import Footer from './components/Footer';
import ProtectedRoute from './components/ProtectedRoute';
import Dashboard from './pages/Dashboard';
import Login from './pages/Login';
import PlaceholderPage, { PortalsPage } from './pages/PlaceholderPage';
import { AnnouncementsPage, ActivitiesPage, AcademicsPage, ContactPage, AboutPage } from './pages/InfoPages';
import ComplaintPortal from './pages/ComplaintPortal';
import BusPortal from './pages/BusPortal';
import FeesDashboard from './pages/FeesDashboard';
import AttendancePortal from './pages/AttendancePortal';
import ClassDashboard from './pages/ClassDashboard';
import StudyDashboard from './pages/StudyDashboard';
import StudentProfile from './pages/StudentProfile';
import ResultDashboard from './pages/ResultDashboard';
import AdminPanel from './pages/AdminPanel';

// Student portals: any signed-in user can open the page, but the data routes only return the student's own records.
const S = (el) => <ProtectedRoute roles={['student']}>{el}</ProtectedRoute>;
const ANY = (el) => <ProtectedRoute>{el}</ProtectedRoute>;

export default function App() {
  return (
    <div className="app">
      <Header />
      <ITMBranding />
      <div className="app__body">
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/portals" element={<PortalsPage />} />
          <Route path="/login" element={<Login />} />
          <Route path="/academics" element={<AcademicsPage />} />
          <Route path="/announcements" element={<AnnouncementsPage />} />
          <Route path="/activities" element={<ActivitiesPage />} />
          <Route path="/contact" element={<ContactPage />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/complaints" element={S(<ComplaintPortal />)} />
          <Route path="/bus" element={S(<BusPortal />)} />
          <Route path="/fees" element={S(<FeesDashboard />)} />
          <Route path="/attendance" element={S(<AttendancePortal />)} />
          <Route path="/classes" element={ANY(<ClassDashboard />)} />
          <Route path="/study" element={ANY(<StudyDashboard />)} />
          <Route path="/profile" element={S(<StudentProfile />)} />
          <Route path="/results" element={S(<ResultDashboard />)} />
          <Route path="/admin" element={<ProtectedRoute roles={['admin', 'faculty']}><AdminPanel /></ProtectedRoute>} />
          <Route path="*" element={<PlaceholderPage title="Page not found" />} />
        </Routes>
      </div>
      <Footer />
    </div>
  );
}
