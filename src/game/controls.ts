export interface InputState {
  moveX: number; // -1..1
  moveZ: number; // -1..1 (forward positive)
  sprint: boolean;
  crouch: boolean;
  ads: boolean;
  firing: boolean;
  lookDeltaX: number;
  lookDeltaY: number;
  jumpQueued: boolean;
  reloadQueued: boolean;
  ability1Queued: boolean;
  ability2Queued: boolean;
  switchSlotQueued: 0 | 1 | 2 | null;
  cycleWeaponQueued: boolean;
  pauseQueued: boolean;
}

export class InputController {
  public keys = new Set<string>();
  public mouseFire = false;
  public touchFire = false;
  public mouseAds = false;
  public touchAds = false;
  public touchCrouch = false;
  public joyX = 0;
  public joyY = 0; // -1 up (forward), +1 down
  public joySprint = false;
  public lookDX = 0;
  public lookDY = 0;
  public pointerLocked = false;

  private jumpQueued = false;
  private reloadQueued = false;
  private ability1Queued = false;
  private ability2Queued = false;
  private switchSlotQueued: 0 | 1 | 2 | null = null;
  private cycleWeaponQueued = false;
  private pauseQueued = false;
  private draggingLook = false;
  private lastPointerX = 0;
  private lastPointerY = 0;

  private targetEl: HTMLElement | null = null;
  private onUserGesture: (() => void) | null = null;

  public bind(el: HTMLElement, onUserGesture: () => void): () => void {
    this.targetEl = el;
    this.onUserGesture = onUserGesture;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat && (e.code === 'Space' || e.code === 'KeyP' || e.code === 'Escape')) return;
      this.keys.add(e.code);
      if (e.code === 'Space') this.jumpQueued = true;
      if (e.code === 'KeyR') this.reloadQueued = true;
      if (e.code === 'KeyE') this.ability1Queued = true;
      if (e.code === 'KeyF' || e.code === 'KeyQ') this.ability2Queued = true;
      if (e.code === 'Digit1') this.switchSlotQueued = 0;
      if (e.code === 'Digit2') this.switchSlotQueued = 1;
      if (e.code === 'Digit3') this.switchSlotQueued = 2;
      if (e.code === 'KeyP' || e.code === 'Escape') this.pauseQueued = true;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        if (document.body.dataset.state === 'playing') {
          e.preventDefault();
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      this.keys.delete(e.code);
    };

    const onMouseDown = (e: MouseEvent) => {
      this.onUserGesture?.();
      if (document.body.dataset.state !== 'playing') return;
      if (e.button === 0) {
        this.mouseFire = true;
        this.draggingLook = true;
        this.lastPointerX = e.clientX;
        this.lastPointerY = e.clientY;
      } else if (e.button === 2) {
        this.mouseAds = true;
      }
    };

    const onMouseUp = (e: MouseEvent) => {
      if (e.button === 0) {
        this.mouseFire = false;
        this.draggingLook = false;
      } else if (e.button === 2) {
        this.mouseAds = false;
      }
    };

    const onMouseMove = (e: MouseEvent) => {
      if (document.body.dataset.state !== 'playing') return;
      if (this.pointerLocked) {
        this.lookDX += e.movementX;
        this.lookDY += e.movementY;
      } else if (this.draggingLook) {
        this.lookDX += e.clientX - this.lastPointerX;
        this.lookDY += e.clientY - this.lastPointerY;
        this.lastPointerX = e.clientX;
        this.lastPointerY = e.clientY;
      }
    };

    const onWheel = (e: WheelEvent) => {
      if (document.body.dataset.state !== 'playing') return;
      if (Math.abs(e.deltaY) > 4) this.cycleWeaponQueued = true;
    };

    const onPointerLockChange = () => {
      this.pointerLocked = document.pointerLockElement === this.targetEl;
    };

    const onContextMenu = (e: MouseEvent) => {
      if (document.body.dataset.state === 'playing') e.preventDefault();
    };

    const clearHeld = () => {
      this.keys.clear();
      this.mouseFire = false;
      this.touchFire = false;
      this.mouseAds = false;
      this.draggingLook = false;
      this.joyX = 0;
      this.joyY = 0;
      this.joySprint = false;
    };

    const onVisibility = () => {
      if (document.hidden) clearHeld();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', clearHeld);
    document.addEventListener('visibilitychange', onVisibility);
    document.addEventListener('pointerlockchange', onPointerLockChange);
    el.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mouseup', onMouseUp);
    window.addEventListener('mousemove', onMouseMove);
    el.addEventListener('wheel', onWheel, { passive: true });
    el.addEventListener('contextmenu', onContextMenu);

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', clearHeld);
      document.removeEventListener('visibilitychange', onVisibility);
      document.removeEventListener('pointerlockchange', onPointerLockChange);
      el.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mouseup', onMouseUp);
      window.removeEventListener('mousemove', onMouseMove);
      el.removeEventListener('wheel', onWheel);
      el.removeEventListener('contextmenu', onContextMenu);
    };
  }

  public clearHeldInputs(): void {
    this.keys.clear();
    this.mouseFire = false;
    this.touchFire = false;
    this.mouseAds = false;
    this.touchAds = false;
    this.draggingLook = false;
    this.joyX = 0;
    this.joyY = 0;
    this.joySprint = false;
    this.lookDX = 0;
    this.lookDY = 0;
    this.jumpQueued = false;
    this.reloadQueued = false;
    this.ability1Queued = false;
    this.ability2Queued = false;
    this.switchSlotQueued = null;
    this.cycleWeaponQueued = false;
  }

  public requestPointerLock(): void {
    try {
      this.targetEl?.requestPointerLock?.();
    } catch {
      // Headless or touch devices may reject pointer lock
    }
  }

  public exitPointerLock(): void {
    try {
      if (document.pointerLockElement) document.exitPointerLock?.();
    } catch {
      // Ignore
    }
  }

  // Touch action queue helpers
  public queueJump(): void { this.jumpQueued = true; }
  public queueReload(): void { this.reloadQueued = true; }
  public queueAbility1(): void { this.ability1Queued = true; }
  public queueAbility2(): void { this.ability2Queued = true; }
  public queueSwitchWeapon(slot?: 0 | 1 | 2): void {
    if (slot !== undefined) this.switchSlotQueued = slot;
    else this.cycleWeaponQueued = true;
  }
  public addTouchLook(dx: number, dy: number): void {
    this.lookDX += dx;
    this.lookDY += dy;
  }
  public toggleTouchAds(): void { this.touchAds = !this.touchAds; }
  public toggleTouchCrouch(): void { this.touchCrouch = !this.touchCrouch; }

  public consume(): InputState {
    let moveX = this.joyX;
    let moveZ = -this.joyY;

    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) moveX -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) moveX += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) moveZ += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) moveZ -= 1;

    const len = Math.hypot(moveX, moveZ);
    if (len > 1) {
      moveX /= len;
      moveZ /= len;
    }

    const state: InputState = {
      moveX,
      moveZ,
      sprint: this.joySprint || this.keys.has('ShiftLeft') || this.keys.has('ShiftRight'),
      crouch: this.touchCrouch || this.keys.has('KeyC') || this.keys.has('ControlLeft'),
      ads: this.mouseAds || this.touchAds,
      firing: this.mouseFire || this.touchFire,
      lookDeltaX: this.lookDX,
      lookDeltaY: this.lookDY,
      jumpQueued: this.jumpQueued,
      reloadQueued: this.reloadQueued,
      ability1Queued: this.ability1Queued,
      ability2Queued: this.ability2Queued,
      switchSlotQueued: this.switchSlotQueued,
      cycleWeaponQueued: this.cycleWeaponQueued,
      pauseQueued: this.pauseQueued,
    };

    this.lookDX = 0;
    this.lookDY = 0;
    this.jumpQueued = false;
    this.reloadQueued = false;
    this.ability1Queued = false;
    this.ability2Queued = false;
    this.switchSlotQueued = null;
    this.cycleWeaponQueued = false;
    this.pauseQueued = false;

    return state;
  }
}
