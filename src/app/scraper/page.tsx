"use client";

import { useEffect, useState } from "react";
import { Header } from "@/components/layout/header";
import { ScraperForm } from "@/components/scraper/scraper-form";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { createClient } from "@/lib/supabase/client";
import type { Unit } from "@/types/database";

export default function ScraperPage() {
  const [units, setUnits] = useState<Unit[]>([]);
  const [selectedUnit, setSelectedUnit] = useState("");

  useEffect(() => {
    async function loadUnits() {
      const supabase = createClient();
      const { data } = await supabase
        .from("units")
        .select("*")
        .order("name");
      setUnits(data || []);
    }
    loadUnits();
  }, []);

  return (
    <>
      <Header
        title="Scraper"
        description="Automatically extract content from Blackboard"
      />
      <div className="flex-1 overflow-auto p-8">
        <div className="mx-auto max-w-xl space-y-5">
          <div className="animate-fade-in-up">
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-[15px]">Select Unit</CardTitle>
              </CardHeader>
              <CardContent>
                <select
                  value={selectedUnit}
                  onChange={(e) => setSelectedUnit(e.target.value)}
                  className="w-full rounded-xl border bg-card px-3.5 py-2.5 text-[14px] transition-colors focus:outline-none focus:ring-2 focus:ring-ring/20"
                >
                  <option value="">Select a unit...</option>
                  {units.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.code} — {u.name}
                    </option>
                  ))}
                </select>
              </CardContent>
            </Card>
          </div>

          {selectedUnit && (
            <div
              className="animate-fade-in-up"
              style={{ animationDelay: "80ms" }}
            >
              <ScraperForm unitId={selectedUnit} />
            </div>
          )}
        </div>
      </div>
    </>
  );
}
