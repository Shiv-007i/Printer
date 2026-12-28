import '../index.css';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter, Navigate, Outlet, RouterProvider } from 'react-router';
import { reloadOnce, RouteError } from '@/components/route-error';
import { useOperator } from './api';
import { BoardPage } from './board';
import { OperatorLoginPage } from './login';

/** The shop operator site: a separate app with its own link and its own sign-in. */

function RequireOperator() {
  const { user, isPending } = useOperator();
  if (isPending) return null;
  return user ? <Outlet /> : <Navigate to="/login" replace />;
}

// 'always': the site often runs on this laptop or its Wi-Fi with no internet. By default React Query
// would hold every click and refresh back while the browser says it is offline.
const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: 1, networkMode: 'always' },
    mutations: { networkMode: 'always' },
  },
});
window.addEventListener('vite:preloadError', (event) => {
  if (reloadOnce()) event.preventDefault();
});

const router = createBrowserRouter([
  {
    errorElement: <RouteError />,
    children: [
      { path: '/login', element: <OperatorLoginPage /> },
      { element: <RequireOperator />, children: [{ path: '/', element: <BoardPage /> }] },
      { path: '*', element: <Navigate to="/" replace /> },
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
