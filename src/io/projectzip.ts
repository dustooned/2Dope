/**
 * Reading project files for import: a single `.2dope` (a ZIP with `project.json`), a bare
 * `project.json`, or an ordinary ZIP that holds several `.2dope` files (a class's hand-ins, a
 * backup folder zipped by the OS). Pure: no storage, no UI.
 */
import { assetsOf } from './persist';
import { parseProjectFile, SchemaError, type ProjectFile } from './schema';
import { BlobReader, BlobWriter, TextWriter, Uint8ArrayReader, ZipReader, ZipWriter, type Entry, type FileEntry } from '@zip.js/zip.js';
import { readZip } from './zip';

export interface ParsedProject { file: ProjectFile; assets: Map<string, Uint8Array> }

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

/** A `.2dope` inside a zip, read only when asked for. */
export interface ZipProject { name: string; blob(): Promise<Blob> }

const zipOptions = { useWebWorkers: false } as const;

async function startsAsZip(blob: Blob): Promise<boolean> {
  return isZip(new Uint8Array(await blob.slice(0, 4).arrayBuffer()));
}

/**
 * What a picked file holds: one project (a .2dope, or a project.json), or — an ordinary zip — the
 * `.2dope` files inside it. Only the zip's directory is read here, never the whole file, so a zip of
 * a class's projects does not have to fit in memory at once.
 */
export async function inspectImport(file: Blob): Promise<{ kind: 'project' } | { kind: 'zip'; found: ZipProject[]; unreadable: string[] }> {
  if (!(await startsAsZip(file))) return { kind: 'project' };
  const entries = await new ZipReader(new BlobReader(file), zipOptions).getEntries();
  if (entries.some((e) => e.filename === 'project.json')) return { kind: 'project' };
  return { kind: 'zip', ...(await projectsIn(entries, NESTED_ZIP_DEPTH, '')) };
}

/**
 * Every `.2dope` among a zip's entries, sorted by path. Zips inside it are opened too (one level),
 * their projects named `outer.zip/inner.2dope`. A nested zip that cannot be read is reported in
 * `unreadable` rather than failing the rest.
 */
async function projectsIn(entries: Entry[], depth: number, prefix: string): Promise<{ found: ZipProject[]; unreadable: string[] }> {
  const found: ZipProject[] = [];
  const unreadable: string[] = [];
  const files = entries.filter((e): e is FileEntry => !e.directory && !isClutter(e.filename)).sort((a, b) => a.filename.localeCompare(b.filename, undefined, { numeric: true }));
  for (const entry of files) {
    const path = entry.filename;
    if (/\.2dope$/i.test(path)) found.push({ name: prefix + path, blob: () => entry.getData(new BlobWriter()) });
    else if (depth > 0 && /\.zip$/i.test(path)) {
      try {
        const inner = await new ZipReader(new BlobReader(await entry.getData(new BlobWriter())), zipOptions).getEntries();
        const more = await projectsIn(inner, depth - 1, `${prefix}${path}/`);
        found.push(...more.found);
        unreadable.push(...more.unreadable);
      } catch {
        unreadable.push(prefix + path);
      }
    }
  }
  return { found, unreadable };
}

/** Just the project.json of a .2dope (or a bare project.json), without reading its pictures. */
export async function readProjectHeader(blob: Blob): Promise<ProjectFile> {
  if (!(await startsAsZip(blob))) return parseProjectFile(await blob.text());
  const entries = await new ZipReader(new BlobReader(blob), zipOptions).getEntries();
  const json = entries.find((e): e is FileEntry => e.filename === 'project.json' && !e.directory);
  if (!json) throw new SchemaError('this zip has no project.json, so it is not a 2Dope project');
  return parseProjectFile(await json.getData(new TextWriter()));
}

/**
 * One zip of .2dope files, added one at a time so only one project is in memory while it is
 * packed. The .2dope files are stored, not compressed again (their pictures are PNGs already).
 */
export async function zipProjects(next: AsyncIterable<{ name: string; data: Uint8Array }>): Promise<{ blob: Blob; count: number }> {
  const writer = new ZipWriter(new BlobWriter('application/zip'), { ...zipOptions, level: 0 });
  let count = 0;
  for await (const p of next) {
    await writer.add(p.name, new Uint8ArrayReader(p.data), { level: 0 });
    count++;
  }
  return { blob: await writer.close(), count };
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
