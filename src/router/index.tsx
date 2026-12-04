import { createBrowserRouter, isRouteErrorResponse, useRouteError } from 'react-router-dom';
import { RootLayout } from '@/layouts/RootLayout';
import { AppShell } from '@/layouts/AppShell';
import { DashboardPage } from '@/features/dashboard/DashboardPage';
import { ProfilePage } from '@/features/profile/ProfilePage';
import { ProfileEditPage } from '@/features/profile/ProfileEditPage';
import { ResumeListPage } from '@/features/resume/ResumeListPage';
import { ResumeNewPage } from '@/features/resume/ResumeNewPage';
import { ResumeUploadPage } from '@/features/resume/ResumeUploadPage';
import { ResumeEditorPage } from '@/features/resume/ResumeEditorPage';
import { ResumePreviewPage } from '@/features/resume/ResumePreviewPage';
import { JobListPage } from '@/features/jobs/JobListPage';
import { JobEditPage } from '@/features/jobs/JobEditPage';
import { JobImportPage } from '@/features/jobs/JobImportPage';
import { JobDetailPage } from '@/features/jobs/JobDetailPage';
import { JobClipPage } from '@/features/jobs/JobClipPage';
import { ScreeningPage } from '@/features/jobs/ScreeningPage';
import { MatchPage } from '@/features/matching/MatchPage';
import { BatchListPage } from '@/features/batch/BatchListPage';
import { BatchNewPage } from '@/features/batch/BatchNewPage';
import { BatchDetailPage } from '@/features/batch/BatchDetailPage';
import { ApplicationListPage } from '@/features/applications/ApplicationListPage';
import { ApplicationEditPage } from '@/features/applications/ApplicationEditPage';
import { ApplicationDetailPage } from '@/features/applications/ApplicationDetailPage';
import { ApplyQueuePage } from '@/features/applications/ApplyQueuePage';
import { InterviewListPage } from '@/features/interviews/InterviewListPage';
import { InterviewEditPage } from '@/features/interviews/InterviewEditPage';
import { InterviewDetailPage } from '@/features/interviews/InterviewDetailPage';
import { AnalyticsPage } from '@/features/analytics/AnalyticsPage';
import { MePage } from '@/features/settings/MePage';
import { SettingsPage } from '@/features/settings/SettingsPage';
import { DataPage } from '@/features/settings/DataPage';
import { AIPage } from '@/features/settings/AIPage';
import { ClipToolPage } from '@/features/settings/ClipToolPage';

function NotFound() {
  return (
    <div className="flex min-h-[60dvh] flex-col items-center justify-center px-6 text-center">
      <p className="text-[40px] font-semibold text-[var(--color-ink-400)]">404</p>
      <p className="mt-1 text-[15px] font-medium">页面不存在</p>
      <p className="mt-1 text-[13px] text-[var(--color-ink-500)]">链接可能已失效，或内容已被删除。</p>
      <a href="/" className="btn btn-primary btn-sm mt-4">
        回到首页
      </a>
    </div>
  );
}

function RouteError() {
  const error = useRouteError();
  const msg = isRouteErrorResponse(error)
    ? `${error.status} ${error.statusText}`
    : error instanceof Error
      ? error.message
      : '未知错误';
  return (
    <div className="flex min-h-[60dvh] flex-col items-center justify-center px-6 text-center">
      <p className="text-[15px] font-medium">页面出错了</p>
      <p className="mt-1 max-w-[320px] break-words text-[12.5px] text-[var(--color-ink-500)]">{msg}</p>
      <button type="button" className="btn btn-primary btn-sm mt-4" onClick={() => window.location.reload()}>
        重新加载
      </button>
    </div>
  );
}

const BASE = import.meta.env.BASE_URL.replace(/\/$/, '') || '/';

export const router = createBrowserRouter([
  {
    element: <RootLayout />,
    errorElement: <RouteError />,
    children: [
      // 打印预览：脱离 AppShell（无底部导航），保证 A4 版式与打印结果一致
      { path: '/resumes/:id/preview', element: <ResumePreviewPage /> },
      {
        element: <AppShell />,
        children: [
          { index: true, element: <DashboardPage /> },
          { path: 'profile', element: <ProfilePage /> },
          { path: 'profile/edit', element: <ProfileEditPage /> },
          { path: 'resumes', element: <ResumeListPage /> },
          { path: 'resumes/new', element: <ResumeNewPage /> },
          { path: 'resumes/upload', element: <ResumeUploadPage /> },
          { path: 'resumes/:id', element: <ResumeEditorPage /> },
          { path: 'jobs', element: <JobListPage /> },
          { path: 'jobs/new', element: <JobEditPage /> },
          { path: 'jobs/import', element: <JobImportPage /> },
          { path: 'clip', element: <JobClipPage /> },
          { path: 'screening', element: <ScreeningPage /> },
          { path: 'jobs/:id', element: <JobDetailPage /> },
          { path: 'jobs/:id/edit', element: <JobEditPage /> },
          { path: 'jobs/:id/match', element: <MatchPage /> },
          { path: 'batch', element: <BatchListPage /> },
          { path: 'batch/new', element: <BatchNewPage /> },
          { path: 'batch/:id', element: <BatchDetailPage /> },
          { path: 'applications', element: <ApplicationListPage /> },
          { path: 'applications/new', element: <ApplicationEditPage /> },
          { path: 'apply', element: <ApplyQueuePage /> },
          { path: 'applications/:id', element: <ApplicationDetailPage /> },
          { path: 'applications/:id/edit', element: <ApplicationEditPage /> },
          { path: 'interviews', element: <InterviewListPage /> },
          { path: 'interviews/new', element: <InterviewEditPage /> },
          { path: 'interviews/:id', element: <InterviewDetailPage /> },
          { path: 'interviews/:id/edit', element: <InterviewEditPage /> },
          { path: 'analytics', element: <AnalyticsPage /> },
          { path: 'me', element: <MePage /> },
          { path: 'me/settings', element: <SettingsPage /> },
          { path: 'me/data', element: <DataPage /> },
          { path: 'me/ai', element: <AIPage /> },
          { path: 'me/clip', element: <ClipToolPage /> },
          { path: '*', element: <NotFound /> },
        ],
      },
    ],
  },
], {
  basename: BASE,
});
