
import { Link, Navigate, Route, Routes } from 'react-router-dom';
import Navbar from './components/Navbar';
import RequireAuth from './components/RequireAuth';
import { AuthProvider } from './auth/AuthProvider';
import Hero from './components/Hero';
import Stats from './components/Stats';
import FeaturedJobs from './components/FeaturedJobs';
import Footer from './components/Footer';
import Jobs from './pages/Jobs';
import Applications from './pages/Applications';
import Login from './pages/Login';
import Register from './pages/Register';
import JobDetails from './pages/JobDetails';
import RecruiterDashboard from './pages/RecruiterDashboard';
import AdminDashboard from './pages/AdminDashboard';
import StudentDashboard from './pages/StudentDashboard';
import AdminAnalyticsDashboard from './pages/AdminAnalyticsDashboard';
import AdminApplicationDetails from './pages/AdminApplicationDetails';
import { useAuth } from './auth/useAuth';

function DashboardRedirect() {
  const { user } = useAuth();
  if (user?.role === 'STUDENT') return <Navigate to="/dashboard/student" replace />;
  if (user?.role === 'RECRUITER') return <Navigate to="/dashboard/recruiter" replace />;
  return <Navigate to="/dashboard/admin" replace />;
}

function NotFound() {
  return (
    <main className="dashboard-page">
      <div className="dashboard-content">
        <section className="dashboard-empty-state">
          <h1>Page not found</h1>
          <p>This page may have moved or is not available.</p>
          <Link className="dashboard-primary-link" to="/">Return home</Link>
        </section>
      </div>
    </main>
  );
}

function App() {
  return (
    <AuthProvider>
      <Navbar />
      <Routes>
        <Route
          path="/"
          element={
            <div>
              <Hero />
              <Stats />
              <FeaturedJobs />
              <Footer />
            </div>
          }
        />
        <Route path="/jobs" element={<Jobs />} />
        <Route path="/jobs/:id" element={<JobDetails />} />
        <Route element={<RequireAuth roles={['STUDENT', 'ADMIN']} />}>
          <Route path="/applications" element={<Applications />} />
        </Route>
        <Route element={<RequireAuth roles={['STUDENT', 'RECRUITER', 'ADMIN']} />}>
          <Route path="/dashboard" element={<DashboardRedirect />} />
        </Route>
        <Route element={<RequireAuth roles={['STUDENT']} />}>
          <Route path="/dashboard/student" element={<StudentDashboard />} />
        </Route>
        <Route element={<RequireAuth roles={['RECRUITER']} />}>
          <Route path="/dashboard/recruiter" element={<RecruiterDashboard />} />
        </Route>
        <Route element={<RequireAuth roles={['RECRUITER', 'ADMIN']} />}>
          <Route path="/dashboard/jobs" element={<RecruiterDashboard />} />
        </Route>
        <Route element={<RequireAuth roles={['ADMIN']} />}>
          <Route path="/dashboard/admin/analytics" element={<AdminAnalyticsDashboard />} />
          <Route path="/dashboard/admin/applications/:id" element={<AdminApplicationDetails />} />
          <Route path="/dashboard/admin" element={<AdminDashboard />} />
        </Route>
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </AuthProvider>
  );
}

export default App;
