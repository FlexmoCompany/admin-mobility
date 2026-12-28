import { describe, expect, it } from 'vitest';

import type { ReminderSettings } from '../src/features/reminders/api';
import {
  addStep,
  draftError,
  fillName,
  fuelSummary,
  insertName,
  parseSteps,
  sendDuration,
  sendTimes,
} from '../src/features/reminders/reminder-form';

const text = { title: 'Titre', body: 'Texte' };
const settings = (): ReminderSettings => ({
  pace: { perMinute: 120 },
  fuel: {
    enabled: false,
    steps: [3, 7],
    sendAt: '10:00',
    minBalance: 1000,
    staleAfterHours: 48,
    messages: { firstRecharge: { ...text }, refuel: { ...text }, recharge: { ...text } },
  },
  daily: {
    opening: { enabled: true, sendAt: '08:00', ...text },
    closing: { enabled: true, sendAt: '16:30', ...text },
  },
});

describe('saisie des rappels', () => {
  it('propose les heures par quart d’heure, bornes comprises', () => {
    const times = sendTimes({ from: '07:00', to: '20:00' });
    expect(times.slice(0, 3)).toEqual(['07:00', '07:15', '07:30']);
    expect(times.at(-1)).toBe('20:00');
    expect(times).toHaveLength(53);
  });

  it('garde les jours valides, sans doublon, dans l’ordre', () => {
    const limits = { maxCount: 6, minDay: 1, maxDay: 60 };
    expect(parseSteps(['14', ' 3 ', '3', '0', '61', '2.5', 'abc', ''], limits)).toEqual([3, 14]);
  });

  it('signale une saisie incomplète', () => {
    expect(draftError(settings())).toBeNull();
    const noStep = settings();
    noStep.fuel.steps = [];
    expect(draftError(noStep)).toMatch(/jour/);
    const noPace = settings();
    noPace.pace.perMinute = 0;
    expect(draftError(noPace)).toMatch(/rythme/);
    const noText = settings();
    noText.daily.closing.body = '  ';
    expect(draftError(noText)).toMatch(/titre et un texte/);
  });

  it('résume le rappel en une phrase', () => {
    expect(fuelSummary(settings().fuel)).toBe('À 10:00, après 3 et 7 jours sans plein.');
    expect(fuelSummary({ ...settings().fuel, steps: [3, 7, 14] })).toBe('À 10:00, après 3, 7 et 14 jours sans plein.');
    expect(fuelSummary({ ...settings().fuel, steps: [1] })).toBe('À 10:00, après 1 jour sans plein.');
    expect(fuelSummary({ ...settings().fuel, steps: [] })).toBe('Aucun jour choisi.');
  });

  it('montre et insère le prénom sans dépasser la limite', () => {
    expect(fillName('Bonjour {{prenom}}, {{prenom}} !')).toBe('Bonjour Awa, Awa !');
    expect(insertName('Salut toi', 6, 9, 300)).toBe('Salut {{prenom}}');
    expect(insertName('Salut', 5, 5, 10)).toBe('Salut');
  });

  it('ajoute un jour seulement s’il est valide, nouveau et sous la limite', () => {
    const limits = { maxCount: 3, minDay: 1, maxDay: 60 };
    const steps = [3, 7];
    expect(addStep(steps, '5', limits)).toEqual([3, 5, 7]);
    for (const day of ['3', '0', '61', '2.5', '']) expect(addStep(steps, day, limits)).toBe(steps);
    const full = [3, 7, 14];
    expect(addStep(full, '21', limits)).toBe(full);
  });

  it('estime la durée d’un envoi', () => {
    expect(sendDuration(0, 120)).toBe('une minute au plus');
    expect(sendDuration(3000, 120)).toBe('environ 25 minutes');
    expect(sendDuration(3001, 120)).toBe('environ 26 minutes');
    expect(sendDuration(7200, 120)).toBe('environ 1 h');
    expect(sendDuration(7800, 120)).toBe('environ 1 h 05');
  });
});
