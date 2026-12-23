import { Check, Copy } from "lucide-react";
import { useState } from "react";
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";

/**
 * Shows a freshly issued app key exactly once, in a modal the admin has to
 * dismiss on purpose, instead of a note that scrolls away with the page.
 */
export function KeyReveal({
    appName,
    secret,
    onDone,
}: {
    appName: string;
    secret: string;
    onDone: () => void;
}) {
    const [copied, setCopied] = useState(false);

    async function copy() {
        try {
            await navigator.clipboard.writeText(secret);
            setCopied(true);
        } catch {
            // Clipboard unavailable (permissions, insecure context): the key
            // stays selectable in the box.
        }
    }

    return (
        <AlertDialog open onOpenChange={(open) => !open && onDone()}>
            <AlertDialogContent className="border border-brand ring-0">
                <AlertDialogHeader>
                    <AlertDialogTitle>key for {appName}</AlertDialogTitle>
                    <AlertDialogDescription>
                        Shown only once. Store it in the app's secrets now; a
                        lost key can only be replaced, not recovered.
                    </AlertDialogDescription>
                </AlertDialogHeader>
                <code className="block break-all select-all rounded-sm border bg-secondary px-3 py-2 text-xs text-foreground">
                    {secret}
                </code>
                <AlertDialogFooter>
                    <Button type="button" variant="outline" onClick={copy}>
                        {copied ? (
                            <>
                                <Check className="size-3.5 text-ok" />
                                copied
                            </>
                        ) : (
                            <>
                                <Copy className="size-3.5" />
                                copy
                            </>
                        )}
                    </Button>
                    <AlertDialogAction onClick={onDone}>done</AlertDialogAction>
                </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>
    );
}
