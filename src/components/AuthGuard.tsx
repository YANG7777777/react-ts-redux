import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useSelector } from 'react-redux';
import type { RootState } from '@/store';
import { BaseRoutes } from '@/routes/routes';

interface AuthGuardProps {
  children: ReactNode;
}

interface GuardRoute {
  path?: string;
  children?: GuardRoute[];
  meta?: Record<string, unknown>;
}

const findRouteAccess = (routes: GuardRoute[], pathname: string): number[] | undefined => {
  for (const route of routes) {
    if (route.path === pathname) {
      const roles = route.meta?.roles;
      return Array.isArray(roles) ? (roles as number[]) : undefined;
    }
    if (route.children) {
      const access = findRouteAccess(route.children, pathname);
      if (access) return access;
    }
  }
  return undefined;
};

/** PersistGate 已保证 rehydrate 完成后再渲染，无需额外延迟 */
const AuthGuard = ({ children }: AuthGuardProps) => {
  const { token, isAuthenticated, userInfo } = useSelector((state: RootState) => state.auth);
  const location = useLocation();

  if (!(token && isAuthenticated)) {
    return <Navigate to="/login" replace />;
  }

  const role = userInfo?.role as number | undefined;
  const allowedRoles = findRouteAccess(BaseRoutes as unknown as GuardRoute[], location.pathname);
  if (allowedRoles && !allowedRoles.includes(Number(role))) {
    return <Navigate to="/home" replace />;
  }

  return <>{children}</>;
};

export default AuthGuard;
