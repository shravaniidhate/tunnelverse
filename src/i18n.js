/**
 * Internationalisation helper backed by data/i18n.json (editable).
 */
let dictionaries = { en: {} };

export function setI18nData(data) {
  if (data && typeof data === 'object') {
    dictionaries = data;
  }
}

export function getI18nData() {
  return dictionaries;
}

export function t(key, vars = {}, lang = 'en') {
  const dict = dictionaries[lang] ?? dictionaries.en ?? {};
  const template = dict[key] ?? key;
  return String(template).replace(/\{(\w+)\}/g, (_, k) => (vars[k] !== undefined ? vars[k] : `{${k}}`));
}
