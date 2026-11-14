import type { InputHTMLAttributes } from "react";

export function AuthField({
  label,
  error,
  id,
  ...props
}: { label: string; error?: string | undefined; id: string } & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label htmlFor={id} className="block">
      <span className="eyebrow text-[0.6rem] text-muted-foreground">{label}</span>
      <input
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
        className="mt-2 w-full border-b border-input bg-transparent pb-3 text-base focus:border-primary focus:outline-none aria-[invalid=true]:border-destructive"
        {...props}
      />
      {error && (
        <span id={`${id}-error`} className="mt-2 block text-xs text-destructive">
          {error}
        </span>
      )}
    </label>
  );
}
