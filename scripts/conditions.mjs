/** Refait les pages des conditions d'utilisation du site à partir de `src/data/terms.ts`. */
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { TERMS } from '../src/data/terms.ts';

const PAGES = {
  fr: { file: 'conditions.html', url: 'https://amigains.com/conditions.html', root: '', home: 'index.html', privacy: 'confidentialite.html', privacyName: 'Politique de confidentialité', legal: 'mentions-legales.html', legalName: 'Mentions légales' },
  en: { file: 'en/terms.html', url: 'https://amigains.com/en/terms.html', root: '../', home: 'index.html', privacy: 'privacy.html', privacyName: 'Privacy policy', legal: 'legal-notice.html', legalName: 'Legal notice' },
};
/** Espaces insécables devant la ponctuation haute, comme sur le reste du site en français. */
const html = (s) => s.replace(/ (?=[;:?!»])/g, '\u00a0').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/contact@amigains\.com/g, '<a href="mailto:contact@amigains.com">contact@amigains.com</a>');

for (const lang of ['fr', 'en']) {
  const p = PAGES[lang];
  const t = TERMS[lang];
  const languages = lang === 'fr'
    ? '<span aria-current="true">FR</span><a href="en/terms.html" hreflang="en" lang="en" aria-label="English">EN</a>'
    : '<a href="../conditions.html" hreflang="fr" lang="fr" aria-label="Français">FR</a><span aria-current="true">EN</span>';
  writeFileSync(join(import.meta.dirname, '../site', p.file), `<!DOCTYPE html>
<html lang="${lang}">
<head>
<meta charset="utf-8">
<script src="${p.root}https.js"></script>
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${html(t.title)} | Amigains</title>
<link rel="canonical" href="${p.url}">
<link rel="alternate" hreflang="fr" href="${PAGES.fr.url}">
<link rel="alternate" hreflang="en" href="${PAGES.en.url}">
<link rel="alternate" hreflang="x-default" href="${PAGES.en.url}">
<link rel="icon" href="${p.root}img/icone.svg" type="image/svg+xml">
<link rel="stylesheet" href="${p.root}style.css">
</head>
<body>
<p class="logo"><a href="${p.home}"><img src="${p.root}img/icone.svg" alt="" width="40" height="40"> Amigains</a><span class="langues">${languages}</span></p>
<main>
<h1>${html(t.title)}</h1>
<p>${html(t.updated)}</p>
<p>${html(t.intro)}</p>
${t.sections.map((s) => [
    `<h2>${html(s.title)}</h2>`, ...s.text.map((x) => `<p>${html(x)}</p>`),
    ...(s.list ? ['<ul>', ...s.list.map((x) => `  <li>${html(x)}</li>`), '</ul>'] : []),
  ].join('\n')).join('\n')}
<p><a href="${p.privacy}">${p.privacyName}</a><br><a href="${p.legal}">${p.legalName}</a></p>
</main>
</body>
</html>
`);
}
