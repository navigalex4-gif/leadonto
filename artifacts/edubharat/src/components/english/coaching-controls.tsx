import { useState } from "react";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import type { Address, Practice } from "@/lib/adaptive-practice";
import { SlidersHorizontal } from "lucide-react";

export function CoachingControls({ prefs, change, signedIn, activeForm, synced }: {
  synced?: boolean;
  activeForm: Address;
  prefs: Practice; change: (patch: Partial<Practice>, reset?: boolean) => void; signedIn: boolean;
}) {
  const [cleared, setCleared] = useState(false);
  return (
    <Sheet onOpenChange={() => setCleared(false)}>
      <SheetTrigger asChild>
        <button type="button" className="inline-flex shrink-0 items-center gap-1 rounded-full border bg-white px-3 py-2 text-xs font-semibold text-indigo-900">
          <SlidersHorizontal size={15} /> Coaching{prefs.address === "voice" ? ` · ${activeForm}` : ""}
        </button>
      </SheetTrigger>
      <SheetContent className="overflow-y-auto bg-white text-slate-900">
        <SheetHeader>
          <SheetTitle>Personal coaching</SheetTitle>
          <SheetDescription>Choose how your teacher addresses you and how long you have to think.</SheetDescription>
        </SheetHeader>
        <label className="mt-6 block text-sm font-semibold">Wording for me
          <select className="mt-2 block w-full rounded-lg border bg-white p-3" value={prefs.address}
            onChange={e => change({ address: e.target.value as Practice["address"] })}>
            <option value="profile">Profile or spoken wording</option>
            <option value="voice">Automatic from voice</option>
            <option value="feminine">Feminine</option>
            <option value="masculine">Masculine</option>
            <option value="neutral">Neutral</option>
          </select>
        </label>
        <p className="mt-2 text-sm text-slate-600" aria-live="polite">
          {prefs.address === "voice"
            ? "Estimates wording from speech and pitch on this device during a call. Pitch can be misleading, so uncertain voices get neutral wording. The estimate resets after each call."
            : prefs.address === "profile" ? "Your profile takes priority. Without a preference, your teacher can follow the grammar you use about yourself." : ""}
        </p>
        <p className="mt-2 text-sm text-slate-600">You can also say “Use she/her”, “Use he/him” or “Use neutral language”. Your teacher’s voice stays the same.</p>
        <label className="mt-6 flex items-center gap-3 text-sm font-semibold">
          <input type="checkbox" checked={prefs.extraTime} onChange={e => change({ extraTime: e.target.checked })} />
          Give me extra thinking time
        </label>
        <p className="mt-2 text-sm text-slate-600">{prefs.extraTime ? "Up to 75 seconds before a hint, with longer pauses between phrases." : "35–50 seconds before a hint, depending on the exercise."} New pacing starts with the next microphone turn.</p>
        <label className="mt-6 flex items-center gap-3 text-sm font-semibold">
          <input type="checkbox" checked={prefs.learn} onChange={e => change({ learn: e.target.checked })} />
          Personalise practice and job suggestions
        </label>
        <p className="mt-2 text-sm text-slate-600">
          {signedIn ? "Practice scores, teaching preferences learned from feedback and missed drill numbers sync across devices. Voice and pace settings stay on this device."
            : "Practice memory stays in this guest tab."} Turning this off clears practice memory and keeps your saved jobs.
        </p>
        {signedIn && <p role="status" className="mt-2 text-xs font-medium text-indigo-800">
          {synced == null ? "Checking account sync…" : synced ? "Account sync available" : "Offline changes will sync when you reconnect."}
        </p>}
        {prefs.learn && <button type="button" className="mt-4 text-sm font-semibold text-indigo-700 underline"
          onClick={() => { change({}, true); setCleared(true); }}>Reset practice memory</button>}
        <p role="status" className="mt-2 text-sm">{cleared && "Practice memory cleared."}</p>
      </SheetContent>
    </Sheet>
  );
}
