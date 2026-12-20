import { useEffect, useState } from "react";
import { Download, Smartphone, WifiOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { registerAppWorker } from "@/lib/register-app-worker";

interface InstallPrompt extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

export function AppInstall() {
  const [prompt, setPrompt] = useState<InstallPrompt | null>(null);
  const [installed, setInstalled] = useState(false);
  const [offline, setOffline] = useState(false);
  const [guide, setGuide] = useState(false);
  useEffect(() => {
    void registerAppWorker().catch(() => undefined);
    setOffline(!navigator.onLine);
    setInstalled(window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true);
    const online = () => setOffline(false);
    const disconnected = () => setOffline(true);
    const beforeInstall = (event: Event) => { event.preventDefault(); setPrompt(event as InstallPrompt); };
    const onInstalled = () => { setInstalled(true); setPrompt(null); };
    window.addEventListener("online", online);
    window.addEventListener("offline", disconnected);
    window.addEventListener("beforeinstallprompt", beforeInstall);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("online", online);
      window.removeEventListener("offline", disconnected);
      window.removeEventListener("beforeinstallprompt", beforeInstall);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);
  const install = async () => {
    if (!prompt) { setGuide(true); return; }
    await prompt.prompt();
    const choice = await prompt.userChoice;
    if (choice.outcome === "accepted") setInstalled(true);
    setPrompt(null);
  };
  return (
    <>
      {offline && <div role="status" className="fixed inset-x-0 bottom-0 z-50 flex items-center justify-center gap-3 border-t border-border bg-background px-5 py-4 text-sm text-foreground"><WifiOff className="size-4 shrink-0 text-primary" />You're offline. Sign-in, profiles and messaging need an internet connection.</div>}
      {!installed && <Button variant="quiet" className="mt-5 px-0" onClick={() => void install()}><Download />{prompt ? "Install DreamArtz" : "Add to home screen"}</Button>}
      <Dialog open={guide} onOpenChange={setGuide}>
        <DialogContent className="border-border bg-background">
          <Smartphone className="size-8 text-primary" strokeWidth={1} />
          <DialogTitle className="font-display text-3xl">DreamArtz, on your home screen.</DialogTitle>
          <DialogDescription>Open the published DreamArtz site in your phone's browser.</DialogDescription>
          <div className="space-y-5 text-sm leading-relaxed text-muted-foreground">
            <p><strong className="text-foreground">iPhone / iPad:</strong> In Safari, tap Share, then Add to Home Screen.</p>
            <p><strong className="text-foreground">Android:</strong> In Chrome, open the browser menu and choose Install app or Add to Home screen, when available.</p>
            <p>Limited offline access covers the homepage and About after a visit. Member profiles, sign-in and messages always require internet. Enable message alerts from the top navigation to receive new-message notifications on this device.</p>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}