import { FileQuestion, ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import Link from "next/link";

export default function NotFound() {
  return (
    <div className="flex flex-1 items-center justify-center p-8">
      <div className="mx-auto max-w-md text-center animate-fade-in-up">
        <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-warm-100">
          <FileQuestion className="h-7 w-7 text-warm-600" />
        </div>
        <h2 className="text-[17px] font-semibold tracking-tight">
          Page not found
        </h2>
        <p className="mt-2 text-[14px] leading-relaxed text-muted-foreground">
          The page you are looking for does not exist or may have been moved.
        </p>
        <Button
          render={<Link href="/dashboard" />}
          className="mt-6 gap-2 rounded-xl shadow-sm transition-all duration-200 hover:shadow-md"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Dashboard
        </Button>
      </div>
    </div>
  );
}
