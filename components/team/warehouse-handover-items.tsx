"use client";

import { ProductPhoto } from "@/components/ui/product-photo";
import { useStorefrontCatalog } from "@/src/lib/hooks/useStorefrontCatalog";
import type { WarehouseOrder } from "@/src/lib/hooks/useWarehouseTeamFlow";
import { cleanProductTitle } from "@/src/lib/order-item-presentation";

const number = new Intl.NumberFormat("vi-VN");

export function WarehouseHandoverItems({ orders, id, confirmation }: {
    orders: WarehouseOrder[];
    id?: string;
    confirmation?: boolean;
}) {
    const { products } = useStorefrontCatalog();
    const photos = new Map(products.flatMap(product => product.variants.map(variant => [variant.id, product] as const)));
    const quantities = new Map<string, { name: string; quantity: number; held: number }>();

    for (const order of orders) {
        for (const item of order.items) {
            const previous = quantities.get(item.variantId);
            quantities.set(item.variantId, {
                name: previous?.name ?? (cleanProductTitle(item.name, item.sku ?? undefined) || item.name),
                quantity: (previous?.quantity ?? 0) + item.quantity,
                held: (previous?.held ?? 0) + (item.leaderHeld ?? 0),
            });
        }
    }

    const items = [...quantities].sort(([, first], [, second]) => first.name.localeCompare(second.name, "vi"));
    const totalQuantity = items.reduce((sum, [, item]) => sum + item.quantity, 0);
    const heading = confirmation ? "Kiểm đếm hàng" : "Tổng món cần bàn giao";

    return (
        <section id={id} aria-label={heading} className="min-w-0 px-2 py-1 sm:px-3">
            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-b border-border/70 pb-2">
                <h3 className="text-sm font-semibold">{heading}</h3>
                <p className="text-xs font-medium text-muted-foreground">
                    {confirmation ? "Đang giữ / Cần giao" : `${number.format(items.length)} mặt hàng · ${number.format(totalQuantity)} món`}
                </p>
            </div>
            <ul aria-label={confirmation ? "Món cần kiểm đếm" : undefined} className="divide-y divide-border/70">
                {items.map(([variantId, item]) => {
                    const photo = photos.get(variantId);
                    return (
                        <li key={variantId} className="grid min-w-0 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2.5 py-2 sm:gap-3">
                            <ProductPhoto name={item.name} imageUrl={photo?.imageUrl} imageUrls={photo?.imageUrls} className="size-11 rounded-lg sm:size-12" />
                            <span className="min-w-0 text-sm font-medium [overflow-wrap:anywhere]">{item.name}</span>
                            <strong className="text-right text-sm font-semibold whitespace-nowrap text-foreground tabular-nums">
                                {confirmation
                                    ? `${number.format(item.held)}/${number.format(item.quantity)}`
                                    : `${number.format(item.quantity)} món`}
                            </strong>
                        </li>
                    );
                })}
            </ul>
        </section>
    );
}
