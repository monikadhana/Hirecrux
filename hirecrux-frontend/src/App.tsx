
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import AppLayout from "./components/AppLayout";
import ProtectedRoute from "./components/ProtectedRoute";
import LoginPage from "./pages/LoginPage";
import DashboardPage from "./pages/DashboardPage";
import RegisterPage from "./pages/RegisterPage";
import JobsPage from "./pages/JobsPage";
import ApiErrorPopup from "./components/ApiErrorPopup";
import CandidateProfilePage from "./pages/CandidateProfilePage";
import ApplicationsPage from "./pages/ApplicationsPage";
import NotificationsPage from "./pages/NotificationsPage";
import InterviewsPage from "./pages/InterviewsPage";
import InterviewDashboardPage from "./pages/InterviewDashboardPage";
import HRAssessmentsPage from "./pages/hr/HRAssessmentsPage";
import CandidateAssessmentsPage from "./pages/candidate/CandidateAssessmentsPage";
export default function App() {
  return (
      <BrowserRouter>
        <ApiErrorPopup />

        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />

          <Route element={<ProtectedRoute />}>
            <Route element={<AppLayout />}>
              <Route path="/dashboard" element={<DashboardPage />} />
              <Route path="/jobs" element={<JobsPage />} />
              <Route path="/applications" element={<ApplicationsPage />} />
              <Route path="/profile" element={<CandidateProfilePage />} />
              <Route path="/notifications" element={<NotificationsPage />} />
              <Route path="/interviews" element={<InterviewsPage />} />
              <Route path="/interview-dashboard" element={<InterviewDashboardPage />} />

              {/* HR only */}
              <Route element={<ProtectedRoute allowedRoles={["HR"]} />}>
                <Route path="/assessments" element={<HRAssessmentsPage />} />
              </Route>

              {/* Candidate only */}
              <Route element={<ProtectedRoute allowedRoles={["CANDIDATE"]} />}>
                <Route path="/my-assessments" element={<CandidateAssessmentsPage />} />
              </Route>

            </Route>
          </Route>

          <Route path="/" element={<Navigate to="/dashboard" replace />} />
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </BrowserRouter>
  );
}
