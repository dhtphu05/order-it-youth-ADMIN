import { TeamMyWarehouseOrders } from "@/components/team/warehouse-my-orders";

export default async function TeamMyOrdersPage({ searchParams }: { searchParams: Promise<{ q?: string | string[]; teamId?: string | string[] }> }) {
    const params = await searchParams;
    const query = typeof params.q === "string" ? params.q.slice(0, 120) : undefined;
    const teamId = typeof params.teamId === "string" ? params.teamId : undefined;
    return <TeamMyWarehouseOrders key={teamId} initialSearch={query} initialTeamId={teamId} />;
}
