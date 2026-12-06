'use client';

import { useQuery } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { warehouseRequest } from '@/src/lib/hooks/useWarehouseTeamFlow';
import { formatDateTime } from '@/src/lib/utils/team-operations';

type DeliveryEvent = {
    id: string;
    kind: 'FAILED' | 'RETRY' | 'ESCALATED';
    reason: string | null;
    createdAt: string;
    actorName: string | null;
};

const labels: Record<DeliveryEvent['kind'], string> = {
    FAILED: 'Báo giao thất bại',
    RETRY: 'Mở lại để giao',
    ESCALATED: 'Đã báo admin',
};

export function WarehouseDeliveryHistory({ orderId, teamId, admin = false }: {
    orderId: string;
    teamId?: string;
    admin?: boolean;
}) {
    const query = useQuery({
        queryKey: [admin ? 'admin-warehouse-team' : 'warehouse-team', 'delivery-history', orderId, teamId],
        queryFn: ({ signal }) => warehouseRequest<{ data: DeliveryEvent[] }>({
            url: `${admin ? '/api/admin/warehouse/team-flow' : '/api/team/warehouse'}/orders/${encodeURIComponent(orderId)}/delivery-history`,
            params: admin ? undefined : { teamId },
            signal,
        }),
        enabled: Boolean(orderId && (admin || teamId)),
        retry: false,
    });

    if ((query.fetchStatus === 'idle' && query.isPending) || query.data?.data.length === 0) return null;

    return (
        <section aria-label="Lịch sử giao khách" className="space-y-2 rounded-xl bg-muted/40 p-3 text-sm">
            <h3 className="font-semibold">Lịch sử giao khách</h3>
            {query.isPending ? <p className="text-muted-foreground">Đang tải lịch sử…</p> :
                query.isError ? <div className="flex flex-wrap items-center gap-2">
                    <p className="text-muted-foreground">Chưa tải được lịch sử giao khách.</p>
                    <Button type="button" size="sm" variant="ghost" onClick={() => void query.refetch()}>Thử lại</Button>
                </div> : <ol className="space-y-3">
                    {query.data?.data.map(event => (
                        <li key={event.id} className="min-w-0 border-l-2 border-border pl-3">
                            <p className="font-medium">{labels[event.kind]}</p>
                            {event.reason && <p className="break-words">{event.reason}</p>}
                            <p className="break-words text-xs text-muted-foreground">
                                {event.actorName && `${event.actorName} · `}{formatDateTime(event.createdAt)}
                            </p>
                        </li>
                    ))}
                </ol>}
        </section>
    );
}
