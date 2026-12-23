import { useSyncExternalStore } from "react";
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from "@/components/ui/alert-dialog";

interface Ask {
    title: string;
    description?: string;
    /** Label of the confirming button, e.g. "archive". */
    action: string;
    /** Red action button for things that remove or spend. */
    danger?: boolean;
}

type Pending = Ask & { resolve: (ok: boolean) => void };

let pending: Pending | null = null;
const listeners = new Set<() => void>();
const emit = () => {
    for (const l of listeners) l();
};

/**
 * Styled replacement for window.confirm: `if (await ask({...})) doIt()`.
 * Needs <ConfirmHost /> mounted once (the root layout does it).
 */
export function ask(options: Ask): Promise<boolean> {
    pending?.resolve(false);
    return new Promise((resolve) => {
        pending = { ...options, resolve };
        emit();
    });
}

function settle(ok: boolean) {
    const p = pending;
    pending = null;
    emit();
    p?.resolve(ok);
}

export function ConfirmHost() {
    const current = useSyncExternalStore(
        (l) => {
            listeners.add(l);
            return () => listeners.delete(l);
        },
        () => pending,
    );
    return (
        <AlertDialog
            open={current !== null}
            onOpenChange={(open) => !open && settle(false)}
        >
            <AlertDialogContent
                className="border border-brand ring-0"
                onOverlayClick={() => settle(false)}
            >
                <AlertDialogHeader>
                    <AlertDialogTitle>{current?.title}</AlertDialogTitle>
                    {current?.description && (
                        <AlertDialogDescription>
                            {current.description}
                        </AlertDialogDescription>
                    )}
                </AlertDialogHeader>
                <AlertDialogFooter>
                    <AlertDialogCancel onClick={() => settle(false)}>
                        cancel
                    </AlertDialogCancel>
                    <AlertDialogAction
                        variant={current?.danger ? "destructive" : "default"}
                        onClick={() => settle(true)}
                    >
                        {current?.action}
                    </AlertDialogAction>
                </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>
    );
}
