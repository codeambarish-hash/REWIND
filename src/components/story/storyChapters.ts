import type { SlabIndex } from '../../scene/cubeMath';

export interface StoryChapterMeta {
  index: number;
  code: string;
  id: string;
  title: string;
  shortLabel: string;
  layer: SlabIndex | null;
  cubeLayerLabel: string | null;
}

export const STORY_CHAPTERS: readonly StoryChapterMeta[] = [
  {
    index: 0,
    code: '01',
    id: 'story-scene-beginning',
    title: 'The Beginning',
    shortLabel: 'Beginning',
    layer: null,
    cubeLayerLabel: null,
  },
  {
    index: 1,
    code: '02',
    id: 'story-scene-coding-year',
    title: 'Your Coding Year',
    shortLabel: 'Coding Year',
    layer: 2,
    cubeLayerLabel: 'Layer 1',
  },
  {
    index: 2,
    code: '03',
    id: 'story-scene-consistency',
    title: 'Consistency',
    shortLabel: 'Consistency',
    layer: 2,
    cubeLayerLabel: 'Layer 1',
  },
  {
    index: 3,
    code: '04',
    id: 'story-scene-pull-requests',
    title: 'Pull Request Journey',
    shortLabel: 'Pull Requests',
    layer: 1,
    cubeLayerLabel: 'Layer 2',
  },
  {
    index: 4,
    code: '05',
    id: 'story-scene-issues',
    title: 'Issue Explorer',
    shortLabel: 'Issues',
    layer: 0,
    cubeLayerLabel: 'Layer 3',
  },
  {
    index: 5,
    code: '06',
    id: 'story-scene-repositories',
    title: 'Repository Journey',
    shortLabel: 'Repositories',
    layer: 0,
    cubeLayerLabel: 'Layer 3',
  },
  {
    index: 6,
    code: '07',
    id: 'story-scene-personality',
    title: 'Your Coding Personality',
    shortLabel: 'Personality',
    layer: null,
    cubeLayerLabel: null,
  },
  {
    index: 7,
    code: '08',
    id: 'story-scene-final-reveal',
    title: 'The Final Reveal',
    shortLabel: 'Final Reveal',
    layer: null,
    cubeLayerLabel: null,
  },
] as const;

export const TOTAL_STORY_CHAPTERS = STORY_CHAPTERS.length;
