import { readStudentUI, type StudentUI, type InterfaceLevel } from './studentprefs';
import { readWorkspaceLayouts, type WorkspaceLayouts } from './workspacelayout';
export const CORNERS = ['top-left', 'top-right', 'bottom-left', 'bottom-right'] as const;
export const BUBBLE_GROUPS = ['tools', 'brushes', 'layers', 'colour', 'playback', 'setup'] as const;
export type BubbleGroup = typeof BUBBLE_GROUPS[number];
export type Corner = typeof CORNERS[number];
export interface ClassicLayout { edge: 'left' | 'right'; width: number; tab: 'layers' | 'brush' | 'xsheet' }
export function readClassicLayout(raw: unknown): ClassicLayout {
 const v=(raw && typeof raw==='object' ? raw : {}) as Partial<ClassicLayout>;
 return {edge:v.edge==='left'?'left':'right',width:typeof v.width==='number'&&Number.isFinite(v.width)?Math.max(240,Math.min(440,Math.round(v.width))):300,tab:v.tab==='brush'||v.tab==='xsheet'?v.tab:'layers'};
}
export interface ProjectInterface { version: 1; classic: ClassicLayout; level: InterfaceLevel; ui: StudentUI; workspaces: WorkspaceLayouts; bubbles: Record<Corner, BubbleGroup> }
export const PROJECT_UI_DEFAULT = '2dope.project-ui.default';
export function readProjectInterface(raw: unknown): ProjectInterface | undefined {
  if (!raw || typeof raw !== 'object' || (raw as ProjectInterface).version !== 1) return undefined;
  const v = raw as ProjectInterface;
  const defaults: BubbleGroup[] = ['tools', 'brushes', 'playback', 'layers'];
  return { version: 1, classic: readClassicLayout(v.classic), level: v.level === 'studio' || v.level === 'clean' || v.level === 'full' ? v.level : 'simple', ui: readStudentUI(v.ui), workspaces: readWorkspaceLayouts(v.workspaces),
    bubbles: Object.fromEntries(CORNERS.map((c,i) => [c, BUBBLE_GROUPS.includes(v.bubbles?.[c]) ? v.bubbles[c] : defaults[i]])) as ProjectInterface['bubbles'] };
}
export function templateInterface(purpose: string): ProjectInterface {
  const setup = readProjectInterface({version:1, level:'clean'})!;
  setup.workspaces.draw.tools = ['brush','eraser','fill','color','layers'];
  setup.workspaces.animate.tools = ['brush','eraser','color','layers','onion','prevdraw','nextdraw','insert','play'];
  setup.workspaces.board.tools = ['brush','eraser','color','panel','play'];
  if (purpose === 'board') setup.bubbles['bottom-left'] = 'playback';
  return setup;
}
