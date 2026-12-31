import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { ScopeoraProvider } from './context/ScopeoraContext'
import { DashboardLayout } from './layouts/DashboardLayout'
import {
  ClarificationQuestionsPage,
  ClarificationRoadmapPage,
  CreateProjectPage,
  MismatchMapPage,
  OverviewDashboardPage,
  ProjectBriefPage,
  RequirementsAnalysisPage,
  RiskAnalysisPage,
} from './pages'

export function App() {
  return (
    <ScopeoraProvider>
      <BrowserRouter>
        <Routes>
          <Route element={<DashboardLayout />}>
            <Route path="/" element={<OverviewDashboardPage />} />
            <Route path="/projects/new" element={<CreateProjectPage />} />
            <Route path="/analysis" element={<RequirementsAnalysisPage />} />
            <Route path="/questions" element={<ClarificationQuestionsPage />} />
            <Route path="/roadmap" element={<ClarificationRoadmapPage />} />
            <Route path="/risk" element={<RiskAnalysisPage />} />
            <Route path="/mismatch" element={<MismatchMapPage />} />
            <Route path="/brief" element={<ProjectBriefPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </ScopeoraProvider>
  )
}

export default App
