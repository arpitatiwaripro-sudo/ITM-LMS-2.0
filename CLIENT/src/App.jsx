import { Suspense, lazy } from 'react';
import { Routes, Route, useLocation } from 'react-router-dom';
import Header from './components/Header';
import ITMBranding from './components/ITMBranding';
import Footer from './components/Footer';
import ProtectedRoute from './components/ProtectedRoute';
import { LoadingScreen, PageLoader, ErrorBoundary } from './components/LoadingScreen';
import { useAuth } from './context/AuthContext';

// Pages load on demand, so moving between pages shows a loader only while the page is actually being fetched
const Dashboard = lazy(() => import('./pages/Dashboard'));
const HomeInfo = lazy(() => import('./pages/HomeInfo'));
const Login = lazy(() => import('./pages/Login'));
const PlaceholderPage = lazy(() => import('./pages/PlaceholderPage'));
const PortalsPage = lazy(() => import('./pages/PlaceholderPage').then((m) => ({ default: m.PortalsPage })));
const info = (name) => lazy(() => import('./pages/InfoPages').then((m) => ({ default: m[name] })));
const AnnouncementsPage = info('AnnouncementsPage'), ActivitiesPage = info('ActivitiesPage'), AcademicsPage = info('AcademicsPage'), ContactPage = info('ContactPage'), AboutPage = info('AboutPage');
const ComplaintPortal = lazy(() => import('./pages/ComplaintPortal'));
const BusPortal = lazy(() => import('./pages/BusPortal'));
const FeesDashboard = lazy(() => import('./pages/FeesDashboard'));
const AttendancePortal = lazy(() => import('./pages/AttendancePortal'));
const ClassDashboard = lazy(() => import('./pages/ClassDashboard'));
const StudyDashboard = lazy(() => import('./pages/StudyDashboard'));
const StudentProfile = lazy(() => import('./pages/StudentProfile'));
const ResultDashboard = lazy(() => import('./pages/ResultDashboard'));
const FeedbackDashboard = lazy(() => import('./pages/FeedbackDashboard'));
const QuizDashboard = lazy(() => import('./pages/QuizDashboard'));
const QuizAttempt = lazy(() => import('./pages/QuizAttempt'));
const QuizResult = lazy(() => import('./pages/QuizAttempt').then((m) => ({ default: m.QuizResult })));
const FacultyDashboard = lazy(() => import('./pages/FacultyDashboard'));
const DesignationPanel = lazy(() => import('./pages/Designationpanel'));
const AdminPanel = lazy(() => import('./pages/AdminPanel'));

// Student portals: any signed-in user can open the page, but the data routes only return the student's own records.
const S = (el) => <ProtectedRoute roles={['student']}>{el}</ProtectedRoute>;
const ANY = (el) => <ProtectedRoute roles={['student', 'faculty', 'admin']}>{el}</ProtectedRoute>;

export default function App() {
  const { ready } = useAuth();
  const loc = useLocation();

  if (!ready) return <LoadingScreen />;

  // Separate layout for Faculty Dashboard
  const isFacultyRoute = loc.pathname.startsWith('/faculty');

  return (
    <div className={`app ${isFacultyRoute ? 'app--faculty' : ''}`}>

      {/* Hide common website layout for faculty */}
      {!isFacultyRoute && <Header />}
      {!isFacultyRoute && <ITMBranding />}

      <div className="app__body">
        <ErrorBoundary resetKey={loc.pathname}>
          <Suspense fallback={<PageLoader />}>
            <Routes>
              <Route path="/" element={<HomeInfo />} />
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
              <Route path="/feedback" element={S(<FeedbackDashboard />)} />
              <Route path="/quizzes" element={S(<QuizDashboard />)} />
              <Route path="/quiz/result/:attemptId" element={S(<QuizResult />)} />
              <Route path="/quiz/:id" element={S(<QuizAttempt />)} />

              {/* Faculty Dashboard */}
              <Route
                path="/faculty"
                element={
                  <ProtectedRoute roles={['faculty']}>
                    <FacultyDashboard />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/panel"
                element={
                  <ProtectedRoute roles={['hr', 'accounts', 'bus_incharge', 'director', 'dean_academic', 'dean_admin', 'dean_iqac', 'dean_alumni', 'dean_research', 'dsw', 'proctor', 'wec', 'hod']}>
                    <DesignationPanel />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/panel/:role"
                element={
                  <ProtectedRoute roles={['hr', 'accounts', 'bus_incharge', 'director', 'dean_academic', 'dean_admin', 'dean_iqac', 'dean_alumni', 'dean_research', 'dsw', 'proctor', 'wec', 'hod']}>
                    <DesignationPanel />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/admin"
                element={
                  <ProtectedRoute roles={['admin']}>
                    <AdminPanel />
                  </ProtectedRoute>
                }
              />

              <Route path="*" element={<PlaceholderPage title="Page not found" />} />

            </Routes>
          </Suspense>
        </ErrorBoundary>
      </div>

      {/* Hide common footer on faculty dashboard */}
      {!isFacultyRoute && <Footer />}

    </div>
  );
}