"use client";

import { useEffect, useState } from "react";
import { Header } from "@/components/layout/header";
import { UploadDropzone } from "@/components/upload/dropzone";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { createClient } from "@/lib/supabase/client";
import type { Unit, Module } from "@/types/database";

export default function UploadPage() {
  const [units, setUnits] = useState<Unit[]>([]);
  const [modules, setModules] = useState<Module[]>([]);
  const [selectedUnit, setSelectedUnit] = useState("");
  const [selectedModule, setSelectedModule] = useState("");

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

  useEffect(() => {
    async function loadModules() {
      if (!selectedUnit) {
        setModules([]);
        return;
      }
      const supabase = createClient();
      const { data } = await supabase
        .from("modules")
        .select("*")
        .eq("unit_id", selectedUnit)
        .order("position");
      setModules(data || []);
    }
    loadModules();
  }, [selectedUnit]);

  return (
    <>
      <Header
        title="Upload"
        description="Add course content from PDFs and text"
      />
      <div className="flex-1 overflow-auto p-8">
        <div className="mx-auto max-w-xl space-y-5">
          <div className="animate-fade-in-up">
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-[15px]">
                  Select Destination
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div>
                  <label className="mb-1.5 block text-[13px] font-medium">
                    Unit
                  </label>
                  <select
                    value={selectedUnit}
                    onChange={(e) => {
                      setSelectedUnit(e.target.value);
                      setSelectedModule("");
                    }}
                    className="w-full rounded-xl border bg-card px-3.5 py-2.5 text-[14px] transition-colors focus:outline-none focus:ring-2 focus:ring-ring/20"
                  >
                    <option value="">Select a unit...</option>
                    {units.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.code} — {u.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1.5 block text-[13px] font-medium">
                    Module
                  </label>
                  <select
                    value={selectedModule}
                    onChange={(e) => setSelectedModule(e.target.value)}
                    disabled={!selectedUnit}
                    className="w-full rounded-xl border bg-card px-3.5 py-2.5 text-[14px] transition-colors disabled:opacity-40 focus:outline-none focus:ring-2 focus:ring-ring/20"
                  >
                    <option value="">Select a module...</option>
                    {modules.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.title}
                      </option>
                    ))}
                  </select>
                </div>
              </CardContent>
            </Card>
          </div>

          {selectedUnit && selectedModule && (
            <div
              className="animate-fade-in-up"
              style={{ animationDelay: "80ms" }}
            >
              <UploadDropzone
                unitId={selectedUnit}
                moduleId={selectedModule}
              />
            </div>
          )}
        </div>
      </div>
    </>
  );
}
