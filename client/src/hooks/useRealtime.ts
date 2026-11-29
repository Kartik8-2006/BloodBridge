import { useAuth } from '@clerk/clerk-react';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { connectSocket } from '../lib/socket';

const KEYS = ['me', 'notifications', 'dashboard', 'inbox', 'requests', 'request', 'donations', 'inventory', 'camps', 'my-camps', 'billing', 'fraud', 'admin-overview'];

export interface RealtimeNotice { title: string; body: string }

const TOAST: Record<string, RealtimeNotice> = {
  REQUEST_MATCH: { title: 'New blood request', body: 'A compatible request near you needs attention.' },
  REQUEST_ACCEPTED: { title: 'Donor accepted', body: 'A donor has responded to your blood request.' },
  REQUEST_UPDATE: { title: 'Request update', body: 'Your blood request has a new update.' },
  REQUEST_CANCELLED: { title: 'Request closed', body: 'A blood request was closed or cancelled.' },
  DONATION_COMPLETE: { title: 'Donation confirmed', body: 'Thank you for helping save a life.' },
  CAMP_NEW: { title: 'New donation camp', body: 'A donation camp is available near you.' },
  CAMP_UPDATE: { title: 'Camp update', body: 'A camp you joined has changed.' },
  LOW_STOCK: { title: 'Low blood stock', body: 'Your hospital inventory needs attention.' },
  REMINDER: { title: 'BloodBridge reminder', body: 'You have a new reminder to review.' },
  PAYMENT_SUCCESS: { title: 'Payment received', body: 'Your BloodBridge Pro plan is active.' },
  FRAUD_ALERT: { title: 'Review needed', body: 'Suspicious activity needs administrator review.' },
  HOSPITAL_APPROVED: { title: 'Hospital approved', body: 'Your hospital is now verified on BloodBridge.' },
  HOSPITAL_REJECTED: { title: 'Hospital update', body: 'Your hospital verification needs changes.' },
};

/** Keeps every open screen fresh the moment something relevant happens. */
export function useRealtime(enabled: boolean, onToast: (notice: RealtimeNotice) => void) {
  const { getToken } = useAuth();
  const qc = useQueryClient();

  useEffect(() => {
    if (!enabled) return;
    const socket = connectSocket(() => getToken());
    socket.on('notification', (p: { type?: string }) => {
      for (const k of KEYS) void qc.invalidateQueries({ queryKey: [k] });
      onToast(TOAST[p.type ?? ''] ?? { title: 'New notification', body: 'You have a new update on BloodBridge.' });
    });
    return () => {
      socket.disconnect();
    };
    // getToken and onToast are stable enough for the lifetime of the session.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled]);
}
