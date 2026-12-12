// The dev tools' "Story" section (Kit 1a): the story's flags and its triggers as lines.
import { type ConditionContext, evalCondition, flagsRead } from './conditions';
import { settableFlags, type Story } from './story';

/** One flag row: set or clear by button (the flag door). */
export interface StoryDevFlag {
  readonly name: string;
  readonly set: boolean;
}

/** One trigger line: whether its condition holds now and the step it last fired. */
export interface StoryDevTrigger {
  readonly id: string;
  readonly now: boolean;
  readonly text: string;
}

export interface StoryDevView {
  readonly flags: readonly StoryDevFlag[];
  readonly triggers: readonly StoryDevTrigger[];
}

/** Every flag the story names: those it can set and those its conditions read, sorted. */
export function storyFlagNames(story: Story): string[] {
  const names = new Set(settableFlags(story));
  for (const t of story.triggers) for (const f of flagsRead(t.when)) names.add(f);
  return [...names].sort();
}

/**
 * The section's rows: one per flag the story names, one line per trigger in table order
 * ("enter-a: holds · fired at step 120", "got-log: does not hold · never fired").
 */
export function storyDevView(
  story: Story,
  flags: ReadonlySet<string>,
  ctx: ConditionContext,
  lastFired: ReadonlyMap<string, number>,
): StoryDevView {
  return {
    flags: storyFlagNames(story).map((name) => ({ name, set: flags.has(name) })),
    triggers: story.triggers.map((t) => {
      const now = evalCondition(t.when, ctx);
      const step = lastFired.get(t.id);
      const fired = step === undefined ? 'never fired' : `fired at step ${step}`;
      return { id: t.id, now, text: `${t.id}: ${now ? 'holds' : 'does not hold'} · ${fired}` };
    }),
  };
}
