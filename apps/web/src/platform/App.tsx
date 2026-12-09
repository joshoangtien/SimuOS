import { useEffect, useState } from 'react';
import { api, type User } from './api';
import AuthScreen from './AuthScreen';
import OsPicker from './OsPicker';
import OsHost from './OsHost';
import { OS_LIST } from './osRegistry';
import { enterImmersive } from './immersive';

type View = { name: 'loading' } | { name: 'auth' } | { name: 'picker' } | { name: 'os'; osId: string };

const osFromHash = () => {
  const m = /^#\/os\/([\w-]+)/.exec(location.hash);
  return m && OS_LIST.some((o) => o.id === m[1] && o.status === 'available') ? m[1] : null;
};

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [view, setView] = useState<View>({ name: 'loading' });

  useEffect(() => {
    api
      .get<{ user: User | null }>('/auth/me')
      .then(({ user }) => {
        setUser(user);
        const os = osFromHash();
        setView(user ? (os ? { name: 'os', osId: os } : { name: 'picker' }) : { name: 'auth' });
      })
      .catch(() => setView({ name: 'auth' }));
  }, []);

  useEffect(() => {
    const onHash = () => {
      if (!user) return;
      const os = osFromHash();
      setView(os ? { name: 'os', osId: os } : { name: 'picker' });
    };
    addEventListener('hashchange', onHash);
    return () => removeEventListener('hashchange', onHash);
  }, [user]);

  const go = (v: View) => {
    const hash = v.name === 'os' ? `#/os/${v.osId}` : '';
    if (location.hash !== hash) history.pushState(null, '', hash || location.pathname);
    setView(v);
  };

  if (view.name === 'loading') return <div className="pf-splash" />;
  if (view.name === 'auth' || !user)
    return (
      <AuthScreen
        onAuthed={(u) => {
          setUser(u);
          const os = osFromHash();
          go(os ? { name: 'os', osId: os } : { name: 'picker' });
        }}
      />
    );
  if (view.name === 'os') return <OsHost key={view.osId} osId={view.osId} user={user} onExit={() => go({ name: 'picker' })} />;
  return (
    <OsPicker
      user={user}
      onPick={(osId) => {
        void enterImmersive(); // inside the click: fullscreen needs a user gesture
        go({ name: 'os', osId });
      }}
      onLogout={async () => {
        await api.post('/auth/logout');
        setUser(null);
        go({ name: 'auth' });
      }}
    />
  );
}
