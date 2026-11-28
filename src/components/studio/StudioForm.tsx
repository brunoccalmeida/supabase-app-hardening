import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { DAYS, type OpeningHours } from "@/lib/studio";

export type StudioValues = { name: string; address: string; hours: OpeningHours; timezone: string };

export function StudioForm({
  initial,
  submitLabel,
  onSubmit,
  pending,
}: {
  initial: StudioValues;
  submitLabel: string;
  pending: boolean;
  onSubmit: (v: StudioValues) => void;
}) {
  const [name, setName] = useState(initial.name);
  const [address, setAddress] = useState(initial.address);
  const [hours, setHours] = useState(initial.hours);
  const [timezone, setTimezone] = useState(initial.timezone);
  const zones = Intl.supportedValuesOf("timeZone");
  return (
    <form
      className="space-y-6"
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit({ name: name.trim(), address: address.trim(), hours, timezone });
      }}
    >
      <div className="space-y-2">
        <Label htmlFor="studio-name">Studio name</Label>
        <Input id="studio-name" required value={name} onChange={(e) => setName(e.target.value)} />
      </div>
      <div className="space-y-2">
        <Label htmlFor="studio-address">Address</Label>
        <Input id="studio-address" value={address} onChange={(e) => setAddress(e.target.value)} />
      </div>
      <div className="space-y-2">
        <Label htmlFor="studio-tz">Time zone</Label>
        <select
          id="studio-tz"
          value={timezone}
          onChange={(e) => setTimezone(e.target.value)}
          className="flex h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
        >
          {(zones.includes(timezone) ? zones : [timezone, ...zones]).map((z) => (
            <option key={z} value={z}>
              {z}
            </option>
          ))}
        </select>
      </div>
      <div className="space-y-3">
        <p className="text-sm font-medium">Opening hours</p>
        <div className="divide-y rounded-lg border">
          {DAYS.map((d) => {
            const h = hours[d.key];
            return (
              <div
                key={d.key}
                className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 p-3 sm:grid-cols-[8rem_auto_minmax(0,1fr)]"
              >
                <span className="text-sm font-medium">{d.label}</span>
                <Switch
                  aria-label={`${d.label} open`}
                  checked={h.open}
                  onCheckedChange={(v) => setHours({ ...hours, [d.key]: { ...h, open: v } })}
                />
                <div className="col-span-2 flex items-center gap-2 sm:col-span-1">
                  {h.open ? (
                    <>
                      <Input
                        type="time"
                        aria-label={`${d.label} opens`}
                        value={h.start}
                        className="w-32"
                        onChange={(e) =>
                          setHours({ ...hours, [d.key]: { ...h, start: e.target.value } })
                        }
                      />
                      <span className="text-muted-foreground">–</span>
                      <Input
                        type="time"
                        aria-label={`${d.label} closes`}
                        value={h.end}
                        className="w-32"
                        onChange={(e) =>
                          setHours({ ...hours, [d.key]: { ...h, end: e.target.value } })
                        }
                      />
                    </>
                  ) : (
                    <span className="text-sm text-muted-foreground">Closed</span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
      <Button type="submit" disabled={pending} className="w-full sm:w-auto">
        {submitLabel}
      </Button>
    </form>
  );
}
