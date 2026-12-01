/**
 * Ask before leaving the app (Android back button on the first screen, or "Exit app" in the Me tab).
 * The question is shown by <ExitDialog/> (mounted once in App.tsx) in the app's own rounded style.
 */
type Listener = (lang?: string) => void;
let listener: Listener | null = null;

/** ExitDialog registers itself here */
export function onExitRequest(l: Listener | null) {
  listener = l;
}

export function confirmExit(lang?: string) {
  listener?.(lang);
}
