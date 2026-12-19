/**
 * Who made 2Dope, shown in the manual's About section and on the projects screen. One place, so
 * every mention says the same thing. Every "Professor T" links to the developer's website.
 */
export const DEVELOPER_NAME = 'Professor T';
export const DEVELOPER_URL = 'https://dustooned.com';

/** The public accessibility statement and conformance report (public/ada), for colleges' IT and disability services. */
export const ADA_TEXT = '2dope.xyz/ada';
export const ADA_URL = 'https://2dope.xyz/ada/';

/** What is stored, where, and how to erase it (public/privacy), in plain words for students. */
export const PRIVACY_TEXT = '2dope.xyz/privacy';
export const PRIVACY_URL = 'https://2dope.xyz/privacy/';

export const COMMUNITY_LINE = 'Built for the community';

export const ABOUT_TEXT: readonly string[] = [
  `2Dope was designed, programmed and developed by ${DEVELOPER_NAME}.`,
  `${COMMUNITY_LINE}. It is tested and updated regularly so that everyone has open access to creative software: drawing, animation, storyboarding, motion and sound in the browser, with nothing to install or buy.`,
  'Your projects stay on your own device. Use Share and Download to keep copies or hand in work.',
  `Student privacy, and how to erase your work from a shared computer: ${PRIVACY_TEXT}.`,
  `Accessibility statement and conformance report (VPAT) for schools and colleges: ${ADA_TEXT}.`,
];

/** A link to the developer's website, opening in a new tab. */
export function developerLink(className = ''): HTMLAnchorElement {
  const a = document.createElement('a');
  a.href = DEVELOPER_URL; a.target = '_blank'; a.rel = 'noopener noreferrer';
  a.textContent = DEVELOPER_NAME; a.title = `${DEVELOPER_NAME}'s website (opens in a new tab)`;
  if (className) a.className = className;
  return a;
}

/** A link to the public accessibility page, opening in a new tab. */
export function adaLink(text = ADA_TEXT): HTMLAnchorElement {
  const a = document.createElement('a');
  a.href = ADA_URL; a.target = '_blank'; a.rel = 'noopener noreferrer';
  a.textContent = text; a.title = 'Accessibility statement and conformance report (opens in a new tab)';
  return a;
}

/** A link to the student privacy page, opening in a new tab. */
export function privacyLink(text = PRIVACY_TEXT): HTMLAnchorElement {
  const a = document.createElement('a');
  a.href = PRIVACY_URL; a.target = '_blank'; a.rel = 'noopener noreferrer';
  a.textContent = text; a.title = 'What 2Dope saves and how to erase it (opens in a new tab)';
  return a;
}

/** Text with every mention of the developer, and of the accessibility and privacy pages, as a link. */
export function withDeveloperLinks(text: string): (string | HTMLAnchorElement)[] {
  const links: [string, () => HTMLAnchorElement][] = [[ADA_TEXT, () => adaLink()], [PRIVACY_TEXT, () => privacyLink()], [DEVELOPER_NAME, () => developerLink()]];
  let out: (string | HTMLAnchorElement)[] = [text];
  for (const [phrase, link] of links) {
    out = out.flatMap((part) => (typeof part !== 'string' ? [part]
      : part.split(phrase).flatMap((p, i) => (i ? [link(), p] : [p])).filter((p) => p !== '')));
  }
  return out;
}
