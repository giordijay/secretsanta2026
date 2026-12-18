import { useCallback, useEffect, useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import Container from '@mui/material/Container';
import { AssignmentCard } from './components/AssignmentCard';
import { DrawPage } from './components/DrawPage';
import { LoginForm } from './components/LoginForm';
import { Snow } from './components/Snow';
import { getSession, logout, type Person, type Session } from './api';

type State =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'anonymous' }
  | { status: 'loggedIn'; session: Session };

export default function App() {
  const [state, setState] = useState<State>({ status: 'loading' });

  const loadSession = useCallback(() => {
    setState({ status: 'loading' });
    getSession()
      .then((session) => setState(session ? { status: 'loggedIn', session } : { status: 'anonymous' }))
      .catch((e: Error) => setState({ status: 'error', message: e.message }));
  }, []);

  useEffect(loadSession, [loadSession]);

  async function handleLogout() {
    try {
      await logout();
    } finally {
      setState({ status: 'anonymous' });
    }
  }

  return (
    <Box
      sx={{
        minHeight: '100dvh',
        display: 'flex',
        alignItems: 'center',
        py: 4,
        background: 'radial-gradient(ellipse at top, #1f5c3f 0%, #0f2f22 60%, #08190f 100%)',
        position: 'relative',
        overflow: 'hidden',
      }}
    >
      <Snow />
      <Container maxWidth="xs" sx={{ position: 'relative', zIndex: 1 }}>
        {state.status === 'loading' && (
          <Box display="flex" justifyContent="center">
            <CircularProgress sx={{ color: 'common.white' }} aria-label="Caricamento" />
          </Box>
        )}
        {state.status === 'error' && (
          <Alert
            severity="error"
            action={
              <Button color="inherit" size="small" onClick={loadSession}>
                Riprova
              </Button>
            }
          >
            {state.message}
          </Alert>
        )}
        {state.status === 'anonymous' && (
          <LoginForm onLogin={(session) => setState({ status: 'loggedIn', session })} />
        )}
        {state.status === 'loggedIn' && !state.session.receiver && (
          <DrawPage key={state.session.me.id} onLogout={handleLogout} />
        )}
        {state.status === 'loggedIn' && state.session.receiver && (
          <AssignmentCard
            key={state.session.me.id}
            giver={state.session.me as Person}
            receiver={state.session.receiver}
            onLogout={handleLogout}
          />
        )}
      </Container>
    </Box>
  );
}
