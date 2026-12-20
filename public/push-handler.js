self.addEventListener("push", (event) => {
  if (!event.data) return;
  event.waitUntil((async () => {
    let payload = {};
    try { payload = event.data.json(); }
    catch { payload = { body: event.data.text() }; }

    const title = payload.title || "New message on DREAMARTZ";
    const data = payload.data || {};
    const targetUrl = data.url || "/chat";
    const senderId = data.senderId;

    const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    const alreadyReading = windows.some((client) => {
      if (!client.focused) return false;
      try {
        const current = new URL(client.url);
        return current.pathname === "/chat" && (!senderId || current.searchParams.get("to") === senderId);
      } catch { return false; }
    });
    if (alreadyReading) return;

    await self.registration.showNotification(title, {
      body: payload.body || "You have received a new message.",
      icon: "/favicon.ico",
      badge: "/favicon.ico",
      tag: data.messageId ? `dreamartz-message-${data.messageId}` : "dreamartz-message",
      renotify: false,
      data: { url: targetUrl },
    });
  })());
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const target = new URL(event.notification.data?.url || "/chat", self.location.origin).href;
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const client of windows) {
      if ("focus" in client) {
        await client.navigate(target);
        return client.focus();
      }
    }
    return self.clients.openWindow(target);
  })());
});
