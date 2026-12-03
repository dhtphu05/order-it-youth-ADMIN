'use client';

import { useSearchParams } from 'next/navigation';
import { AdminOrders } from './admin-orders';
import { AdminProducts } from './admin-products';
import { AdminStatistics } from './admin-statistics';
import { AdminDonations } from './admin-donations';

export function AdminDashboard() {
  const tab = useSearchParams().get('tab');
  switch (tab) {
    case 'orders': return <AdminOrders />;
    case 'donations': return <AdminDonations />;
    case 'products': return <AdminProducts />;
    default: return <AdminStatistics />;
  }
}
