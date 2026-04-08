"use client";

import { useEffect, useState } from "react";
import { Header } from "@/components/layout/header";
import { UploadDropzone } from "@/components/upload/dropzone";
import { YoutubeUpload } from "@/components/upload/youtube-upload";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Upload, Video } from "lucide-react";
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
              <Tabs defaultValue="file" className="w-full">
                <TabsList className="mb-4 h-10 rounded-xl bg-muted/50 p-1">
                  <TabsTrigger
                    value="file"
                    className="gap-2 rounded-lg text-[13px] data-[state=active]:shadow-sm"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    File / Text
                  </TabsTrigger>
                  <TabsTrigger
                    value="youtube"
                    className="gap-2 rounded-lg text-[13px] data-[state=active]:shadow-sm"
                  >
                    <Video className="h-3.5 w-3.5" />
                    YouTube
                  </TabsTrigger>
                </TabsList>
                <TabsContent value="file">
                  <UploadDropzone
                    unitId={selectedUnit}
                    moduleId={selectedModule}
                  />
                </TabsContent>
                <TabsContent value="youtube">
                  <YoutubeUpload moduleId={selectedModule} />
                </TabsContent>
              </Tabs>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
