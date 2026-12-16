import dayjs from 'dayjs';

/**
 * Saisie clavier des champs date en français (JJ/MM/AAAA).
 * Le parseur par défaut lit « 05/12/2026 » comme le 12 mai : on le remplace.
 */
export const parseFrDate = (value: string): Date | null => {
  const match = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(value.trim());
  if (!match) return null;
  const [, day, month, year] = match;
  const date = new Date(Number(year), Number(month) - 1, Number(day));
  // Refuse les dates qui débordent (31/02 devient le 3 mars).
  return date.getDate() === Number(day) ? date : null;
};

/**
 * Valeur d'un champ date ramenée à « AAAA-MM-JJ ». Le parseur de saisie peut
 * renvoyer un Date : on le formate ici pour que l'état reste une chaîne.
 */
export const toIsoDay = (value: string | Date | null | undefined): string => {
  if (!value) return '';
  if (typeof value === 'string') return value.slice(0, 10);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${value.getFullYear()}-${pad(value.getMonth() + 1)}-${pad(value.getDate())}`;
};

/** « AAAA-MM-JJ HH:mm:ss » pour le sélecteur date-heure ; accepte aussi un Date saisi. */
export const toIsoDateTime = (value: string | Date | null | undefined): string => {
  if (!value) return '';
  if (typeof value === 'string') return value;
  return dayjs(value).format('YYYY-MM-DD HH:mm:ss');
};
