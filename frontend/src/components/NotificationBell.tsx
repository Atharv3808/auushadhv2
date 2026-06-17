import { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import toast from 'react-hot-toast';
import api, { API_ORIGIN } from '../services/api';

interface NotifItem {
  id: number;
  type: 'INFO' | 'SUCCESS' | 'WARNING' | 'ERROR';
  title: string;
  message: string;
  is_read: boolean;
  created_at: string;
}

const TYPE_CONFIG: Record<NotifItem['type'], { dot: string; bg: string }> = {
  INFO:    { dot: '#3B82F6', bg: '#EFF6FF' },
  SUCCESS: { dot: '#10B981', bg: '#D1FAE5' },
  WARNING: { dot: '#F59E0B', bg: '#FEF3C7' },
  ERROR:   { dot: '#EF4444', bg: '#FEE2E2' },
};

const formatRelative = (iso: string) => {
  const diff = Date.now() - new Date(iso).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 1)  return 'just now';
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
};

const BellIcon = ({ unread }: { unread: number }) => (
  <div className="relative">
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
         strokeLinecap="round" strokeLinejoin="round" style={{ color: 'var(--text-secondary)' }}>
      <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/>
      <path d="M13.73 21a2 2 0 0 1-3.46 0"/>
    </svg>
    <AnimatePresence>
      {unread > 0 && (
        <motion.span
          key="badge"
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          exit={{ scale: 0 }}
          className="absolute -top-1.5 -right-1.5 min-w-4.5 h-4.5 rounded-full flex items-center justify-center text-[10px] font-bold text-white"
          style={{ background: 'var(--danger)', padding: '0 4px' }}
        >
          {unread > 9 ? '9+' : unread}
        </motion.span>
      )}
    </AnimatePresence>
  </div>
);

const NotificationBell = () => {
  const [notifications, setNotifications] = useState<NotifItem[]>([]);
  const [open, setOpen]   = useState(false);
  const ref               = useRef<HTMLDivElement>(null);

  const fetchNotifications = async () => {
    try {
      const res = await api.get('/notifications/');
      setNotifications(res.data.results ?? res.data);
    } catch { /* non-fatal */ }
  };

  /* Polling + WebSocket */
  useEffect(() => {
    const initial = setTimeout(() => { void fetchNotifications(); }, 0);
    const interval = setInterval(() => { void fetchNotifications(); }, 30_000);
    return () => { clearTimeout(initial); clearInterval(interval); };
  }, []);

  useEffect(() => {
    const token = localStorage.getItem('access_token');
    if (!token) return;
    const wsUrl = `${API_ORIGIN.replace('http', 'ws')}/ws/notifications/?token=${token}`;
    let socket: WebSocket;
    let timer: ReturnType<typeof setTimeout>;

    const connect = () => {
      socket = new WebSocket(wsUrl);
      socket.onmessage = (ev) => {
        const payload = JSON.parse(ev.data);
        toast(payload.title);
        fetchNotifications();
      };
      socket.onclose = () => { timer = setTimeout(connect, 5000); };
    };
    connect();
    return () => { clearTimeout(timer); socket?.close(); };
  }, []);

  /* Click outside */
  useEffect(() => {
    const handle = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    if (open) document.addEventListener('mousedown', handle);
    return () => document.removeEventListener('mousedown', handle);
  }, [open]);

  const unread = notifications.filter(n => !n.is_read).length;

  const markRead = async (id: number) => {
    try {
      await api.post(`/notifications/${id}/read/`);
      setNotifications(prev => prev.map(n => n.id === id ? { ...n, is_read: true } : n));
    } catch { /* non-fatal */ }
  };

  const handleMarkAllRead = async () => {
    try {
      await api.post('/notifications/mark-all-read/');
      setNotifications(prev => prev.map(n => ({ ...n, is_read: true })));
    } catch {
      // silent — not critical
    }
  };

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen(o => !o)}
        className="btn btn-ghost btn-icon relative"
        aria-label="Notifications"
        aria-expanded={open}
      >
        <BellIcon unread={unread} />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            key="dropdown"
            initial={{ opacity: 0, scale: .94, y: -6 }}
            animate={{ opacity: 1, scale: 1,   y: 0 }}
            exit={{ opacity: 0, scale: .94, y: -6 }}
            transition={{ duration: .16, ease: [.22,1,.36,1] }}
            className="absolute right-0 mt-2 w-80 bg-white rounded-2xl shadow-xl border z-50 overflow-hidden"
            style={{ borderColor: 'var(--border)' }}
          >
            {/* Header */}
            <div
              className="flex items-center justify-between px-4 py-3 border-b"
              style={{ borderColor: 'var(--border)' }}
            >
              <div className="flex items-center gap-2">
                <p className="font-semibold text-[14px]" style={{ color: 'var(--text-primary)' }}>Notifications</p>
                {unread > 0 && (
                  <span className="badge badge-info text-[11px]">{unread} new</span>
                )}
              </div>
              {unread > 0 && (
                <button
                  onClick={handleMarkAllRead}
                  style={{ fontSize: 12, color: 'var(--primary)', fontWeight: 600, background: 'none', border: 'none', cursor: 'pointer', padding: '2px 6px' }}
                >
                  Mark all read
                </button>
              )}
            </div>

            {/* List */}
            <div className="max-h-80 overflow-y-auto">
              {notifications.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-10 px-4 text-center">
                  <div className="mb-3" style={{ color: 'var(--text-tertiary)', opacity: 0.5 }}>
                    <svg width="32" height="32" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.4">
                      <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/>
                      <path d="M13.73 21a2 2 0 0 1-3.46 0"/>
                    </svg>
                  </div>
                  <p className="text-[13px] font-medium" style={{ color: 'var(--text-secondary)' }}>All caught up</p>
                  <p className="text-[12px] mt-1" style={{ color: 'var(--text-tertiary)' }}>No notifications yet</p>
                </div>
              ) : (
                notifications.map(n => {
                  const cfg = TYPE_CONFIG[n.type] ?? TYPE_CONFIG.INFO;
                  return (
                    <button
                      key={n.id}
                      onClick={() => markRead(n.id)}
                      className="w-full text-left px-4 py-3 border-b last:border-0 transition-colors hover:bg-gray-50 flex items-start gap-3"
                      style={{
                        borderColor: 'var(--border)',
                        background: n.is_read ? 'transparent' : `${cfg.bg}80`,
                      }}
                    >
                      {/* Color dot */}
                      <div
                        className="w-2 h-2 rounded-full shrink-0 mt-1.5"
                        style={{ background: n.is_read ? 'transparent' : cfg.dot }}
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <p
                            className="text-[13px] font-semibold truncate"
                            style={{ color: 'var(--text-primary)' }}
                          >
                            {n.title}
                          </p>
                          <span className="text-[11px] shrink-0" style={{ color: 'var(--text-tertiary)' }}>
                            {formatRelative(n.created_at)}
                          </span>
                        </div>
                        <p className="text-[12.5px] mt-0.5 line-clamp-2" style={{ color: 'var(--text-secondary)' }}>
                          {n.message}
                        </p>
                      </div>
                    </button>
                  );
                })
              )}
            </div>

            {/* Footer */}
            {notifications.length > 0 && (
              <div
                className="px-4 py-2.5 border-t text-center"
                style={{ borderColor: 'var(--border)' }}
              >
                <p className="text-[12px]" style={{ color: 'var(--text-tertiary)' }}>
                  {notifications.length} notification{notifications.length !== 1 ? 's' : ''}
                </p>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default NotificationBell;
