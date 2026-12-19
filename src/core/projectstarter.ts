/** Starting points only: these never restrict tools or output formats. */
export type ProjectPurpose = 'draw' | 'game' | 'animation' | 'learn' | 'motion' | 'comic' | 'board';
export type StartWorkspace = 'draw' | 'animate' | 'motion' | 'board';
export type ExportKind = 'video' | 'animatic' | 'gif' | 'apng' | 'frames' | 'sprite' | 'picture' | 'board' | 'blender' | 'backup';
export const PURPOSES: { id: ProjectPurpose; label: string; hint: string }[] = [
  { id: 'draw', label: 'Draw & Paint', hint: 'Illustrations, backgrounds and standalone artwork.' },
  { id: 'game', label: 'Game Assets', hint: 'Painted or pixel artwork, characters, props and effects.' },
  { id: 'animation', label: 'Animation', hint: 'Frame-by-frame drawings and animated scenes.' },
  { id: 'learn', label: 'Learn Animation', hint: 'Short exercises, one principle each: see it, try it, check it. Each comes with a brief, a checklist and, where it helps, a guide layer.' },
  { id: 'motion', label: 'Motion & Titles', hint: 'Moving layers, titles and transparent overlays.' },
  { id: 'comic', label: 'Motion Comics', hint: 'Animated artwork, captions, camera moves and sound.' },
  { id: 'board', label: 'Storyboard', hint: 'Plan shots and assemble an animatic.' },
];
export interface ProjectStarter {
  id: string; purpose: ProjectPurpose; label: string; hint: string;
  width: number; height: number; fps: number; seconds: number;
  workspace: StartWorkspace; background: string | null;
}
export const ASSIGNMENT_FPS = 24;
export const STARTERS: ProjectStarter[] = [
  { id: 'illustration', purpose: 'draw', label: 'Illustration', hint: 'A square canvas for finished artwork.', width: 1080, height: 1080, fps: 12, seconds: 0, workspace: 'draw', background: '#ffffff' },
  { id: 'empty', purpose: 'draw', label: 'Empty', hint: 'A blank canvas. No guides or assignment content.', width: 1080, height: 1080, fps: 12, seconds: 0, workspace: 'draw', background: '#ffffff' },
  { id: 'character-model-sheet', purpose: 'draw', label: 'Character Model Sheet', hint: 'Main pose, expressions, details, colour palette and character notes. Includes a sample assignment checklist.', width: 1920, height: 1080, fps: ASSIGNMENT_FPS, seconds: 0, workspace: 'draw', background: '#ffffff' },
  { id: 'concept-art-board', purpose: 'draw', label: 'Concept Art Board', hint: 'Chosen concept, silhouettes, colour studies, references and material notes.', width: 1920, height: 1080, fps: 12, seconds: 0, workspace: 'draw', background: '#ffffff' },
  { id: 'character-turnaround', purpose: 'draw', label: 'Character Turnaround', hint: 'Front, three-quarter, side and back with shared alignment guides.', width: 1920, height: 1080, fps: 12, seconds: 0, workspace: 'draw', background: '#ffffff' },
  { id: 'animation-background', purpose: 'draw', label: 'Animation Background', hint: 'Camera frame, perspective guides and three paint layers.', width: 1920, height: 1080, fps: 12, seconds: 0, workspace: 'draw', background: '#ffffff' },
  { id: 'background', purpose: 'draw', label: 'Background', hint: 'A wide canvas for a scene or environment.', width: 1920, height: 1080, fps: 12, seconds: 0, workspace: 'draw', background: '#ffffff' },
  { id: 'cutout', purpose: 'draw', label: 'Character or prop', hint: 'Transparent art to place in another project.', width: 1024, height: 1024, fps: 12, seconds: 0, workspace: 'draw', background: null },
  { id: 'sprite', purpose: 'game', label: 'Animated character', hint: 'A transparent 256 px canvas; painted or pixel art.', width: 256, height: 256, fps: 12, seconds: 1, workspace: 'animate', background: null },
  { id: 'pixel-sprite', purpose: 'game', label: 'Small sprite', hint: '64 px art; no effects or palette restrictions are applied.', width: 64, height: 64, fps: 12, seconds: 1, workspace: 'animate', background: null },
  { id: 'game-prop', purpose: 'game', label: 'Prop or UI element', hint: 'A single transparent image for a game.', width: 512, height: 512, fps: 12, seconds: 0, workspace: 'draw', background: null },
  { id: 'game-background', purpose: 'game', label: 'Game background', hint: 'Wide artwork for a scene or parallax layers.', width: 1920, height: 1080, fps: 12, seconds: 0, workspace: 'draw', background: null },
  { id: 'game-effect', purpose: 'game', label: 'Animated effect', hint: 'A short transparent effect to animate in Motion.', width: 256, height: 256, fps: 24, seconds: 1, workspace: 'motion', background: null },
  { id: 'flipbook', purpose: 'animation', label: 'Flipbook', hint: 'Start with one drawing and grow the timing as you draw.', width: 1280, height: 720, fps: 12, seconds: 0, workspace: 'animate', background: '#ffffff' },
  { id: 'scene', purpose: 'animation', label: 'Animated scene', hint: 'A five-second shot with room for sound and layers.', width: 1920, height: 1080, fps: 24, seconds: 5, workspace: 'animate', background: '#ffffff' },
  { id: 'loop', purpose: 'animation', label: 'Square loop', hint: 'A two-second square animation.', width: 1080, height: 1080, fps: 12, seconds: 2, workspace: 'animate', background: null },
  { id: 'bouncing-ball', purpose: 'learn', label: 'Bouncing Ball', hint: 'Weight, squash and stretch: a 12-drawing bounce to a stop.', width: 1280, height: 720, fps: ASSIGNMENT_FPS, seconds: 0, workspace: 'animate', background: '#ffffff' },
  { id: 'learn-hit-the-beat', purpose: 'learn', label: 'Hit the Beat', hint: 'Timing to sound: mark the hits in a sound, then land your animation on them.', width: 1280, height: 720, fps: ASSIGNMENT_FPS, seconds: 5, workspace: 'animate', background: '#ffffff' },
  { id: 'learn-key-poses', purpose: 'learn', label: 'Key Poses First', hint: 'Pose to pose: keys, then breakdowns, then in-betweens, checked with a keys-only pose test.', width: 1280, height: 720, fps: ASSIGNMENT_FPS, seconds: 0, workspace: 'animate', background: '#ffffff' },
  { id: 'learn-slow-in-out', purpose: 'learn', label: 'Slow In and Slow Out', hint: 'Spacing: a chart shows where drawings bunch up near the keys.', width: 1280, height: 720, fps: ASSIGNMENT_FPS, seconds: 0, workspace: 'animate', background: '#ffffff' },
  { id: 'learn-arcs', purpose: 'learn', label: 'Follow the Arc', hint: 'A pendulum swing on an arc guide, slowing at both ends.', width: 1280, height: 720, fps: ASSIGNMENT_FPS, seconds: 0, workspace: 'animate', background: '#ffffff' },
  { id: 'learn-anticipation', purpose: 'learn', label: 'Anticipation and Follow-Through', hint: 'Wind up before the action, then overshoot and settle after it.', width: 1280, height: 720, fps: ASSIGNMENT_FPS, seconds: 0, workspace: 'animate', background: '#ffffff' },
  { id: 'learn-walk-cycle', purpose: 'learn', label: 'Walk Cycle', hint: 'Contact, down, passing and up on a looping guide at 24 fps.', width: 1280, height: 720, fps: ASSIGNMENT_FPS, seconds: 0, workspace: 'animate', background: '#ffffff' },
  { id: 'learn-staging', purpose: 'learn', label: 'Stage the Shot', hint: 'Focal point, silhouette and depth in one layout.', width: 1280, height: 720, fps: ASSIGNMENT_FPS, seconds: 0, workspace: 'draw', background: '#ffffff' },
  { id: 'title', purpose: 'motion', label: 'Title or moving illustration', hint: 'A wide shot ready for layers and keyframes.', width: 1920, height: 1080, fps: 24, seconds: 5, workspace: 'motion', background: '#ffffff' },
  { id: 'overlay', purpose: 'motion', label: 'Transparent overlay', hint: 'Motion graphics to composite over another video.', width: 1920, height: 1080, fps: 30, seconds: 5, workspace: 'motion', background: null },
  { id: 'vertical', purpose: 'motion', label: 'Vertical clip', hint: 'Portrait framing for a phone screen.', width: 1080, height: 1920, fps: 30, seconds: 5, workspace: 'motion', background: '#ffffff' },
  { id: 'comic-panel', purpose: 'comic', label: 'Animated panel', hint: 'A square scene for subtle movement and lettering.', width: 1080, height: 1080, fps: 12, seconds: 5, workspace: 'motion', background: '#ffffff' },
  { id: 'comic-scene', purpose: 'comic', label: 'Narrated scene', hint: 'A wide shot for camera moves, dialogue and sound.', width: 1920, height: 1080, fps: 24, seconds: 10, workspace: 'motion', background: '#ffffff' },
  { id: 'comic-portrait', purpose: 'comic', label: 'Portrait panel', hint: 'A tall animated panel for phone viewing.', width: 1080, height: 1920, fps: 12, seconds: 5, workspace: 'motion', background: '#ffffff' },
  { id: 'storyboard', purpose: 'board', label: 'Wide storyboard', hint: 'Start in Story and add your first panel.', width: 1280, height: 720, fps: 24, seconds: 0, workspace: 'board', background: '#ffffff' },
  { id: 'six-panel-board', purpose: 'board', label: 'Six-Panel Story assignment', hint: 'Sample assignment: tell a short moment in six panels, with a checklist.', width: 1280, height: 720, fps: ASSIGNMENT_FPS, seconds: 0, workspace: 'board', background: '#ffffff' },
  { id: 'portrait-board', purpose: 'board', label: 'Portrait storyboard', hint: 'Plan shots for a vertical animation.', width: 720, height: 1280, fps: 24, seconds: 0, workspace: 'board', background: '#ffffff' },
];
export function readPurpose(value: unknown): ProjectPurpose | undefined {
  return PURPOSES.find(p => p.id === value)?.id;
}
export const PURPOSE_EXPORTS: Record<ProjectPurpose, ExportKind[]> = {
  draw: ['picture', 'frames', 'blender', 'backup'], game: ['sprite', 'picture', 'frames', 'backup'],
  animation: ['video', 'gif', 'apng', 'frames', 'backup'], learn: ['video', 'gif', 'picture', 'frames', 'backup'], motion: ['video', 'frames', 'blender', 'backup'],
  comic: ['video', 'gif', 'apng', 'frames', 'backup'], board: ['board', 'animatic', 'video', 'backup'],
};

/** Destination guides use existing writers; they are not native engine/project converters. */
export const EXPORT_TARGETS: { id: string; label: string; kinds: ExportKind[]; hint: string; url?: string }[] = [
  { id: 'all', label: 'All uses', kinds: [], hint: 'Choose any format below. Each format has its own settings.' },
  { id: 'godot', label: 'Godot · 2D assets', kinds: ['sprite', 'picture', 'frames', 'backup'], hint: 'Import the PNG sheet into SpriteFrames, or use individual PNG frames. Set the grid, FPS and pivot in Godot; the JSON is a 2Dope reference, not a Godot resource.', url: 'https://docs.godotengine.org/en/stable/tutorials/2d/2d_sprite_animation.html' },
  { id: 'unity', label: 'Unity · 2D assets', kinds: ['sprite', 'picture', 'frames', 'backup'], hint: 'Import the PNG as a Sprite, choose Multiple and slice the sheet in Sprite Editor. Set animation timing and pivot in Unity; the JSON is a 2Dope reference.', url: 'https://docs.unity.com/en-us/engine/6000.0/manual/unity2d/sprite/use-editor' },
  { id: 'unreal', label: 'Unreal · Paper 2D', kinds: ['sprite', 'picture', 'frames', 'backup'], hint: 'Import the PNG and extract sprites in Paper 2D. Assemble the Flipbook and set its timing in Unreal; this is not a .paper2dsprites package.', url: 'https://dev.epicgames.com/documentation/en-us/unreal-engine/how-to-import-and-use-paper-2d-sprites-in-unreal-engine' },
  { id: 'games', label: 'Other games & apps · PNG assets', kinds: ['picture', 'sprite', 'frames', 'backup'], hint: 'PNG images and grids for an image importer. Configure slicing, timing and scale in the receiving app; there is no native game project export.' },
  { id: 'editing', label: 'Video editing & compositing', kinds: ['frames', 'video', 'picture', 'backup'], hint: 'PNG frames keep transparency. Unzip, import as an image sequence and match the project FPS. Use MP4 for a rendered movie with sound; layers and keys stay in the .2dope file.', url: 'https://helpx.adobe.com/after-effects/desktop/import-files/import-still-images/preparing-importing-still-images.html' },
  { id: 'web', label: 'Web, social & motion comics', kinds: ['video', 'gif', 'apng', 'picture', 'backup'], hint: 'Video carries sound; GIF and animated PNG are silent. Check the destination’s accepted formats and upload limits. This exports a rendered animation, not an interactive reader.' },
  { id: 'story', label: 'Storyboard & animatic review', kinds: ['board', 'animatic', 'video', 'backup'], hint: 'Use Storyboard for PDF sheets or panel images and Animatic for timed board playback with sound. Add panels in Story first.' },
  { id: 'blender', label: 'Blender · editable scene', kinds: ['blender', 'frames', 'picture', 'backup'], hint: 'The Blender ZIP includes the importer and image planes with supported camera/layer animation. Review its export checklist for baked or omitted features.' },
];
