import { lazy } from 'react';
import { Navigate, createBrowserRouter } from 'react-router';
import { Layout } from '@/components/Layout';
import { RequireAuth } from '@/components/RequireAuth';
import { AuthPage } from '@/pages/AuthPage';
import { FlightDetailPage } from '@/pages/FlightDetailPage';
import { HistoryPage } from '@/pages/HistoryPage';
import { LobbyPage } from '@/pages/LobbyPage';
import { NotFoundPage } from '@/pages/NotFoundPage';
import { PlayPage } from '@/pages/PlayPage';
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
          { path: '/history', element: <HistoryPage /> },
          { path: '/history/:flightId', element: <FlightDetailPage /> },
          { path: '/map', element: <MapPreviewPage /> },
        ],
      },
      // Full screen, no header
      { path: '/play/:roomId', element: <PlayPage /> },
    ],
  },
  { path: '*', element: <NotFoundPage /> },
]);
