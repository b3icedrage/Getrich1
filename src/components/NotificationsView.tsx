import React from 'react';

export interface AppNotification {
  id: string;
  bookingId: string;
  type: string;
  title: string;
  message: string;
  read: boolean;
  createdAt: string;
}

interface NotificationsViewProps {
  notifications: AppNotification[];
  onOpenBooking: () => void;
  onMarkRead: (notificationId: string) => Promise<void>;
}

export function NotificationsView({
  notifications,
  onOpenBooking,
  onMarkRead,
}: NotificationsViewProps) {
  return (
    <section className="max-w-[900px] mx-auto px-6 py-10 space-y-6">
      <div className="border-b border-zinc-200 pb-5">
        <h1 className="text-3xl font-bold tracking-tight text-zinc-950">Notifications</h1>
        <p className="text-sm text-zinc-600 mt-1">Booking requests, seller replies and important payment updates.</p>
      </div>
      {notifications.length === 0 ? (
        <div className="rounded-xl border border-zinc-200 bg-white p-10 text-center">
          <h2 className="font-semibold text-zinc-950">You're all caught up</h2>
          <p className="mt-1 text-sm text-zinc-600">New booking activity will appear here.</p>
        </div>
      ) : (
        <div className="divide-y divide-zinc-100 overflow-hidden rounded-xl border border-zinc-200 bg-white">
          {notifications.map((item) => (
            <article key={item.id} className={`flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between ${item.read ? 'bg-white' : 'bg-blue-50/50'}`}>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  {!item.read && <span className="h-2 w-2 rounded-full bg-blue-600" aria-label="Unread" />}
                  <h2 className="text-sm font-semibold text-zinc-950">{item.title}</h2>
                </div>
                <p className="mt-1 text-sm text-zinc-600">{item.message}</p>
                <time className="mt-1 block text-xs text-zinc-400" dateTime={item.createdAt}>
                  {new Date(item.createdAt).toLocaleString()}
                </time>
              </div>
              <div className="flex shrink-0 gap-2">
                {!item.read && (
                  <button type="button" onClick={() => void onMarkRead(item.id)} className="rounded-md border border-zinc-200 px-3 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-50">
                    Mark read
                  </button>
                )}
                <button type="button" onClick={onOpenBooking} className="rounded-md bg-zinc-900 px-3 py-2 text-xs font-medium text-white hover:bg-zinc-700">
                  View bookings
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
