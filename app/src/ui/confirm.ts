/** Ask a yes/no question in the app's rounded dialog (<ConfirmDialog/> is mounted once in App.tsx). */
export interface AskOptions {
  title: string;
  message: string;
  yes: string;
  no: string;
  /** red "yes" button (default) – false makes it blue */
  danger?: boolean;
  /** optional extra button between no and yes (e.g. "Set a PIN first") */
  extra?: { label: string; onPress: () => void };
}
type Listener = (o: AskOptions, done: (yes: boolean) => void) => void;
let listener: Listener | null = null;

export function onAsk(l: Listener | null) {
  listener = l;
}

export function ask(o: AskOptions): Promise<boolean> {
  return new Promise((resolve) => (listener ? listener(o, resolve) : resolve(false)));
}
