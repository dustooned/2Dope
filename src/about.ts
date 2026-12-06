/**
 * Who made 2Dope, shown in the manual's About section and on the projects screen. One place, so
 * every mention says the same thing. Every "Professor T" links to the developer's website.
 */
export const DEVELOPER_NAME = 'Professor T';
export const DEVELOPER_URL = 'https://dustooned.com';

export const COMMUNITY_LINE = 'Built for the community';

export const ABOUT_TEXT: readonly string[] = [
  `2Dope was designed, programmed and developed by ${DEVELOPER_NAME}.`,
  `${COMMUNITY_LINE}. It is tested and updated regularly so that everyone has open access to creative software: drawing, animation, storyboarding, motion and sound in the browser, with nothing to install or buy.`,
  'Your projects stay on your own device. Use Share and Download to keep copies or hand in work.',
];

/** A link to the developer's website, opening in a new tab. */
export function developerLink(className = ''): HTMLAnchorElement {
  const a = document.createElement('a');
  a.href = DEVELOPER_URL; a.target = '_blank'; a.rel = 'noopener noreferrer';
  a.textContent = DEVELOPER_NAME; a.title = `${DEVELOPER_NAME}'s website (opens in a new tab)`;
  if (className) a.className = className;
  return a;
}

/** Text with every mention of the developer as a link to their website. */
export function withDeveloperLinks(text: string): (string | HTMLAnchorElement)[] {
  const parts = text.split(DEVELOPER_NAME), out: (string | HTMLAnchorElement)[] = [];
  parts.forEach((p, i) => { if (p) out.push(p); if (i < parts.length - 1) out.push(developerLink()); });
  return out;
}
