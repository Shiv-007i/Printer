import './index.css';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter, Navigate, RouterProvider } from 'react-router';
import { RequireStudent } from '@/components/require-student';
import { reloadOnce, RouteError } from '@/components/route-error';
import { HomePage } from '@/pages/home';
import { LoginPage } from '@/pages/login';
import { SignupPage } from '@/pages/signup';
import { MyPrintsPage } from '@/pages/student/my-prints';

// 'always': the site often runs on this laptop or its Wi-Fi with no internet. By default React Query
// would hold every click and refresh back while the browser says it is offline.
const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: 1, networkMode: 'always' },
    mutations: { networkMode: 'always' },
  },
});
// A built page file that no longer exists (the site was rebuilt while this tab was open).
window.addEventListener('vite:preloadError', (event) => {
  if (reloadOnce()) event.preventDefault();
});

const router = createBrowserRouter([
  {
    errorElement: <RouteError />,
    children: [
      { path: '/', element: <HomePage /> },
      { path: '/login', element: <LoginPage /> },
      { path: '/signup', element: <SignupPage /> },
      { path: '*', element: <Navigate to="/" replace /> },
      {
        element: <RequireStudent />,
        children: [
          { path: '/jobs', element: <MyPrintsPage /> },
          {
            path: '/jobs/:jobId',
            HydrateFallback: () => null,
            lazy: async () => ({ Component: (await import('@/pages/student/job')).JobPage }),
          },
          {
            path: '/checkout/:quoteId',
            HydrateFallback: () => null,
            lazy: async () => ({
              Component: (await import('@/pages/student/checkout')).CheckoutPage,
            }),
          },
          {
            path: '/new/:uploadId',
            HydrateFallback: () => null,
            // Loaded on demand: it brings pdf.js, which the other screens don't need.
            lazy: async () => ({
              Component: (await import('@/pages/student/new-print')).NewPrintPage,
            }),
          },
        ],
      },
    ],
  },
]);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  </StrictMode>,
);
