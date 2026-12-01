/**
 * Reading project files for import: a single `.2dope` (a ZIP with `project.json`), a bare
 * `project.json`, or an ordinary ZIP that holds several `.2dope` files (a class's hand-ins, a
 * backup folder zipped by the OS). Pure: no storage, no UI.
 */
import { assetsOf } from './persist';
import { parseProjectFile, SchemaError, type ProjectFile } from './schema';
import { readZip } from './zip';

export interface ParsedProject { file: ProjectFile; assets: Map<string, Uint8Array> }
export interface FoundProject { name: string; data: Uint8Array }

/** Nested zips are opened this many levels deep (a zip of hand-in zips, each holding a .2dope). */
const NESTED_ZIP_DEPTH = 1;

export function isZip(buf: Uint8Array): boolean {
  return buf.length >= 4 && buf[0] === 0x50 && buf[1] === 0x4b;
}

/** A project from its archive entries: `project.json` plus the assets it names (missing ones are left out). */
export function projectFromZip(zip: Map<string, Uint8Array>): ParsedProject {
  const json = zip.get('project.json');
  if (!json) throw new SchemaError('this zip has no project.json, so it is not a 2Dope project');
  const file = parseProjectFile(new TextDecoder().decode(json));
  const assets = new Map<string, Uint8Array>();
  for (const path of assetsOf(file)) {
    const b = zip.get(path);
    if (b) assets.set(path, b);
  }
  return { file, assets };
}

/** An artwork saved from My Assets (also a .2dope), rather than a whole project. */
export function isArtworkFile(file: ProjectFile): boolean {
  return !!file.comps[file.main]?.asset;
}

/** One project from the bytes of a .2dope or a project.json. */
export async function parseProjectBytes(buf: Uint8Array): Promise<ParsedProject> {
  if (isZip(buf)) return projectFromZip(await readZip(buf));
  return { file: parseProjectFile(new TextDecoder().decode(buf)), assets: new Map() };
}

/** Skip the clutter OS zip tools add (macOS resource forks, hidden files). */
function isClutter(path: string): boolean {
  return path.startsWith('__MACOSX/') || path.split('/').some((part) => part.startsWith('.'));
}

/**
 * Every `.2dope` inside an ordinary zip, sorted by path. Zips inside it are opened too (one level),
 * their projects named `outer.zip/inner.2dope`. A nested zip that cannot be read is reported in
 * `unreadable` rather than failing the rest.
 */
export async function findProjectsInZip(zip: Map<string, Uint8Array>, depth = NESTED_ZIP_DEPTH, prefix = ''): Promise<{ found: FoundProject[]; unreadable: string[] }> {
  const found: FoundProject[] = [];
  const unreadable: string[] = [];
  const paths = [...zip.keys()].filter((p) => !isClutter(p)).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  for (const path of paths) {
    const data = zip.get(path)!;
    if (/\.2dope$/i.test(path)) found.push({ name: prefix + path, data });
    else if (depth > 0 && /\.zip$/i.test(path)) {
      try {
        const inner = await findProjectsInZip(await readZip(data), depth - 1, `${prefix}${path}/`);
        found.push(...inner.found);
        unreadable.push(...inner.unreadable);
      } catch {
        unreadable.push(prefix + path);
      }
    }
  }
  return { found, unreadable };
}

/** The last part of an entry path without `.2dope`, for messages. */
export function projectEntryLabel(path: string): string {
  return (path.split('/').pop() ?? path).replace(/\.2dope$/i, '');
}

/** `Ana.2dope`, then `Ana-2.2dope`, … so two projects with the same name both fit in one zip. */
export function uniqueEntryName(name: string, used: Set<string>): string {
  const dot = name.lastIndexOf('.'), base = dot > 0 ? name.slice(0, dot) : name, ext = dot > 0 ? name.slice(dot) : '';
  let out = name;
  for (let n = 2; used.has(out.toLowerCase()); n++) out = `${base}-${n}${ext}`;
  used.add(out.toLowerCase());
  return out;
}

/** A project that was never named takes its file's name, so a class's hand-ins are not all "Untitled". */
export function nameUntitled(file: ProjectFile, label: string): void {
  const clean = label.trim().slice(0, 120);
  if (clean && (!file.name?.trim() || /^untitled$/i.test(file.name.trim()))) file.name = clean;
}
