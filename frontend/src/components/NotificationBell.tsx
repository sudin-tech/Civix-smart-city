import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { authApi } from "@/services/endpoints";
import { fromNow } from "@/utils/format";
import { useAuth } from "@/app/auth";
import type { Notification } from "@/types";
import { Bell, BellRing } from "lucide-react";

export function NotificationBell() {
  const { user, token } = useAuth();
  const navigate = useNavigate();
  const [unread, setUnread] = useState(0);
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<Notification[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    if (!user || !token) return;
    let cancelled = false;
    const poll = async () => {
      try {
        const count = await authApi.unreadCount();
        if (!cancelled) setUnread(count);
        if (open || !loaded) {
          const list = await authApi.notifications();
          if (!cancelled) {
            setItems(list);
            setLoaded(true);
          }
        }
      } catch {
        /* profile is not required */
      }
    };
    poll();
    const id = setInterval(poll, 20_000);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, [user, token, open, loaded]);

  async function markRead(id: number) {
    await authApi.markRead(id);
    setItems((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: true } : n)));
    setUnread((c) => Math.max(0, c - 1));
  }

  if (!user) return null;

  return (
    <div className="relative">
      <button
        onClick={() => setOpen((v) => !v)}
        className="relative rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
        aria-label="Notifications"
      >
        {unread > 0 ? <BellRing className="h-5 w-5" /> : <Bell className="h-5 w-5" />}
        {unread > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-red-600 text-[10px] font-bold text-white">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </button>
      {open && (
        <>
          <div className="modal-backdrop fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div className="modal-panel absolute right-0 z-50 mt-2 w-80 rounded-xl border border-slate-200 bg-white shadow-lift">
            <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
              <p className="text-sm font-bold text-slate-900">Notifications</p>
              <button
                onClick={() => setOpen(false)}
                className="text-xs font-semibold text-brand-700 hover:text-brand-800"
              >
                Close
              </button>
            </div>
            <div className="max-h-96 overflow-y-auto">
              {items.length === 0 ? (
                <p className="px-4 py-8 text-center text-sm text-slate-500">No notifications yet.</p>
              ) : (
                items.map((n) => (
                  <button
                    key={n.id}
                    onClick={() => {
                      if (!n.is_read) markRead(n.id);
                      if (n.link) navigate(n.link);
                      setOpen(false);
                    }}
                    className={`block w-full px-4 py-3 text-left hover:bg-slate-50 ${
                      n.is_read ? "opacity-60" : ""
                    }`}
                  >
                    <div className="flex items-start gap-2">
                      {!n.is_read && <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-brand-600" />}
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-900">{n.title}</p>
                        <p className="mt-0.5 text-xs text-slate-600">{n.body}</p>
                        <p className="mt-0.5 text-[11px] text-slate-400">{fromNow(n.created_at)}</p>
                      </div>
                    </div>
                  </button>
                ))
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}