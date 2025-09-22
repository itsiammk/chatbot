'use client';

import { ProtectedRoute, useAuth } from '@/lib/auth-wrapper';
import { DashboardLayout } from '@/components/dashboard/dashboard-layout';

export default function Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user } = useAuth();

  return (
    <ProtectedRoute
      fallback={
        <div className="min-h-screen gradient-bg flex items-center justify-center">
          <div className="text-center space-y-4">
            <div className="w-16 h-16 bg-primary/10 rounded-2xl flex items-center justify-center mx-auto">
              <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
            </div>
            <div className="space-y-2">
              <h3 className="text-lg font-semibold">Loading Dashboard</h3>
              <p className="text-muted-foreground">Please wait while we set up your workspace...</p>
            </div>
          </div>
        </div>
      }
    >
      <DashboardLayout user={user}>
        {children}
      </DashboardLayout>
    </ProtectedRoute>
  );
}