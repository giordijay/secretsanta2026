import { render, screen, waitForElementToBeRemoved, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from './App';
import { resetFake } from './test/fakeApi';

vi.mock('./api', () => import('./test/fakeApi'));

beforeEach(() => resetFake());

async function doLogin(username: string, password: string) {
  const user = userEvent.setup();
  await user.type(await screen.findByLabelText(/username/i), username);
  await user.type(screen.getByLabelText(/^password/i), password);
  await user.click(screen.getByRole('button', { name: /entra/i }));
  return user;
}

async function openDialog(user: ReturnType<typeof userEvent.setup>, name: RegExp) {
  await user.click(screen.getByRole('button', { name }));
  const dialog = screen.getByRole('dialog');
  await within(dialog).findByRole('list');
  return dialog;
}

describe('App', () => {
  it('login → scopri → nome giusto → esci', async () => {
    render(<App />);
    const user = await doLogin('Tony', 'padre');

    expect(await screen.findByRole('heading', { name: /ciao antonio/i })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /scopri/i }));
    expect(screen.getByTestId('receiver-name')).toHaveTextContent('Luca');

    await user.click(screen.getByRole('button', { name: /esci/i }));
    expect(await screen.findByRole('button', { name: /entra/i })).toBeInTheDocument();
  });

  it('mostra errore con credenziali sbagliate', async () => {
    render(<App />);
    await doLogin('admin', 'sbagliata');
    expect(await screen.findByRole('alert')).toHaveTextContent(/non corretti/i);
  });

  it('username senza distinzione di maiuscole', async () => {
    render(<App />);
    await doLogin('  TONY ', 'padre');
    expect(await screen.findByRole('heading', { name: /ciao antonio/i })).toBeInTheDocument();
  });

  it('cliccando sul sorteggiato mostra la sua lista, in sola lettura', async () => {
    render(<App />);
    const user = await doLogin('Tony', 'padre');
    await screen.findByRole('heading', { name: /ciao antonio/i });
    expect(screen.queryByRole('button', { name: /lista dei desideri di luca/i })).toBeNull();

    await user.click(screen.getByRole('button', { name: /scopri/i }));
    const dialog = await openDialog(user, /lista dei desideri di luca/i);

    expect(within(dialog).getByText('Tastiera meccanica')).toBeInTheDocument();
    expect(within(dialog).queryByLabelText(/nuovo desiderio/i)).toBeNull();
    expect(within(dialog).queryByRole('button', { name: /cancella/i })).toBeNull();
  });

  it('nella propria lista si aggiunge e si cancella un desiderio, visibile a chi regala', async () => {
    render(<App />);
    const user = await doLogin('admin', 'admin');
    await screen.findByRole('heading', { name: /ciao luca/i });

    let dialog = await openDialog(user, /apri la mia lista/i);
    await user.type(within(dialog).getByLabelText(/nuovo desiderio/i), 'Sciarpa rossa{Enter}');
    expect(await within(dialog).findByText('Sciarpa rossa')).toBeInTheDocument();

    await user.click(within(dialog).getByRole('button', { name: 'Cancella Tastiera meccanica' }));
    expect(within(dialog).queryByText('Tastiera meccanica')).toBeNull();

    await user.click(within(dialog).getByRole('button', { name: /chiudi/i }));
    await waitForElementToBeRemoved(() => screen.queryByRole('dialog'));
    await user.click(screen.getByRole('button', { name: /esci/i }));

    // Antonio regala a Luca e vede la lista aggiornata
    await doLogin('Tony', 'padre');
    await screen.findByRole('heading', { name: /ciao antonio/i });
    await user.click(screen.getByRole('button', { name: /scopri/i }));
    dialog = await openDialog(user, /lista dei desideri di luca/i);
    expect(within(dialog).getByText('Sciarpa rossa')).toBeInTheDocument();
    expect(within(dialog).queryByText('Tastiera meccanica')).toBeNull();
  });

  it('ripristina la sessione esistente all\'avvio', async () => {
    resetFake('rosa');
    render(<App />);
    expect(await screen.findByRole('heading', { name: /ciao rosa/i })).toBeInTheDocument();
  });

  describe('sorteggio', () => {
    it('mostra uno alla volta chi consegna, poi i saluti, e permette di cancellare l\'ordine', async () => {
      render(<App />);
      const user = await doLogin('sorteggio', 'sorteggio');

      await user.click(await screen.findByRole('button', { name: /lancia il sorteggio/i }));
      const names: string[] = [];
      for (let i = 0; i < 4; i++) {
        await user.click(await screen.findByRole('button', { name: /scopri/i }));
        names.push(screen.getByTestId('giver-name').textContent!);
        // non deve mai comparire a chi va consegnato il regalo
        expect(screen.queryByText(/a chi/i, { selector: '[data-testid]' })).toBeNull();
        await user.click(screen.getByRole('button', { name: i === 3 ? /fine/i : /avanti/i }));
      }
      expect(names).toEqual(['Rosa', 'Antonio', 'Ilaria', 'Luca']);

      expect(await screen.findByRole('heading', { name: /buone feste/i })).toBeInTheDocument();
      await user.click(screen.getByRole('button', { name: /cancella l'ordine/i }));
      expect(await screen.findByRole('button', { name: /lancia il sorteggio/i })).toBeInTheDocument();
    });

    it('rientrando l\'ordine è lo stesso finché non viene cancellato', async () => {
      render(<App />);
      const user = await doLogin('sorteggio', 'sorteggio');
      await user.click(await screen.findByRole('button', { name: /lancia il sorteggio/i }));
      await user.click(screen.getByRole('button', { name: /scopri/i }));
      const first = screen.getByTestId('giver-name').textContent;
      await user.click(screen.getByRole('button', { name: /esci/i }));

      await doLogin('sorteggio', 'sorteggio');
      await user.click(await screen.findByRole('button', { name: /lancia il sorteggio/i }));
      await user.click(screen.getByRole('button', { name: /scopri/i }));
      expect(screen.getByTestId('giver-name')).toHaveTextContent(first!);
    });
  });
});
