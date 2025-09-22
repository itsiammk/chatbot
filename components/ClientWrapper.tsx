'use client';

import { AuthProvider } from '@/lib/auth-wrapper';

export default function ClientWrapper({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <AuthProvider>
      {children}
    </AuthProvider>
  );
}