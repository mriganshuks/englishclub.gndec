import { lazy, Suspense, ComponentType } from "react";
import { createBrowserRouter } from "react-router";
import { Layout } from "./components/Layout";
import { ErrorPage } from "./pages/ErrorPage";
import { ProtectedRoute } from "./components/ProtectedRoute";

const Home = lazy(() => import("./pages/Home").then((m) => ({ default: m.Home })));
const Events = lazy(() => import("./pages/Events").then((m) => ({ default: m.Events })));
const EventDetail = lazy(() =>
  import("./pages/EventDetail").then((m) => ({ default: m.EventDetail }))
);
const EventRegistration = lazy(() =>
  import("./pages/EventRegistration").then((m) => ({ default: m.EventRegistration }))
);
const JoinUs = lazy(() => import("./pages/JoinUs").then((m) => ({ default: m.JoinUs })));
const Gallery = lazy(() => import("./pages/Gallery").then((m) => ({ default: m.Gallery })));
const GalleryEventDetail = lazy(() =>
  import("./pages/GalleryEventDetail").then((m) => ({ default: m.GalleryEventDetail }))
);
const Team = lazy(() => import("./pages/Team").then((m) => ({ default: m.Team })));
const Developers = lazy(() =>
  import("./pages/Developers").then((m) => ({ default: m.Developers }))
);
const Articles = lazy(() => import("./pages/Articles").then((m) => ({ default: m.Articles })));
const ArticleDetail = lazy(() =>
  import("./pages/ArticleDetail").then((m) => ({ default: m.ArticleDetail }))
);
const SubmitArticle = lazy(() =>
  import("./pages/SubmitArticle").then((m) => ({ default: m.SubmitArticle }))
);
const VotingPage = lazy(() =>
  import("./pages/VotingPage").then((m) => ({ default: m.VotingPage }))
);
const RecruitmentResults = lazy(() =>
  import("./pages/RecruitmentResults").then((m) => ({ default: m.RecruitmentResults }))
);
const InterviewFeedbackPage = lazy(() =>
  import("./pages/InterviewFeedback").then((m) => ({ default: m.InterviewFeedbackPage }))
);

const LoginPage = lazy(() =>
  import("./pages/admin/LoginPage").then((m) => ({ default: m.LoginPage }))
);
const AdminLayout = lazy(() =>
  import("./components/admin/AdminLayout").then((m) => ({ default: m.AdminLayout }))
);
const AdminDashboard = lazy(() =>
  import("./pages/admin/AdminDashboard").then((m) => ({ default: m.AdminDashboard }))
);
const AdminUsers = lazy(() =>
  import("./pages/admin/AdminUsers").then((m) => ({ default: m.AdminUsers }))
);
const AdminMembers = lazy(() =>
  import("./pages/admin/AdminMembers").then((m) => ({ default: m.AdminMembers }))
);
const AdminEvents = lazy(() =>
  import("./pages/admin/AdminEvents").then((m) => ({ default: m.AdminEvents }))
);
const AdminGallery = lazy(() =>
  import("./pages/admin/AdminGallery").then((m) => ({ default: m.AdminGallery }))
);
const AdminRegistrations = lazy(() =>
  import("./pages/admin/AdminRegistrations").then((m) => ({ default: m.AdminRegistrations }))
);
const AdminSubmissions = lazy(() =>
  import("./pages/admin/AdminSubmissions").then((m) => ({ default: m.AdminSubmissions }))
);
const AdminPeoplesChoice = lazy(() =>
  import("./pages/admin/AdminPeoplesChoice").then((m) => ({ default: m.AdminPeoplesChoice }))
);
const AdminRecruitments = lazy(() =>
  import("./pages/admin/AdminRecruitments").then((m) => ({ default: m.AdminRecruitments }))
);
const AdminSettings = lazy(() =>
  import("./pages/admin/AdminSettings").then((m) => ({ default: m.AdminSettings }))
);

function RouteSkeleton() {
  return (
    <div className="min-h-[60vh] max-w-7xl mx-auto px-4 sm:px-6 py-16 space-y-6">
      <div className="h-9 w-64 rounded-lg bg-slate-200 dark:bg-white/10 animate-pulse" />
      <div className="h-5 w-96 max-w-full rounded-md bg-slate-100 dark:bg-white/5 animate-pulse" />
      <div className="grid md:grid-cols-3 gap-6 pt-4">
        {[0, 1, 2].map((idx) => (
          <div
            key={idx}
            className="h-64 rounded-2xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#0f1523] animate-pulse"
          />
        ))}
      </div>
    </div>
  );
}

function withSuspense(Component: ComponentType) {
  return (
    <Suspense fallback={<RouteSkeleton />}>
      <Component />
    </Suspense>
  );
}

export const router = createBrowserRouter([
  {
    path: "/",
    Component: Layout,
    errorElement: <ErrorPage />,
    children: [
      { index: true, element: withSuspense(Home) },
      { path: "events", element: withSuspense(Events) },
      { path: "events/:eventId", element: withSuspense(EventDetail) },
      { path: "register", element: withSuspense(EventRegistration) },
      { path: "join", element: withSuspense(JoinUs) },
      { path: "gallery", element: withSuspense(Gallery) },
      { path: "gallery/:slug", element: withSuspense(GalleryEventDetail) },
      { path: "team", element: withSuspense(Team) },
      { path: "developers", element: withSuspense(Developers) },
      { path: "articles", element: withSuspense(Articles) },
      { path: "articles/:submissionId", element: withSuspense(ArticleDetail) },
      { path: "submit", element: withSuspense(Articles) },
      { path: "submit-article", element: withSuspense(SubmitArticle) },
      { path: "edit-submission/:submissionId/:editToken", element: withSuspense(SubmitArticle) },
      { path: "vote", element: withSuspense(VotingPage) },
      { path: "recruitment-results", element: withSuspense(RecruitmentResults) },
      { path: "results", element: withSuspense(RecruitmentResults) },
      { path: "interview-feedback", element: withSuspense(InterviewFeedbackPage) },
      { path: "feedback", element: withSuspense(InterviewFeedbackPage) },
    ],
  },
  {
    path: "/admin/login",
    element: withSuspense(LoginPage),
  },
  {
    path: "/admin",
    element: (
      <ProtectedRoute>
        <Suspense fallback={<RouteSkeleton />}>
          <AdminLayout />
        </Suspense>
      </ProtectedRoute>
    ),
    errorElement: <ErrorPage />,
    children: [
      { index: true, element: withSuspense(AdminDashboard) },
      { path: "users", element: withSuspense(AdminUsers) },
      { path: "members", element: withSuspense(AdminMembers) },
      { path: "events", element: withSuspense(AdminEvents) },
      { path: "gallery", element: withSuspense(AdminGallery) },
      { path: "registrations", element: withSuspense(AdminRegistrations) },
      { path: "submissions", element: withSuspense(AdminSubmissions) },
      { path: "vote", element: withSuspense(AdminPeoplesChoice) },
      { path: "recruitments", element: withSuspense(AdminRecruitments) },
      { path: "settings", element: withSuspense(AdminSettings) },
    ],
  },
]);
