function plural(n, forms) {
  const a = Math.abs(n), last = a % 10, lastTwo = a % 100;
  if (!Number.isInteger(a)) return forms[1];
  return last === 1 && lastTwo !== 11 ? forms[0] : last >= 2 && last <= 4 && !(lastTwo >= 12 && lastTwo <= 14) ? forms[1] : forms[2];
}
const countLabel = (n, forms) => n + " " + plural(n, forms);
const publicationForms = ["публикация", "публикации", "публикаций"];

export { plural as a, countLabel as c, publicationForms as p };
