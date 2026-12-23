import { createRootRoute, Outlet } from "@tanstack/react-router";
import { ConfirmHost } from "@/components/xp/confirm";

export const Route = createRootRoute({
    component: RootComponent,
});

function RootComponent() {
    return (
        <>
            <Outlet />
            <ConfirmHost />
        </>
    );
}
