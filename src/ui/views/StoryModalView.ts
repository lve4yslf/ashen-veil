import type { StoryEventDefinition } from '../../data/storyEvents';

export interface StoryModalElements {
  root: HTMLElement;
  title: HTMLElement;
  portrait: HTMLImageElement;
  speaker: HTMLElement;
  text: HTMLElement;
  progress: HTMLElement;
  next: HTMLButtonElement;
}

/** Small bottom-anchored RPG dialogue view. The caller owns completion and unlock logic. */
export class StoryModalView {
  render(event: StoryEventDefinition, lineIndex: number, elements: StoryModalElements): void {
    const line = event.lines[Math.max(0, Math.min(event.lines.length - 1, lineIndex))];
    if (!line) return;
    elements.title.textContent = event.title;
    elements.speaker.textContent = line.speaker;
    elements.text.textContent = line.text;
    elements.progress.textContent = `${lineIndex + 1} / ${event.lines.length}`;
    elements.next.textContent = lineIndex >= event.lines.length - 1 ? 'COMPLETE · JOIN THE PARTY' : 'CONTINUE';
    if (line.portrait) {
      elements.portrait.src = line.portrait;
      elements.portrait.alt = line.speaker;
      elements.portrait.classList.remove('hidden');
    } else {
      elements.portrait.removeAttribute('src');
      elements.portrait.alt = '';
      elements.portrait.classList.add('hidden');
    }
    elements.root.classList.remove('hidden');
    elements.root.setAttribute('aria-hidden', 'false');
  }

  hide(elements: StoryModalElements): void {
    elements.root.classList.add('hidden');
    elements.root.setAttribute('aria-hidden', 'true');
  }
}
