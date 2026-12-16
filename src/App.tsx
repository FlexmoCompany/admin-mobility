import { AppQueryProvider } from '@/app/providers/query-provider';
import { MantineProvider } from '@mantine/core';
import { DatesProvider } from '@mantine/dates';
import { Notifications } from '@mantine/notifications';
import { useEffect } from 'react';
import { RouterProvider } from 'react-router-dom';

import { appRouter } from '@/app/router/routes';
import { useAuthStore } from '@/features/auth/auth-store';
import { cssVariablesResolver, theme } from '@/theme/theme';

export function App() {
  const restoreSession = useAuthStore((state) => state.restoreSession);

  useEffect(() => {
    void restoreSession();
  }, [restoreSession]);

  return (
    <MantineProvider
      theme={theme}
      cssVariablesResolver={cssVariablesResolver}
      defaultColorScheme="light"
    >
      <DatesProvider settings={{ locale: 'fr', firstDayOfWeek: 1 }}>
        <Notifications position="top-right" />
        <AppQueryProvider>
          <RouterProvider router={appRouter} />
        </AppQueryProvider>
      </DatesProvider>
    </MantineProvider>
  );
}
