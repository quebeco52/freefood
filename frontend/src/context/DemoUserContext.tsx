import {
  createContext,
  useContext,
  useState,
  type ReactNode,
} from 'react';
import {
  DEMO_USERS,
  getDemoUser,
  getStoredUserId,
  setStoredUserId,
  type DemoUser,
} from '../demoUsers';

type DemoUserContextValue = {
  user: DemoUser;
  users: typeof DEMO_USERS;
  setUserId: (id: number) => void;
};

const DemoUserContext = createContext<DemoUserContextValue | null>(null);

export function DemoUserProvider({ children }: { children: ReactNode }) {
  const [userId, setUserIdState] = useState(getStoredUserId);

  const setUserId = (id: number) => {
    setStoredUserId(id);
    setUserIdState(id);
  };

  return (
    <DemoUserContext.Provider
      value={{ user: getDemoUser(userId), users: DEMO_USERS, setUserId }}
    >
      {children}
    </DemoUserContext.Provider>
  );
}

export function useDemoUser() {
  const ctx = useContext(DemoUserContext);
  if (!ctx) throw new Error('useDemoUser must be used within DemoUserProvider');
  return ctx;
}
