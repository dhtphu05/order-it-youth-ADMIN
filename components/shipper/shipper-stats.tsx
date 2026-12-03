'use client';

export function ShipperStats({ userName }: { userName: string }) {
    return (
        <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-950 sm:text-[2rem]">Đơn giao hàng</h1>
            <p className="mt-2 text-sm text-slate-600">Các đơn được phân công cho {userName}.</p>
        </div>
    );
}
