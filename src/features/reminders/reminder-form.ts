import type { ReminderLimits, ReminderSettings, SavedReminderSettings } from './api';

/** Heures proposées, par quart d'heure : le service contrôle à ce rythme. */
export function sendTimes({ from, to }: ReminderLimits['sendAt']): string[] {
  const toMinutes = (time: string) => {
    const [hour, minute] = time.split(':').map(Number);
    return hour * 60 + minute;
  };
  const times: string[] = [];
  for (let m = toMinutes(from); m <= toMinutes(to); m += 15) {
    times.push(`${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`);
  }
  return times;
}

/** Jours saisis : entiers dans les limites, sans doublon, dans l'ordre. */
export function parseSteps(values: string[], { minDay, maxDay }: ReminderLimits['steps']): number[] {
  const days = values.map((value) => Number(value.trim()));
  return [...new Set(days)]
    .filter((day) => Number.isInteger(day) && day >= minDay && day <= maxDay)
    .sort((a, b) => a - b);
}

/** Partie modifiable des réglages, sans la date ni l'auteur. */
export function toDraft({ fuel, daily }: SavedReminderSettings): ReminderSettings {
  return structuredClone({ fuel, daily });
}

/** Première saisie manquante, ou `null`. Le serveur refait tous les contrôles. */
export function draftError({ fuel, daily }: ReminderSettings): string | null {
  if (fuel.steps.length === 0) return 'Ajoutez au moins un jour de rappel.';
  const texts = [...Object.values(fuel.messages), ...Object.values(daily)];
  if (texts.some(({ title, body }) => !title.trim() || !body.trim())) {
    return 'Chaque message doit avoir un titre et un texte.';
  }
  return null;
}

export const FIRST_NAME = '{{prenom}}';

/** Texte tel qu'un chauffeur prénommé `name` le recevra. */
export function fillName(text: string, name = 'Awa'): string {
  return text.split(FIRST_NAME).join(name);
}

/** Insère la variable prénom à la place de la sélection, sans dépasser `max`. */
export function insertName(text: string, start: number, end: number, max: number): string {
  const next = text.slice(0, start) + FIRST_NAME + text.slice(end);
  return next.length <= max ? next : text;
}

/** Ajoute un jour ; liste inchangée si le jour est refusé ou la limite atteinte. */
export function addStep(steps: number[], day: string, limits: ReminderLimits['steps']): number[] {
  if (steps.length >= limits.maxCount) return steps;
  const next = parseSteps([...steps.map(String), day], limits);
  return next.length > steps.length ? next : steps;
}

/** « 3, 7 et 14 » */
function listDays(days: number[]): string {
  if (days.length < 2) return days.join('');
  return `${days.slice(0, -1).join(', ')} et ${days.at(-1)}`;
}

export function fuelSummary({ steps, sendAt }: ReminderSettings['fuel']): string {
  if (steps.length === 0) return 'Aucun jour choisi.';
  const unit = steps.length === 1 && steps[0] === 1 ? 'jour' : 'jours';
  return `À ${sendAt}, après ${listDays(steps)} ${unit} sans plein.`;
}
