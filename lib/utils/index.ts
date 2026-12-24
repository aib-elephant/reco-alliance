export const getInitials = (name: string) => {
  const words = name.trim().split(/\s+/);
  if (words.length === 1) {
    return words[0].substring(0, 2).toUpperCase();
  }
  return (words[0][0] + words[words.length - 1][0]).toUpperCase();
};

export const avatarPalettes = [
  "bg-indigo-100 text-indigo-700 border-indigo-200",
  "bg-emerald-100 text-emerald-700 border-emerald-200",
  "bg-sky-100 text-sky-700 border-sky-200",
  "bg-amber-100 text-amber-700 border-amber-200",
  "bg-purple-100 text-purple-700 border-purple-200",
  "bg-rose-100 text-rose-700 border-rose-200",
];

export const removeCompanySuffixes = (str: string) => {
  return str
    .replace(/\b(limited|private|ltd|pvt)\b\.?/gi, "")
    .replace(/\s{2,}/g, " ")
    .trim();
};

const endPattern = /(\s+\b(limited|private|ltd|pvt)\b\.?)+\s*$/gi;

export const removeTrailingSuffixes = (str: string) =>
  str.toLowerCase().replace(endPattern, "").trim();
