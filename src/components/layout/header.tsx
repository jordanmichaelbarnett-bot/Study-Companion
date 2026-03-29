"use client";

export function Header({
  title,
  description,
}: {
  title: string;
  description?: string;
}) {
  return (
    <div className="flex h-16 items-center border-b px-8">
      <div className="animate-fade-in">
        <h1 className="text-[17px] font-semibold tracking-tight">{title}</h1>
        {description && (
          <p className="text-[13px] text-muted-foreground">{description}</p>
        )}
      </div>
    </div>
  );
}
