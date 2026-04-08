"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Header } from "@/components/layout/header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { useAuth } from "@/components/auth/auth-provider";

export default function NewUnitPage() {
  const router = useRouter();
  const { userId } = useAuth();
  const [saving, setSaving] = useState(false);
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [term, setTerm] = useState("");
  const [blackboardUrl, setBlackboardUrl] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || !code.trim() || !term.trim()) return;

    setSaving(true);
    const supabase = createClient();

    const { data, error } = await supabase
      .from("units")
      .insert({
        name: name.trim(),
        code: code.trim().toUpperCase(),
        term: term.trim(),
        blackboard_url: blackboardUrl.trim() || null,
      })
      .select("id")
      .single();

    if (error) {
      console.error("Failed to create unit:", error);
      toast.error("Failed to create unit. Please try again.");
      setSaving(false);
      return;
    }

    router.push(`/units/${data.id}`);
  }

  return (
    <>
      <Header title="Add Unit" description="Add a new course unit" />
      <div className="flex-1 overflow-auto p-8">
        <div className="mx-auto max-w-lg">
          <form onSubmit={handleSubmit}>
            <div className="animate-fade-in-up">
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-[15px]">Unit Details</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div>
                    <label htmlFor="unit-name" className="mb-1.5 block text-[13px] font-medium">
                      Unit Name
                    </label>
                    <Input
                      id="unit-name"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="e.g. Introduction to Civil Engineering"
                      className="rounded-xl text-[14px]"
                      required
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="unit-code" className="mb-1.5 block text-[13px] font-medium">
                        Unit Code
                      </label>
                      <Input
                        id="unit-code"
                        value={code}
                        onChange={(e) => setCode(e.target.value)}
                        placeholder="e.g. ENGR1001"
                        className="rounded-xl text-[14px]"
                        required
                      />
                    </div>
                    <div>
                      <label htmlFor="unit-term" className="mb-1.5 block text-[13px] font-medium">
                        Term
                      </label>
                      <Input
                        id="unit-term"
                        value={term}
                        onChange={(e) => setTerm(e.target.value)}
                        placeholder="e.g. 2026 T1"
                        className="rounded-xl text-[14px]"
                        required
                      />
                    </div>
                  </div>
                  <div>
                    <label htmlFor="blackboard-url" className="mb-1.5 block text-[13px] font-medium">
                      Blackboard URL{" "}
                      <span className="font-normal text-muted-foreground">
                        (optional)
                      </span>
                    </label>
                    <Input
                      id="blackboard-url"
                      value={blackboardUrl}
                      onChange={(e) => setBlackboardUrl(e.target.value)}
                      placeholder="https://blackboard.scu.edu.au/..."
                      className="rounded-xl text-[14px]"
                    />
                  </div>
                </CardContent>
              </Card>
            </div>

            <div
              className="mt-4 flex gap-3 animate-fade-in-up"
              style={{ animationDelay: "80ms" }}
            >
              <Button
                type="button"
                variant="outline"
                className="rounded-xl"
                onClick={() => router.back()}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={saving || !name.trim() || !code.trim() || !term.trim()}
                className="flex-1 rounded-xl"
              >
                {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                {saving ? "Creating..." : "Create Unit"}
              </Button>
            </div>
          </form>
        </div>
      </div>
    </>
  );
}
