import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Bell, BellRing } from "lucide-react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";

const db = supabase as unknown as SupabaseClient;
const VAPID_PUBLIC_KEY = "BIXbfHitCaWvzDvzuIv45DFzapFGEpILqKatscW49RoUvranWVRdhXSh3fV361-_rlxFtWT64UbMdpElwCqo";

function applicationServerKey(value: string): Uint8Array {
  const padding = "=".repeat((4 - value.length % 4) % 4);
  const base64 = (value + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = window.atob(base64);
  return Uint8Array.from(raw, (character) => character.charCodeAt(0));
}

export function MessageNotificationControl({ userId }: { userId: string }) {
  const [unread, setUnread] = useState(0);
  const [approved, setApproved] = useState(false);
  const [permission, setPermission] = useState<NotificationPermission>("default");
  const [enabled, setEnabled] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (!userId) return;
    let active = true;
    const refreshUnread = async () => {
      const { count, error } = await db.from("messages")
        .select("id", { count: "exact", head: true })
        .eq("recipient_id", userId)
        .is("read_at", null);
      if (!error && active) setUnread(count ?? 0);
    };
    void db.from("profiles").select("approval_status").eq("id", userId).maybeSingle()
      .then(({ data }) => { if (active && data?.approval_status === "approved") setApproved(true); });
    void refreshUnread();

    if ("Notification" in window) setPermission(Notification.permission);
    if ("serviceWorker" in navigator && "PushManager" in window) {
      void navigator.serviceWorker.ready.then(async (registration) => {
        const subscription = await registration.pushManager.getSubscription();
        if (active && subscription) setEnabled(true);
      }).catch(() => undefined);
    }

    const channel = supabase.channel(`message-notifications-${userId}`)
      .on("postgres_changes", {
        event: "*", schema: "public", table: "messages", filter: `recipient_id=eq.${userId}`,
      }, (payload) => {
        void refreshUnread();
        if (payload.eventType === "INSERT" && document.hidden && "Notification" in window && Notification.permission === "granted") {
          void navigator.serviceWorker?.ready.then((registration) => registration.showNotification("New message on DREAMARTZ", {
            body: "You have received a new message.",
            icon: "/favicon.ico",
            badge: "/favicon.ico",
            tag: `dreamartz-message-${(payload.new as { id?: string }).id ?? "new"}`,
            data: { url: "/chat" },
          })).catch(() => undefined);
        }
      }).subscribe();

    return () => {
      active = false;
      void supabase.removeChannel(channel);
    };
  }, [userId]);

  async function enableNotifications() {
    if (!("Notification" in window) || !("serviceWorker" in navigator) || !("PushManager" in window)) {
      setMessage("This browser does not support push notifications.");
      return;
    }
    setMessage("Waiting for browser permission…");
    try {
      // Ask permission before showing a busy state; the browser prompt can wait for the user's response.
      const result = await Notification.requestPermission();
      setPermission(result);
      if (result !== "granted") {
        setMessage("Allow notifications in your browser settings to receive message alerts.");
        return;
      }

      setBusy(true);
      setMessage("Finishing notification setup…");
      const registration = await navigator.serviceWorker.ready;
      // Reuse the browser's existing subscription rather than creating a new one on every attempt.
      const subscription = await registration.pushManager.getSubscription()
        ?? await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: applicationServerKey(VAPID_PUBLIC_KEY),
        });
      const json = subscription.toJSON();
      const endpoint = json.endpoint;
      const p256dh = json.keys?.p256dh;
      const auth = json.keys?.auth;
      if (!endpoint || !p256dh || !auth) throw new Error("Your browser did not return a valid push subscription.");
      const { error } = await db.from("push_subscriptions").upsert({
        user_id: userId,
        endpoint,
        p256dh,
        auth,
        updated_at: new Date().toISOString(),
      }, { onConflict: "user_id,endpoint" });
      if (error) throw error;
      setEnabled(true);
      setMessage("Message notifications are enabled on this device.");
    } catch (error) {
      console.error("Could not enable message notifications", error);
      setMessage(error instanceof Error ? error.message : "Notifications could not be enabled. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  if (!approved) return null;

  return (
    <div className="flex items-center gap-1">
      <Button asChild variant="quiet" size="sm" className="relative px-2" aria-label={unread ? `Chat, ${unread} unread messages` : "Open chat"}>
        <Link to="/chat" title="Open messages">
          {unread > 0 ? <BellRing className="size-4" /> : <Bell className="size-4" />}
          {unread > 0 && <span className="absolute -right-1 -top-1 flex min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[9px] leading-4 text-primary-foreground">{unread > 99 ? "99+" : unread}</span>}
        </Link>
      </Button>
      {!enabled && permission !== "denied" && (
        <Button type="button" variant="quiet" size="sm" className="px-1 text-[10px] sm:px-2 sm:text-[11px]" disabled={busy} onClick={() => void enableNotifications()}>
          {busy ? "Setting up…" : <><span className="sm:hidden">Alerts</span><span className="hidden sm:inline">Enable alerts</span></>}
        </Button>
      )}
      {message && <span className="sr-only" role="status">{message}</span>}
    </div>
  );
}
