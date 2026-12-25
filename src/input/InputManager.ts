import type { PlayerActionId, Vector2 } from '../core/types';

const MOVEMENT_KEYS = new Set(['w', 'a', 's', 'd', 'arrowup', 'arrowleft', 'arrowdown', 'arrowright']);

export class InputManager {
  private readonly keys = new Set<string>();
  private readonly onKeyDownBound: (event: KeyboardEvent) => void;
  private readonly onKeyUpBound: (event: KeyboardEvent) => void;
  private readonly onBlurBound: () => void;

  constructor(
    private readonly onSettingsToggle: () => void,
    private readonly onReset: () => void,
    private readonly onInteract: () => void,
    private readonly onCombatAction: (action: PlayerActionId) => void,
  ) {
    this.onKeyDownBound = this.onKeyDown.bind(this);
    this.onKeyUpBound = this.onKeyUp.bind(this);
    this.onBlurBound = () => this.keys.clear();
    window.addEventListener('keydown', this.onKeyDownBound);
    window.addEventListener('keyup', this.onKeyUpBound);
    window.addEventListener('blur', this.onBlurBound);
  }

  clearMovement(): void {
    this.keys.clear();
  }

  getMovement(): Vector2 {
    let x = 0;
    let y = 0;
    if (this.keys.has('a') || this.keys.has('arrowleft')) x -= 1;
    if (this.keys.has('d') || this.keys.has('arrowright')) x += 1;
    if (this.keys.has('w') || this.keys.has('arrowup')) y -= 1;
    if (this.keys.has('s') || this.keys.has('arrowdown')) y += 1;
    const magnitude = Math.hypot(x, y);
    return magnitude > 0 ? { x: x / magnitude, y: y / magnitude } : { x: 0, y: 0 };
  }

  destroy(): void {
    window.removeEventListener('keydown', this.onKeyDownBound);
    window.removeEventListener('keyup', this.onKeyUpBound);
    window.removeEventListener('blur', this.onBlurBound);
    this.keys.clear();
  }

  private onKeyDown(event: KeyboardEvent): void {
    const key = event.key.toLowerCase();
    const target = event.target;
    if (key === 'escape') {
      event.preventDefault();
      this.keys.clear();
      this.onSettingsToggle();
      return;
    }
    if (target instanceof HTMLElement && target.closest('input, textarea, select')) return;
    if (MOVEMENT_KEYS.has(key)) event.preventDefault();
    if (event.repeat) return;
    if (key === 'r') {
      this.onReset();
      return;
    }
    if (key === 'e') {
      this.keys.clear();
      this.onInteract();
      return;
    }
    const combatActions: Record<string, PlayerActionId> = { '1': 'strike', '2': 'heavy-strike', '3': 'venom-strike', '4': 'guard' };
    const combatAction = combatActions[key];
    if (combatAction) {
      event.preventDefault();
      this.onCombatAction(combatAction);
      return;
    }
    this.keys.add(key);
  }

  private onKeyUp(event: KeyboardEvent): void {
    this.keys.delete(event.key.toLowerCase());
  }
}
