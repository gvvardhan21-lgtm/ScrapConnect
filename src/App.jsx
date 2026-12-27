import { Route, Routes } from 'react-router-dom'
import SiteLayout from './components/layout/SiteLayout.jsx'
import LandingPage from './pages/LandingPage.jsx'
import CustomerOverview from './pages/customer/CustomerOverview.jsx'
import DashboardLayout from './components/layout/DashboardLayout.jsx'
import CreateListingPage from './pages/customer/CreateListingPage.jsx'
import CustomerListingsPage from './pages/customer/CustomerListingsPage.jsx'
import MyComplaintsPage from './pages/shared/MyComplaintsPage.jsx'
import DealerQuotationsPage from './pages/customer/DealerQuotationsPage.jsx'
import { ProtectedRoute, PublicRoute, RoleBasedRoute } from './auth/RouteGuards.jsx'
import LoginPage from './pages/auth/LoginPage.jsx'
import RegisterPage from './pages/auth/RegisterPage.jsx'
import RoleDashboardPage from './pages/RoleDashboardPage.jsx'
import AccountProfilePage from './pages/shared/AccountProfilePage.jsx'
import PickupWorkspacePage from './pages/shared/PickupWorkspacePage.jsx'
import AvailableListingsPage from './pages/dealer/AvailableListingsPage.jsx'
import RewardsPage from './pages/customer/RewardsPage.jsx'
import RewardRulesPage from './pages/admin/RewardRulesPage.jsx'
import ScrapPriceManagementPage from './pages/admin/ScrapPriceManagementPage.jsx'
import DealerProfileSettings from './pages/shared/DealerProfileSettings.jsx'
import AdminAccountsPage from './pages/admin/AdminAccountsPage.jsx'
import DealerVerificationPage from './pages/admin/DealerVerificationPage.jsx'
import AdminListingsPage from './pages/admin/AdminListingsPage.jsx'
import AdminPickupsPage from './pages/admin/AdminPickupsPage.jsx'
import AdminTransactionsPage from './pages/admin/AdminTransactionsPage.jsx'
import AdminComplaintsPage from './pages/admin/AdminComplaintsPage.jsx'
import AdminCategoriesPage from './pages/admin/AdminCategoriesPage.jsx'
import AdminOverviewPage from './pages/admin/AdminOverviewPage.jsx'
import EnvironmentalAnalyticsPage from './pages/admin/EnvironmentalAnalyticsPage.jsx'
import DealerSubmittedQuotationsPage from './pages/dealer/DealerQuotationsPage.jsx'
import DealerEarningsPage from './pages/dealer/DealerEarningsPage.jsx'

function NotFoundPage() {
  return (
    <main className="mx-auto max-w-7xl px-5 py-24 text-center sm:px-8">
      <p className="eyebrow">ScrapConnect</p>
      <h1 className="mt-4 text-4xl font-semibold text-ink">Page not found.</h1>
      <p className="mt-3 text-muted">This address is not part of your ScrapConnect workspace.</p>
      <a className="button-primary mt-8" href="/">Back to home</a>
    </main>
  )
}

export default function App() {
  return (
    <Routes>
      <Route element={<SiteLayout />}>
        <Route index element={<LandingPage />} />
        <Route element={<PublicRoute />}>
          <Route path="login" element={<LoginPage />} />
          <Route path="register/customer" element={<RegisterPage role="customer" />} />
          <Route path="register/dealer" element={<RegisterPage role="dealer" />} />
        </Route>
      </Route>
      <Route element={<ProtectedRoute />}>
        <Route element={<RoleBasedRoute allowedRoles={['customer']} />}>
          <Route path="/customer" element={<DashboardLayout role="customer" />}>
            <Route index element={<CustomerOverview />} />
            <Route path="new-listing" element={<CreateListingPage />} />
            <Route path="listings" element={<CustomerListingsPage />} />
            <Route path="listings/:listingId/edit" element={<CreateListingPage editMode />} />
            <Route path="quotations" element={<DealerQuotationsPage />} />
            <Route path="rewards" element={<RewardsPage />} />
            <Route path="pickups" element={<PickupWorkspacePage role="customer" />} />
            <Route path="complaints" element={<MyComplaintsPage role="customer" />} />
            <Route path="profile" element={<AccountProfilePage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Route>
        <Route element={<RoleBasedRoute allowedRoles={['dealer']} />}>
          <Route path="/dealer" element={<DashboardLayout role="dealer" />}>
            <Route index element={<RoleDashboardPage role="dealer" />} />
            <Route path="listings" element={<AvailableListingsPage />} />
            <Route path="quotations" element={<DealerSubmittedQuotationsPage />} />
            <Route path="earnings" element={<DealerEarningsPage />} />
            <Route path="pickups" element={<PickupWorkspacePage role="dealer" />} />
            <Route path="complaints" element={<MyComplaintsPage role="dealer" />} />
            <Route path="profile" element={<DealerProfileSettings />} />
            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Route>
        <Route element={<RoleBasedRoute allowedRoles={['admin']} />}>
          <Route path="/admin" element={<DashboardLayout role="admin" />}>
            <Route index element={<AdminOverviewPage />} />
            <Route path="analytics" element={<EnvironmentalAnalyticsPage />} />
            <Route path="customers" element={<AdminAccountsPage role="customer" />} />
            <Route path="dealers" element={<AdminAccountsPage role="dealer" />} />
            <Route path="dealer-verification" element={<DealerVerificationPage />} />
            <Route path="listings" element={<AdminListingsPage />} />
            <Route path="pickups" element={<AdminPickupsPage />} />
            <Route path="transactions" element={<AdminTransactionsPage />} />
            <Route path="complaints" element={<AdminComplaintsPage />} />
            <Route path="categories" element={<AdminCategoriesPage />} />
            <Route path="reward-rules" element={<RewardRulesPage />} />
            <Route path="scrap-prices" element={<ScrapPriceManagementPage />} />
            <Route path="profile" element={<AccountProfilePage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Route>
      </Route>
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  )
}
