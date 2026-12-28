import { Navigate, createBrowserRouter } from 'react-router-dom';

import { AppShellLayout } from '@/app/layouts/app-shell-layout';
import { AdminsPage } from '@/features/admins/components/admins-page';
import { AnnouncementsPage } from '@/features/announcements/components/announcements-page';
import { AppVersionsPage } from '@/features/app-versions/components/app-versions-page';
import { CampaignDetailPage } from '@/features/campaigns/components/campaign-detail-page';
import { CampaignsPage } from '@/features/campaigns/components/campaigns-page';
import { DrawsPage } from '@/features/campaigns/components/draws-page';
import { FulfillmentPage } from '@/features/campaigns/components/fulfillment-page';
import { WelcomeBonusExperimentPage } from '@/features/experiments/components/welcome-bonus-page';
import { MobilityConfigPage } from '@/features/mobility-config/components/mobility-config-page';
import { PenaltiesPage } from '@/features/penalties/components/penalties-page';
import { MyAccountPage } from '@/features/admins/components/my-account-page';
import { AuthPage } from '@/features/auth/auth-page';
import { RequireAuth } from '@/features/auth/require-auth';
import { RequireSuperadmin } from '@/features/auth/require-superadmin';
import { DriverDetailPage } from '@/features/drivers/components/driver-detail-page';
import { DriversPage } from '@/features/drivers/components/drivers-page';
import { FuelCardDetailPage } from '@/features/cards-balances/components/fuel-card-detail-page';
import { FuelCardsPage } from '@/features/cards-balances/components/fuel-cards-page';
import { FuelPurchaseDetailPage } from '@/features/fuel/components/fuel-purchase-detail-page';
import { FuelPurchasesPage } from '@/features/fuel/components/fuel-purchases-page';
import { CockpitPage } from '@/features/cockpit/components/cockpit-page';
import { FuelFinancePage } from '@/features/fuel-finance/components/fuel-finance-page';
import { RechargesAllocationsPage } from '@/features/recharges-allocations/components/recharges-allocations-page';
import { AgentDetailPage } from '@/features/collectors/components/agent-detail-page';
import { CollectorsPage } from '@/features/collectors/components/collectors-page';
import { AttendancePage } from '@/features/stations/components/attendance-page';
import { StationsPage } from '@/features/stations/components/stations-page';
import { RemindersPage } from '@/features/reminders/components/reminders-page';
import { SettingsHubPage } from '@/features/settings/components/settings-hub-page';
import { TerritoryHubPage } from '@/features/territory/components/territory-hub-page';
import { VillesPage } from '@/features/territory/components/villes-page';
import { CommunesPage } from '@/features/territory/components/communes-page';
import { ZonesPage } from '@/features/territory/components/zones-page';
import { StandsPage } from '@/features/territory/components/stands-page';
import { TreasuryPage } from '@/features/treasury/components/treasury-page';
import { IncidentsPage } from '@/features/incidents/components/incidents-page';
import { PartnerDetailPage } from '@/features/partners/components/partner-detail-page';
import { PartnersPage } from '@/features/partners/components/partners-page';
import { VehicleDetailPage } from '@/features/vehicles/components/vehicle-detail-page';
import { VehiclesPage } from '@/features/vehicles/components/vehicles-page';
import { ResetPasswordPage } from '@/features/auth/reset-password-page';

export const appRouter = createBrowserRouter([
  {
    path: '/auth/login',
    element: <AuthPage />,
  },
  {
    path: '/verification/:token/forget-password',
    element: <ResetPasswordPage />,
  },
  {
    path: '/',
    element: (
      <RequireAuth>
        <AppShellLayout />
      </RequireAuth>
    ),
    children: [
      {
        index: true,
        element: <Navigate to="/cockpit" replace />,
      },
      {
        path: '/cockpit',
        element: <CockpitPage />,
      },
      {
        path: '/partners',
        element: <PartnersPage />,
      },
      {
        path: '/partners/:partnerId',
        element: <PartnerDetailPage />,
      },
      {
        path: '/drivers',
        element: <DriversPage />,
      },
      {
        path: '/drivers/:driverId',
        element: <DriverDetailPage />,
      },
      {
        path: '/vehicles',
        element: <VehiclesPage />,
      },
      {
        path: '/vehicles/:vehicleId',
        element: <VehicleDetailPage />,
      },
      {
        path: '/fuel',
        element: <FuelPurchasesPage />,
      },
      {
        path: '/fuel/:purchaseId',
        element: <FuelPurchaseDetailPage />,
      },
      {
        path: '/cards-balances',
        element: <FuelCardsPage />,
      },
      {
        path: '/cards-balances/:accountId',
        element: <FuelCardDetailPage />,
      },
      {
        path: '/fuel-finance',
        element: <FuelFinancePage />,
      },
      {
        path: '/recharges-allocations',
        element: <RechargesAllocationsPage />,
      },
      {
        path: '/collectors',
        element: <CollectorsPage />,
      },
      {
        path: '/collectors/:agentId',
        element: <AgentDetailPage />,
      },
      {
        path: '/stations',
        element: <StationsPage />,
      },
      {
        path: '/attendance',
        element: <AttendancePage />,
      },
      {
        path: '/settings',
        element: <SettingsHubPage />,
      },
      {
        path: '/settings/territory',
        element: <TerritoryHubPage />,
      },
      {
        path: '/settings/territory/villes',
        element: <VillesPage />,
      },
      {
        path: '/settings/territory/communes',
        element: <CommunesPage />,
      },
      {
        path: '/settings/territory/zones',
        element: <ZonesPage />,
      },
      {
        path: '/settings/territory/stands',
        element: <StandsPage />,
      },
      {
        path: '/settings/mobility',
        element: (
          <RequireSuperadmin>
            <MobilityConfigPage />
          </RequireSuperadmin>
        ),
      },
      {
        path: '/settings/reminders',
        element: (
          <RequireSuperadmin>
            <RemindersPage />
          </RequireSuperadmin>
        ),
      },
      {
        path: '/territory',
        element: <Navigate to="/settings/territory" replace />,
      },
      {
        path: '/treasury',
        element: (
          <RequireSuperadmin>
            <TreasuryPage />
          </RequireSuperadmin>
        ),
      },
      {
        path: '/incidents',
        element: <IncidentsPage />,
      },
      {
        path: '/announcements',
        element: <AnnouncementsPage />,
      },
      {
        path: '/campaigns',
        element: (
          <RequireSuperadmin>
            <CampaignsPage />
          </RequireSuperadmin>
        ),
      },
      {
        path: '/campaigns/draws',
        element: (
          <RequireSuperadmin>
            <DrawsPage />
          </RequireSuperadmin>
        ),
      },
      {
        path: '/campaigns/fulfillment',
        element: (
          <RequireSuperadmin>
            <FulfillmentPage />
          </RequireSuperadmin>
        ),
      },
      {
        path: '/campaigns/:campaignId',
        element: (
          <RequireSuperadmin>
            <CampaignDetailPage />
          </RequireSuperadmin>
        ),
      },
      {
        path: '/admins',
        element: (
          <RequireSuperadmin>
            <AdminsPage />
          </RequireSuperadmin>
        ),
      },
      {
        path: '/agents/settings',
        element: <Navigate to="/settings/mobility" replace />,
      },
      {
        path: '/mobility-config',
        element: <Navigate to="/settings/mobility" replace />,
      },
      {
        path: '/penalties',
        element: (
          <RequireSuperadmin>
            <PenaltiesPage />
          </RequireSuperadmin>
        ),
      },
      {
        path: '/ab-test',
        element: (
          <RequireSuperadmin>
            <WelcomeBonusExperimentPage />
          </RequireSuperadmin>
        ),
      },
      {
        path: '/app-versions',
        element: (
          <RequireSuperadmin>
            <AppVersionsPage />
          </RequireSuperadmin>
        ),
      },
      {
        path: '/my-account',
        element: <MyAccountPage />,
      },
    ],
  },
]);
