import { useState } from "react";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import type { Practice } from "@/lib/adaptive-practice";
import { SlidersHorizontal } from "lucide-react";

export function CoachingControls({ prefs, change, signedIn }: {
  prefs: Practice; change: (patch: Partial<Practice>, reset?: boolean) => void; signedIn: boolean;
}) {
  const [cleared, setCleared] = useState(false);
  return (
    <Sheet onOpenChange={() => setCleared(false)}>
      <SheetTrigger asChild>
        <button type="button" className="inline-flex shrink-0 items-center gap-1 rounded-full border bg-white px-3 py-2 text-xs font-semibold text-indigo-900">
          <SlidersHorizontal size={15} /> Coaching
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
            <option value="profile">Profile or neutral</option>
            <option value="feminine">Feminine</option>
            <option value="masculine">Masculine</option>
            <option value="neutral">Neutral</option>
          </select>
        </label>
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
        <p className="mt-2 text-sm text-slate-600">Practice scores and drill numbers stay {signedIn ? "in this browser for your account" : "in this tab for this guest session"}. Saved roles guide job suggestions. Turning this off clears practice memory and leaves your saved jobs intact.</p>
        {prefs.learn && <button type="button" className="mt-4 text-sm font-semibold text-indigo-700 underline"
          onClick={() => { change({}, true); setCleared(true); }}>Reset practice memory</button>}
        <p role="status" className="mt-2 text-sm">{cleared && "Practice memory cleared."}</p>
      </SheetContent>
    </Sheet>
  );
}
