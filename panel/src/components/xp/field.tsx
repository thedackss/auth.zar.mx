import { useId } from "react";
import { Label } from "@/components/ui/label";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { cn } from "@/lib/utils";

/** A small uppercase label above its control; `htmlFor` ties them together. */
export function Field({
    label,
    hint,
    className,
    children,
}: {
    label: React.ReactNode;
    hint?: React.ReactNode;
    className?: string;
    children: (id: string) => React.ReactNode;
}) {
    const id = useId();
    return (
        <div className={cn("grid min-w-0 gap-1.5", className)}>
            <Label
                htmlFor={id}
                className="text-[0.7rem] font-normal tracking-wide text-muted-foreground uppercase"
            >
                {label}
            </Label>
            {children(id)}
            {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
        </div>
    );
}

/** Segmented single choice that can never be left empty. */
export function Choice<T extends string>({
    value,
    onChange,
    options,
    label,
    className,
}: {
    value: T;
    onChange: (value: T) => void;
    options: { value: T; label: React.ReactNode }[];
    label: string;
    className?: string;
}) {
    return (
        <ToggleGroup
            type="single"
            variant="outline"
            spacing={0}
            aria-label={label}
            value={value}
            onValueChange={(v) => v && onChange(v as T)}
            className={cn("w-full", className)}
        >
            {options.map((o) => (
                <ToggleGroupItem
                    key={o.value}
                    value={o.value}
                    className="flex-1"
                >
                    {o.label}
                </ToggleGroupItem>
            ))}
        </ToggleGroup>
    );
}

/** shadcn Select from a plain option list. Radix forbids "" as a value. */
export function Pick({
    id,
    value,
    onChange,
    options,
    placeholder,
}: {
    id?: string;
    value: string;
    onChange: (value: string) => void;
    options: { value: string; label: React.ReactNode }[];
    placeholder?: string;
}) {
    return (
        <Select value={value} onValueChange={onChange}>
            <SelectTrigger id={id} className="w-full">
                <SelectValue placeholder={placeholder} />
            </SelectTrigger>
            <SelectContent>
                {options.map((o) => (
                    <SelectItem key={o.value} value={o.value}>
                        {o.label}
                    </SelectItem>
                ))}
            </SelectContent>
        </Select>
    );
}
