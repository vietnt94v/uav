import { lazy } from 'react';
import { Navigate, createBrowserRouter } from 'react-router';
import { Layout } from '@/components/Layout';
import { RequireAuth } from '@/components/RequireAuth';
import { AuthPage } from '@/pages/AuthPage';
import { LobbyPage } from '@/pages/LobbyPage';
import { NotFoundPage } from '@/pages/NotFoundPage';
import { RoomPage } from '@/pages/RoomPage';

// Three.js is large, load the 3D map only when the page is opened
const MapPreviewPage = lazy(() => import('@/pages/MapPreviewPage').then((m) => ({ default: m.MapPreviewPage })));

export const router = createBrowserRouter([
  { path: '/login', element: <AuthPage key="login" mode="login" /> },
  { path: '/register', element: <AuthPage key="register" mode="register" /> },
  {
    element: <RequireAuth />,
    children: [
      {
        element: <Layout />,
        children: [
          { path: '/', element: <Navigate to="/lobby" replace /> },
          { path: '/lobby', element: <LobbyPage /> },
          { path: '/rooms/:code', element: <RoomPage /> },
          { path: '/map', element: <MapPreviewPage /> },
        ],
      },
    ],
  },
  { path: '*', element: <NotFoundPage /> },
]);
