import {
    Sheet,
    SheetContent,
    SheetDescription,
    SheetHeader,
    SheetTitle,
} from "@/components/ui/sheet";

/** Bottom sheet holding a form: thumb-reachable, scrolls when the form is long. */
export function FormSheet({
    open,
    onClose,
    title,
    description,
    children,
}: {
    open: boolean;
    onClose: () => void;
    title: React.ReactNode;
    description?: React.ReactNode;
    children: React.ReactNode;
}) {
    return (
        <Sheet open={open} onOpenChange={(o) => !o && onClose()}>
            <SheetContent
                side="bottom"
                className="mx-auto max-h-[92dvh] max-w-xl overflow-y-auto border-t-brand"
            >
                <SheetHeader>
                    <SheetTitle>{title}</SheetTitle>
                    {description && (
                        <SheetDescription>{description}</SheetDescription>
                    )}
                </SheetHeader>
                <div className="px-4 pb-6">{open && children}</div>
            </SheetContent>
        </Sheet>
    );
}
