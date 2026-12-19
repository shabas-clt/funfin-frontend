import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { AnimatePresence } from 'framer-motion';
import ProtectedRoute from './ProtectedRoute';
import ConsoleLayout from '../layouts/ConsoleLayout';
import SignIn from '../pages/auth/SignIn';
import TwoFactorSetup from '../pages/auth/TwoFactorSetup';
import PageTransition from '../components/shared/PageTransition';
import { lazyPage } from '../lib/lazyPage';
// Not lazy: it renders outside the console layout's Suspense boundary.
import ViewAsHandoff from '../pages/auth/ViewAsHandoff';

// Pages load on demand, so the first download is only the shell and the
// page being opened.
const Dashboard = lazyPage(() => import('../pages/admin/dashboard/Dashboard'));
const Launcher = lazyPage(() => import('../pages/console/Launcher'));
const Analytics = lazyPage(() => import('../pages/admin/analytics/Analytics'));
const Explore = lazyPage(() => import('../pages/admin/growth/Explore'));
const ByModule = lazyPage(() => import('../pages/admin/management/ByModule'));
const ByRole = lazyPage(() => import('../pages/admin/management/ByRole'));
const Reviews = lazyPage(() => import('../pages/admin/management/Reviews'));
const CourseList = lazyPage(() => import('../pages/admin/courses/CourseList'));
const MarketingDashboard = lazyPage(() => import('../pages/marketing/MarketingDashboard'));
// Development only: every state of the Marketing pages on one page.
const StatesGallery = import.meta.env.DEV ? lazyPage(() => import('../pages/marketing/StatesGallery')) : null;
const CourseEditor = lazyPage(() => import('../pages/admin/courses/CourseEditor'));
const StudentManagement = lazyPage(() => import('../pages/admin/students/StudentManagement'));
const AdminManagement = lazyPage(() => import('../pages/admin/admins/AdminManagement'));
const MentorManagement = lazyPage(() => import('../pages/admin/mentors/MentorManagement'));
const FuncoinManagement = lazyPage(() => import('../pages/admin/funcoin/FuncoinManagement'));
const PaymentsManagement = lazyPage(() => import('../pages/admin/payments/PaymentsManagement'));
const ModerationQueue = lazyPage(() => import('../pages/admin/moderation/ModerationQueue'));
const CouponManagement = lazyPage(() => import('../pages/admin/coupons/CouponManagement'));
const CourseProgress = lazyPage(() => import('../pages/admin/courses/CourseProgress'));
const Certificates = lazyPage(() => import('../pages/admin/certificates/Certificates'));
const GamificationManagement = lazyPage(() => import('../pages/admin/gamification/GamificationManagement'));
const NotificationBroadcast = lazyPage(() => import('../pages/admin/notifications/NotificationBroadcast'));
const LiveChart = lazyPage(() => import('../pages/admin/live-chart/LiveChart'));
const LiveEngineDashboard = lazyPage(() => import('../pages/admin/live-engine/Dashboard'));
const TokenManagement = lazyPage(() => import('../pages/admin/live-engine/TokenManagement'));
const StaffAccess = lazyPage(() => import('../pages/admin/staff-access/StaffAccess'));
const CourseTesters = lazyPage(() => import('../pages/admin/course-testers/CourseTesters'));
const BlogList = lazyPage(() => import('../pages/admin/blog/BlogList'));
const BlogEditor = lazyPage(() => import('../pages/admin/blog/BlogEditor'));


// New admin panel features
const MemesList = lazyPage(() => import('../pages/admin/memes/MemesList'));
const PostingCategories = lazyPage(() => import('../pages/admin/memes/PostingCategories'));
const ContentCategories = lazyPage(() => import('../pages/admin/memes/ContentCategories'));
const ReferralConfig = lazyPage(() => import('../pages/admin/referrals/ReferralConfig'));
const ReferralAnalytics = lazyPage(() => import('../pages/admin/referrals/ReferralAnalytics'));
const ReferralRecords = lazyPage(() => import('../pages/admin/referrals/ReferralRecords'));
const ReferralPayouts = lazyPage(() => import('../pages/admin/referrals/ReferralPayouts'));
const LeaderboardsPreview = lazyPage(() => import('../pages/admin/leaderboards/LeaderboardsPreview'));

// Simulation Trading
const StockCharts = lazyPage(() => import('../pages/admin/simulation/StockCharts'));
const SimulationTrades = lazyPage(() => import('../pages/admin/simulation/SimulationTrades'));
const SimulationStats = lazyPage(() => import('../pages/admin/simulation/SimulationStats'));

const AppRoutes = () => {
  const location = useLocation();

  return (
    <AnimatePresence mode="wait">
      <Routes location={location}>
        {/* Public auth routes */}
        <Route path="/auth/login" element={<SignIn />} />
        <Route path="/auth/2fa-setup" element={<TwoFactorSetup />} />
        <Route path="/view-as" element={<ViewAsHandoff />} />

        {/* Admin routes */}
        <Route element={<ProtectedRoute allowedRoles={['admin', 'superadmin']} />}>
          <Route path="/admin" element={<ConsoleLayout />}>
            {/* Home screen of department tiles (constants/departments.js). */}
            <Route index element={<Navigate to="/admin/home" replace />} />
            <Route path="home" element={<PageTransition><Launcher /></PageTransition>} />
            <Route path="analytics" element={<PageTransition><Analytics /></PageTransition>} />
            <Route path="management/modules" element={<PageTransition><ByModule /></PageTransition>} />
            <Route path="management/roles" element={<PageTransition><ByRole /></PageTransition>} />
            <Route path="management/reviews" element={<PageTransition><Reviews /></PageTransition>} />
            <Route path="dashboard" element={<PageTransition><Dashboard /></PageTransition>} />
            <Route path="dashboard/explore/:metric" element={<PageTransition><Explore /></PageTransition>} />
            <Route path="course-insights" element={<PageTransition><MarketingDashboard /></PageTransition>} />
            <Route path="courses" element={<PageTransition><CourseList /></PageTransition>} />
            <Route path="courses/new" element={<PageTransition><CourseEditor /></PageTransition>} />
            <Route path="courses/:id/edit" element={<PageTransition><CourseEditor /></PageTransition>} />
            <Route path="courses/:id/progress" element={<PageTransition><CourseProgress /></PageTransition>} />
            <Route path="certificates" element={<PageTransition><Certificates /></PageTransition>} />
            <Route path="students" element={<PageTransition><StudentManagement /></PageTransition>} />
            <Route path="admins" element={<PageTransition><AdminManagement /></PageTransition>} />
            <Route path="mentors" element={<PageTransition><MentorManagement /></PageTransition>} />
            <Route path="funcoin" element={<PageTransition><FuncoinManagement /></PageTransition>} />
            <Route path="payments" element={<PageTransition><PaymentsManagement /></PageTransition>} />
            <Route path="coupons" element={<PageTransition><CouponManagement /></PageTransition>} />
            <Route path="gamification" element={<PageTransition><GamificationManagement /></PageTransition>} />
            <Route path="notifications" element={<PageTransition><NotificationBroadcast /></PageTransition>} />
            <Route path="live-chart" element={<PageTransition><LiveChart /></PageTransition>} />
            <Route path="live-engine/dashboard" element={<PageTransition><LiveEngineDashboard /></PageTransition>} />
            <Route path="live-engine/tokens" element={<PageTransition><TokenManagement /></PageTransition>} />
            <Route path="course-testers" element={<PageTransition><CourseTesters /></PageTransition>} />
            <Route element={<ProtectedRoute allowedRoles={['superadmin']} />}>
              <Route path="staff-access" element={<PageTransition><StaffAccess /></PageTransition>} />
              {/* Website blog: super admins here, the marketing role in /marketing. */}
              <Route path="blog" element={<PageTransition><BlogList /></PageTransition>} />
              <Route path="blog/new" element={<PageTransition><BlogEditor /></PageTransition>} />
              <Route path="blog/:id/edit" element={<PageTransition><BlogEditor /></PageTransition>} />
            </Route>
            
            {/* New admin panel features */}
            <Route path="moderation" element={<PageTransition><ModerationQueue /></PageTransition>} />
            <Route path="memes" element={<PageTransition><MemesList /></PageTransition>} />
            <Route path="memes/posting-categories" element={<PageTransition><PostingCategories /></PageTransition>} />
            <Route path="memes/content-categories" element={<PageTransition><ContentCategories /></PageTransition>} />
            <Route path="referrals/config" element={<PageTransition><ReferralConfig /></PageTransition>} />
            <Route path="referrals/analytics" element={<PageTransition><ReferralAnalytics /></PageTransition>} />
            <Route path="referrals/records" element={<PageTransition><ReferralRecords /></PageTransition>} />
            <Route path="referrals/payouts" element={<PageTransition><ReferralPayouts /></PageTransition>} />
            <Route path="leaderboards" element={<PageTransition><LeaderboardsPreview /></PageTransition>} />
            
            {/* Simulation Trading */}
            <Route path="simulation/stocks" element={<PageTransition><StockCharts /></PageTransition>} />
            <Route path="simulation/trades" element={<PageTransition><SimulationTrades /></PageTransition>} />
            <Route path="simulation/stats" element={<PageTransition><SimulationStats /></PageTransition>} />
          </Route>
        </Route>

        {/* Mentor routes */}
        <Route element={<ProtectedRoute allowedRoles={['mentor']} />}>
          <Route path="/mentor" element={<ConsoleLayout />}>
            {/* The mentor dashboard and Signals were built on paid trade
                signals, which v1 does not offer (compliance report A2/U2/U3).
                Old links land on Courses. */}
            <Route path="dashboard" element={<Navigate to="/mentor/courses" replace />} />
            <Route path="signals" element={<Navigate to="/mentor/courses" replace />} />
            <Route path="courses" element={<PageTransition><CourseList /></PageTransition>} />
            <Route path="courses/new" element={<PageTransition><CourseEditor /></PageTransition>} />
            <Route path="courses/:id/edit" element={<PageTransition><CourseEditor /></PageTransition>} />
            <Route path="courses/:id/progress" element={<PageTransition><CourseProgress /></PageTransition>} />
          </Route>
        </Route>

        {/* Marketing routes: upload, edit and publish courses, and write the
            website blog. No learner progress and no course deletion. */}
        <Route element={<ProtectedRoute allowedRoles={['marketing']} />}>
          <Route path="/marketing" element={<ConsoleLayout />}>
            <Route index element={<Navigate to="/marketing/dashboard" replace />} />
            <Route path="dashboard" element={<PageTransition><MarketingDashboard /></PageTransition>} />
            <Route path="courses" element={<PageTransition><CourseList /></PageTransition>} />
            <Route path="courses/new" element={<PageTransition><CourseEditor /></PageTransition>} />
            <Route path="courses/:id/edit" element={<PageTransition><CourseEditor /></PageTransition>} />
            <Route path="blog" element={<PageTransition><BlogList /></PageTransition>} />
            <Route path="blog/new" element={<PageTransition><BlogEditor /></PageTransition>} />
            <Route path="blog/:id/edit" element={<PageTransition><BlogEditor /></PageTransition>} />
          </Route>
          {StatesGallery && <Route path="/marketing-states" element={<StatesGallery />} />}
        </Route>

        {/* Default redirect */}
        <Route path="/" element={<Navigate to="/admin/home" replace />} />
        {/* Catch-all: ProtectedRoute sends each role on to its own home. */}
        <Route path="*" element={<Navigate to="/admin/home" replace />} />
      </Routes>
    </AnimatePresence>
  );
};

export default AppRoutes;
