// One gesture has a preparation, an accented stroke, a hold and a release.
// New gestures need an audible cue. The intervals below only limit frequency.
const between = (low: number, high: number) => low + Math.random() * (high - low);
const ease = (t: number) => t * t * (3 - 2 * t);

type Pose = { left: number; right: number; nod: number; turn: number; roll: number };
const rest: Pose = { left: 0, right: 0, nod: 0, turn: 0, roll: 0 };

function stroke(t: number, hold: number) {
  if (t <= 0 || t >= 1) return 0;
  if (t < 0.35) return ease(t / 0.35);
  if (t < hold) return 1;
  return 1 - ease((t - hold) / (1 - hold));
}

export function createConversationMotion(seated = false) {
  let clip: { pose: Pose; time: number; duration: number; hold: number; lag: number } | undefined;
  let energy = 0;
  let quiet = 1;
  let listenerVoice = 0;
  let cooldown = 0;
  let lastSide = 1;
  let wasSpeaking = false;
  let handCooldown = 0;
  let release = 1;

  return (dt: number, speaking: boolean, voice: number, question: boolean, listener: number) => {
    handCooldown = Math.max(0, handCooldown - dt);
    cooldown = Math.max(0, cooldown - dt);
    energy += (voice - energy) * (1 - Math.exp(-dt * 5));
    const phraseStart = voice > 0.15 && quiet > 0.18;
    const accent = voice > Math.max(0.24, energy + 0.10);
    quiet = voice > 0.10 ? 0 : quiet + dt;
    listenerVoice = !speaking && listener > 0.07 ? listenerVoice + dt : Math.max(0, listenerVoice - dt * 0.5);
    if (speaking !== wasSpeaking) {
      if (speaking) cooldown = 0;
      listenerVoice = 0;
      wasSpeaking = speaking;
    }
    if (!clip && !cooldown && ((speaking && (phraseStart || accent)) || listenerVoice > 0.8)) {
      // Vary the leading hand without forcing strict alternation.
      const side = Math.random() < 0.68 ? -lastSide : lastSide;
      lastSide = side;
      const choice = Math.random();
      const handCue = seated ? handCooldown === 0 && choice > 0.30 : choice > 0.23;
      const reach = speaking && handCue ? between(0.42, 0.99) : 0;
      if (seated && reach) handCooldown = between(3.2, 5.4);
      const support = !seated && choice > 0.77 ? reach * between(0.37, 0.72) : 0;
      const lift = speaking && question && Math.random() < 0.66;
      clip = {
        pose: {
          left: side < 0 ? reach : support,
          right: side > 0 ? reach : support,
          nod: lift ? -between(0.42, 0.86) : between(0.46, 1),
          turn: side * between(0.18, speaking ? 0.88 : 0.45),
          roll: (Math.random() < 0.72 ? side : -side) * between(0.22, lift ? 1 : 0.76),
        },
        time: 0, duration: between(0.82, speaking ? 1.65 : 1.18),
        hold: between(0.42, 0.64), lag: between(0.08, 0.16),
      };
      cooldown = clip.duration + (speaking ? between(0.35, 1.55) : between(3.4, 6.8));
      listenerVoice = 0;
    }
    if (!clip) return rest;
    // Interruption and long pauses let the arms settle. A listening nod has no arm stroke.
    release += ((speaking && quiet < 0.28 ? 1 : 0) - release) * (1 - Math.exp(-dt * 6));
    clip.time += dt;
    const t = clip.time / clip.duration;
    const lead = stroke(t, clip.hold) * release;
    const follow = stroke((t - clip.lag) / (1 - clip.lag), clip.hold) * release;
    const head = stroke(Math.min(1, t * 1.19), clip.hold - 0.04);
    const pose = clip.pose;
    if (t >= 1) clip = undefined;
    return {
      left: pose.left * (pose.left >= pose.right ? lead : follow),
      right: pose.right * (pose.right >= pose.left ? lead : follow),
      nod: pose.nod * head, roll: pose.roll * head, turn: pose.turn * head,
    };
  };
}
