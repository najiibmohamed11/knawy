"use client";

import { useId, useState } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const presets = [
  { label: "No time limit", minutes: 0 },
  { label: "30 minutes", minutes: 30 },
  { label: "1 hour", minutes: 60 },
  { label: "2 hours", minutes: 120 },
  { label: "3 hours", minutes: 180 },
];

export function DurationPicker({
  value,
  onChange,
}: {
  value: number;
  onChange: (milliseconds: number) => void;
}) {
  const id = useId();
  const minutes = value / 60000;
  const [custom, setCustom] = useState(
    () => !presets.some((p) => p.minutes === minutes),
  );

  return (
    <div className="grid gap-2">
      <Label htmlFor={id}>Time limit</Label>
      <Select
        value={custom ? "custom" : String(minutes)}
        onValueChange={(choice) => {
          setCustom(choice === "custom");
          onChange(
            choice === "custom" ? value || 3600000 : Number(choice) * 60000,
          );
        }}
      >
        <SelectTrigger id={id} className="w-full">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {presets.map((p) => (
            <SelectItem key={p.minutes} value={String(p.minutes)}>
              {p.label}
            </SelectItem>
          ))}
          <SelectItem value="custom">Custom duration</SelectItem>
        </SelectContent>
      </Select>
      {custom && (
        <div className="grid gap-2">
          <Label htmlFor={id + "-minutes"}>Minutes</Label>
          <Input
            id={id + "-minutes"}
            type="number"
            min={1}
            max={1439}
            required
            value={minutes || ""}
            onChange={(event) => onChange(Number(event.target.value) * 60000)}
          />
        </div>
      )}
    </div>
  );
}
