import type { CharacterId } from '../core/types';

export interface StoryDialogueLine {
  readonly speaker: string;
  readonly portrait?: string;
  readonly text: string;
}
export interface StoryEventTrigger {
  readonly kind: 'biome_boss_clear';
  readonly biomeIndex: number;
}
export interface StoryEventDefinition {
  readonly id: string;
  readonly trigger: StoryEventTrigger;
  readonly title: string;
  readonly lines: readonly StoryDialogueLine[];
  readonly unlockCharacterId: CharacterId;
  readonly rewardShards?: number;
  readonly rewardGold?: number;
}

export const STORY_EVENTS: readonly StoryEventDefinition[] = [
  {
    id: 'meet-veilstrider-b1', trigger: { kind: 'biome_boss_clear', biomeIndex: 1 }, title: 'A Blade Between the Roots', unlockCharacterId: 'veilstrider', rewardShards: 15,
    lines: [
      { speaker: 'A Voice in the Veil', text: 'The Warden is still. Yet another presence has watched your passage through the roots.' },
      { speaker: 'Veilstrider', portrait: '/assets/characters/veilstrider.webp', text: 'You broke the seal without asking what it guarded. That takes either courage or a spectacular lack of sense.' },
      { speaker: 'Veilstrider', portrait: '/assets/characters/veilstrider.webp', text: 'I have been hunting the same darkness. Let us see whether our paths are sharper together.' },
    ],
  },
  {
    id: 'rescue-thornweaver-b2', trigger: { kind: 'biome_boss_clear', biomeIndex: 2 }, title: 'The Briar Remembers', unlockCharacterId: 'thornweaver', rewardShards: 20,
    lines: [
      { speaker: 'Thornweaver', portrait: '/assets/characters/thornweaver.webp', text: 'The iron has quieted, but its roots still burn beneath the stone.' },
      { speaker: 'Thornweaver', portrait: '/assets/characters/thornweaver.webp', text: 'I kept the old growth alive while the forge consumed everything around it.' },
      { speaker: 'Thornweaver', portrait: '/assets/characters/thornweaver.webp', text: 'Take this seed. Where the Veil has wounded the world, I can make it answer.' },
    ],
  },
  {
    id: 'awaken-hollow-heir-b3', trigger: { kind: 'biome_boss_clear', biomeIndex: 3 }, title: 'The Heir Beneath the Bell', unlockCharacterId: 'hollow-heir', rewardShards: 30,
    lines: [
      { speaker: 'The Bell Below', text: 'One toll for the living. One toll for the lost. And one for the name that was taken.' },
      { speaker: 'The Hollow Heir', portrait: '/assets/characters/hollow-heir.webp', text: 'I remember the sound. I remember the hands that sealed me inside it.' },
      { speaker: 'The Hollow Heir', portrait: '/assets/characters/hollow-heir.webp', text: 'Do not mistake my silence for obedience. I will walk with you until the Veil gives back what it stole.' },
    ],
  },
];

export function getStoryEvent(id: string): StoryEventDefinition | undefined {
  return STORY_EVENTS.find((event) => event.id === id);
}
export function getStoryEventForBiomeBoss(biomeIndex: number): StoryEventDefinition | undefined {
  return STORY_EVENTS.find((event) => event.trigger.kind === 'biome_boss_clear' && event.trigger.biomeIndex === biomeIndex);
}
