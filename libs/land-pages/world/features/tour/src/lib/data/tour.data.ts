export const CODE_SAMPLE = `import { TxButton } from '@tectra-ng/ui/button';

@Component({
  selector: 'app-garage',
  imports: [TxButton],
  template: \`
    <button txButton icon="car" (click)="drive()">
      Take the wheel
    </button>
  \`,
})
export class Garage {
  drive() { /* vroom */ }
}`;

export const CODE_TOKEN_PATTERN =
  /(\/\*.*?\*\/)|('[^']*')|(`)|\b(import|from|export|class|const|return)\b|(@Component)|\b(selector|imports|template)\b|(<\/?[a-z-]+)|\b(txButton|icon)\b/g;

export const INSTALL_COMMAND = 'ng add tectra-ng';

export const PAGER_WHEEL_THRESHOLD = 30;

export const PAGER_LOCK_MS = 900;

export const PAGER_IDLE_MS = 220;

export const PAGER_SWIPE_PX = 50;

export const INTRO_GRACE_MS = 4500;
