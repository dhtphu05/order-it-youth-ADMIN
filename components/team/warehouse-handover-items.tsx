"use client";

import { ProductPhoto } from "@/components/ui/product-photo";
import { useStorefrontCatalog } from "@/src/lib/hooks/useStorefrontCatalog";
import type { WarehouseOrder } from "@/src/lib/hooks/useWarehouseTeamFlow";
import { cleanProductTitle } from "@/src/lib/order-item-presentation";

const number = new Intl.NumberFormat("vi-VN");

export function WarehouseHandoverItems({ orders, id }: { orders: WarehouseOrder[]; id?: string }) {
    const { products } = useStorefrontCatalog();
    const photos = new Map(products.flatMap(product => product.variants.map(variant => [variant.id, product] as const)));
    const quantities = new Map<string, { name: string; quantity: number }>();

    for (const order of orders) {
        for (const item of order.items) {
            const previous = quantities.get(item.variantId);
            quantities.set(item.variantId, {
                name: previous?.name ?? (cleanProductTitle(item.name, item.sku ?? undefined) || item.name),
                quantity: (previous?.quantity ?? 0) + item.quantity,
            });
        }
    }

    const items = [...quantities].sort(([, first], [, second]) => first.name.localeCompare(second.name, "vi"));
    const totalQuantity = items.reduce((sum, [, item]) => sum + item.quantity, 0);

    return (
        <section id={id} aria-label="Tổng món cần bàn giao" className="min-w-0 rounded-xl bg-card px-3 py-2">
            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-1">
                <h3 className="text-sm font-semibold">Tổng món cần bàn giao</h3>
                <p className="text-xs font-medium text-muted-foreground">
                    {number.format(items.length)} mặt hàng · {number.format(totalQuantity)} món
                </p>
            </div>
            <ul className="divide-y divide-border">
                {items.map(([variantId, item]) => {
                    const photo = photos.get(variantId);
                    return (
                        <li key={variantId} className="grid min-w-0 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 py-2">
                            <ProductPhoto name={item.name} imageUrl={photo?.imageUrl} imageUrls={photo?.imageUrls} className="size-14 rounded-xl" />
                            <span className="min-w-0 text-sm font-medium [overflow-wrap:anywhere]">{item.name}</span>
                            <strong className="whitespace-nowrap rounded-full bg-secondary px-2.5 py-1 text-xs font-semibold text-primary tabular-nums">
                                {number.format(item.quantity)} món
                            </strong>
                        </li>
                    );
                })}
            </ul>
        </section>
    );
}
