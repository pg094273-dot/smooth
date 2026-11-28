export interface InputSnapshot {
  up: boolean;
  down: boolean;
  left: boolean;
  right: boolean;
  attack: boolean;
  hat: boolean;
  lean: boolean;
  dance: boolean;
  pause: boolean;
  // Edge-triggered just-pressed flags
  attackPressed: boolean;
  hatPressed: boolean;
  leanPressed: boolean;
  dancePressed: boolean;
  pausePressed: boolean;
  upPressed: boolean;
  downPressed: boolean;
  leftPressed: boolean;
  rightPressed: boolean;
}

export interface GamepadStatus {
  connected: boolean;
  name: string;
}

class UnifiedInputManager {
  private keys = new Set<string>();
  private touchState = {
    up: false,
    down: false,
    left: false,
    right: false,
    attack: false,
    hat: false,
    lean: false,
    dance: false,
    pause: false,
  };
  private prevState = {
    up: false,
    down: false,
    left: false,
    right: false,
    attack: false,
    hat: false,
    lean: false,
    dance: false,
    pause: false,
  };

  private gamepadListeners: Set<(status: GamepadStatus) => void> = new Set();
  private lastGamepadName = '';
  private lastGamepadConnected = false;

  constructor() {
    if (typeof window !== 'undefined') {
      window.addEventListener('keydown', this.onKeyDown);
      window.addEventListener('keyup', this.onKeyUp);
      window.addEventListener('gamepadconnected', this.onGamepadChange);
      window.addEventListener('gamepaddisconnected', this.onGamepadChange);
    }
  }

  public destroy() {
    if (typeof window !== 'undefined') {
      window.removeEventListener('keydown', this.onKeyDown);
      window.removeEventListener('keyup', this.onKeyUp);
      window.removeEventListener('gamepadconnected', this.onGamepadChange);
      window.removeEventListener('gamepaddisconnected', this.onGamepadChange);
    }
  }

  private onKeyDown = (e: KeyboardEvent) => {
    const code = e.code;
    if (
      ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)
    ) {
      e.preventDefault();
    }
    this.keys.add(code);
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
  };

  private onGamepadChange = () => {
    this.notifyGamepadStatus();
  };

  public subscribeGamepad(cb: (status: GamepadStatus) => void): () => void {
    this.gamepadListeners.add(cb);
    cb(this.getGamepadStatus());
    return () => {
      this.gamepadListeners.delete(cb);
    };
  }

  public getGamepadStatus(): GamepadStatus {
    if (typeof navigator === 'undefined' || !navigator.getGamepads) {
      return { connected: false, name: '' };
    }
    const pads = navigator.getGamepads();
    for (const pad of pads) {
      if (pad && pad.connected) {
        return { connected: true, name: pad.id };
      }
    }
    return { connected: false, name: '' };
  }

  private notifyGamepadStatus() {
    const status = this.getGamepadStatus();
    if (
      status.connected !== this.lastGamepadConnected ||
      status.name !== this.lastGamepadName
    ) {
      this.lastGamepadConnected = status.connected;
      this.lastGamepadName = status.name;
      this.gamepadListeners.forEach((cb) => cb(status));
    }
  }

  public setTouchButton(
    btn: keyof typeof this.touchState,
    pressed: boolean
  ) {
    this.touchState[btn] = pressed;
  }

  public poll(): InputSnapshot {
    // Poll Bluetooth / USB Gamepads
    let gpUp = false;
    let gpDown = false;
    let gpLeft = false;
    let gpRight = false;
    let gpAttack = false;
    let gpHat = false;
    let gpLean = false;
    let gpDance = false;
    let gpPause = false;

    if (typeof navigator !== 'undefined' && navigator.getGamepads) {
      const pads = navigator.getGamepads();
      let foundPad = false;
      for (const pad of pads) {
        if (!pad || !pad.connected) continue;
        foundPad = true;
        if (pad.id !== this.lastGamepadName || !this.lastGamepadConnected) {
          this.notifyGamepadStatus();
        }
        const axX = pad.axes[0] ?? 0;
        const axY = pad.axes[1] ?? 0;
        const deadzone = 0.25;
        gpLeft = gpLeft || axX < -deadzone || Boolean(pad.buttons[14]?.pressed);
        gpRight = gpRight || axX > deadzone || Boolean(pad.buttons[15]?.pressed);
        gpUp = gpUp || axY < -deadzone || Boolean(pad.buttons[12]?.pressed);
        gpDown = gpDown || axY > deadzone || Boolean(pad.buttons[13]?.pressed);

        // Standard Gamepad layout (PS4/PS5 DualSense, Xbox, Backbone, 8BitDo):
        // 2 (Square/X) = Attack Combo, 1 (Circle/B) = Hat Throw
        // 0 (Cross/A) or 4/5/6/7 (L1/R1/L2/R2) = 45° Lean / Moonwalk
        // 3 (Triangle/Y) = Spin / Dance Pose
        // 9 (Options/Start) = Pause
        gpAttack = gpAttack || Boolean(pad.buttons[2]?.pressed);
        gpHat = gpHat || Boolean(pad.buttons[1]?.pressed);
        gpLean =
          gpLean ||
          Boolean(pad.buttons[0]?.pressed) ||
          Boolean(pad.buttons[4]?.pressed) ||
          Boolean(pad.buttons[5]?.pressed) ||
          Boolean(pad.buttons[6]?.pressed) ||
          Boolean(pad.buttons[7]?.pressed);
        gpDance = gpDance || Boolean(pad.buttons[3]?.pressed);
        gpPause = gpPause || Boolean(pad.buttons[9]?.pressed);
      }
      if (!foundPad && this.lastGamepadConnected) {
        this.notifyGamepadStatus();
      }
    }

    const up =
      this.keys.has('ArrowUp') ||
      this.keys.has('KeyW') ||
      this.touchState.up ||
      gpUp;
    const down =
      this.keys.has('ArrowDown') ||
      this.keys.has('KeyS') ||
      this.touchState.down ||
      gpDown;
    const left =
      this.keys.has('ArrowLeft') ||
      this.keys.has('KeyA') ||
      this.touchState.left ||
      gpLeft;
    const right =
      this.keys.has('ArrowRight') ||
      this.keys.has('KeyD') ||
      this.touchState.right ||
      gpRight;

    const attack =
      this.keys.has('KeyZ') ||
      this.keys.has('KeyJ') ||
      this.touchState.attack ||
      gpAttack;
    const hat =
      this.keys.has('KeyX') ||
      this.keys.has('KeyK') ||
      this.touchState.hat ||
      gpHat;
    const lean =
      this.keys.has('KeyC') ||
      this.keys.has('KeyL') ||
      this.keys.has('ShiftLeft') ||
      this.touchState.lean ||
      gpLean;
    const dance =
      this.keys.has('Space') ||
      this.keys.has('KeyU') ||
      this.keys.has('KeyV') ||
      this.touchState.dance ||
      gpDance;
    const pause =
      this.keys.has('Escape') ||
      this.keys.has('Enter') ||
      this.touchState.pause ||
      gpPause;

    const snapshot: InputSnapshot = {
      up,
      down,
      left,
      right,
      attack,
      hat,
      lean,
      dance,
      pause,
      attackPressed: attack && !this.prevState.attack,
      hatPressed: hat && !this.prevState.hat,
      leanPressed: lean && !this.prevState.lean,
      dancePressed: dance && !this.prevState.dance,
      pausePressed: pause && !this.prevState.pause,
      upPressed: up && !this.prevState.up,
      downPressed: down && !this.prevState.down,
      leftPressed: left && !this.prevState.left,
      rightPressed: right && !this.prevState.right,
    };

    this.prevState = {
      up,
      down,
      left,
      right,
      attack,
      hat,
      lean,
      dance,
      pause,
    };

    return snapshot;
  }
}

export const inputManager = new UnifiedInputManager();
