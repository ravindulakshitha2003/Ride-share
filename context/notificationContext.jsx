import { createContext, useContext } from 'react';
import useAuth from '../hooks/useAuth';
import { useNotifications as useNotificationFeed } from '../hooks/useNotifications';

const NotificationContext = createContext(null);

export function NotificationProvider({ children }) {
  const { user } = useAuth();
  const feed = useNotificationFeed(user?.id ?? user?._id);

  return (
    <NotificationContext.Provider value={feed}>
      {children}
    </NotificationContext.Provider>
  );
}

export function useNotifications() {
  const context = useContext(NotificationContext);
  if (!context) throw new Error('useNotifications must be used inside NotificationProvider');
  return context;
}
