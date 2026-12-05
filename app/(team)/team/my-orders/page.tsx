import { TeamMyWarehouseOrders } from "@/components/team/warehouse-my-orders";

export default function TeamMyOrdersPage({ searchParams }: { searchParams: { q?: string | string[]; teamId?: string | string[] } }) {
    const query = typeof searchParams.q === "string" ? searchParams.q.slice(0, 120) : undefined;
    const teamId = typeof searchParams.teamId === "string" ? searchParams.teamId : undefined;
    return <TeamMyWarehouseOrders key={teamId} initialSearch={query} initialTeamId={teamId} />;
}
