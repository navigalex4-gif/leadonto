import type { ConversationTurn, VisualLesson } from "./live-visuals";

export function conversationOpening(teacher: string, name: string, seed: number, topic?: string) {
  const first = (name ?? "").trim().split(/\s+/)[0] ?? "";
  const known = /^[\p{L}\p{M}’'-]{2,25}$/u.test(first) && !/^(?:admin|user|test|guest|student|learner|anonymous)$/i.test(first);
  const hello = `Hi${known ? " " + first : ""}, I’m ${teacher.replace(/\s+(Ma'am|Sir)$/i, "")}.`;
  if (topic) return hello + " " + topic.replace(/^(?:Hi|Hello|Good morning)[,.!]\s*/i, "");
  const starters = known
    ? ["How’s your day going?", "What’s one thing you enjoyed today?", "What are you looking forward to this week?"]
    : ["What should I call you?", "How’s your day going?", "What would you like to chat about today?"];
  return hello + " " + starters[seed % starters.length];
}

// Starter hints should answer the actual opening question.
export function openingHints(opening: string) {
  if (opening.includes("day going")) return ["It’s going well.", "It’s been a busy day."];
  if (opening.includes("enjoyed today")) return ["I enjoyed my morning walk.", "I had lunch with a friend."];
  if (opening.includes("looking forward")) return ["I’m looking forward to the weekend.", "I have a trip planned."];
  if (opening.includes("chat about")) return ["Let’s talk about my day.", "I want to practise a job interview."];
  return [];
}

export const feedbackOptions = [
  { label: "Got it", message: "I get it now. Let me try one." },
  { label: "Simpler", message: "Can you explain that more simply?" },
  { label: "Another example", message: "Show me another example." },
] as const;

export function feedbackInstruction(answer: string) {
  if (/\b(?:more simply|simpler|too hard|too difficult|confused|don['’]?t understand|do not understand|not helpful)\b|समझ नहीं/i.test(answer))
    return "Stay with the last idea. Explain it in very easy words using one familiar situation. Give a short model line. Leave time for the learner to try it.";
  if (/\b(?:another example|one more example|different example)\b/i.test(answer))
    return "Give one different everyday example of the same idea, using a new setting. Make the action easy to picture.";
  if (/\b(?:i get it now|that helped|got it|much clearer|too easy)\b/i.test(answer))
    return "They understand. Let them use the same idea in one new, short situation. Ask one question without giving away the answer.";
  return "";
}

// Only revisit a recent expression once, and never interrupt a direct request.
export function recallInstruction(history: ConversationTurn[], answer: string) {
  if (/[?？]|\b(?:change|stop|skip|translate|explain|meaning|another example|new topic|help)\b/i.test(answer)) return "";
  const teachers = history.filter(t => t.role === "ai").slice(-3);
  const lesson = teachers[0]?.visual;
  if (teachers.length !== 3 || !lesson?.example || lesson.context) return "";
  const target = lesson.title.toLowerCase();
  if ([...teachers.slice(1).map(t => t.text), answer].some(t => t.toLowerCase().includes(target))) return "";
  return "If it still fits their topic, invite them to recall this earlier expression in one real situation. Give a clue without saying the answer. Expression: " + JSON.stringify(lesson.title);
}

export function explainLesson(lesson: VisualLesson) {
  if (lesson.context) return lesson.meaning;
  const meaning = lesson.meaning.replace(/[.!?]+$/, "");
  const rule = /^(?:you |use |join |offer |describe |on time |explain |try |i will )/i.test(meaning);
  const verb = /^(?:help|agree|arrive|have|start|move|do|compare|connect|deal|stop|stay|get|share|be|travel)\b/i.test(meaning);
  const definition = meaning.charAt(0).toLowerCase() + meaning.slice(1);
  const opening = rule ? meaning : `“${lesson.title}” means ${verb ? "to " : ""}${definition}`;
  return `${opening}.${lesson.example ? " " + lesson.example : ""}`;
}
