/** Keeps a page that breaks from taking the whole game with it: the menu stays, and there is a way out. */
import { Component } from 'react';
import type { ReactNode } from 'react';
import { fill, it } from '../../i18n/it';
import { useStore } from '../store';

function BrokenPage({ error }: { error: string }) {
  const go = useStore((s) => s.go), screen = useStore((s) => s.screen);
  return (
    <div className="screen broken-page" role="alert" data-testid="broken-page">
      <h1>{it.app.brokenPage}</h1>
      <p>{it.app.brokenPageHelp}</p>
      <p className="broken-buttons">
        <button type="button" className="primary" onClick={() => history.back()}>{it.app.goBack}</button>
        {screen !== 'overview' && <button type="button" className="control" onClick={() => go('overview')}>{it.app.goHome}</button>}
      </p>
      <p className="quiet">{fill(it.app.crashDetail, { error })}</p>
    </div>
  );
}

interface Props { /** Which page it is: another gets another try. */ at: string; children: ReactNode }

class Guard extends Component<Props, { error: string | null }> {
  override state = { error: null };
  static getDerivedStateFromError(error: unknown) { return { error: error instanceof Error ? error.message : String(error) }; }
  override componentDidUpdate(before: Props) { if (before.at !== this.props.at && this.state.error !== null) this.setState({ error: null }); }
  override render() { return this.state.error === null ? this.props.children : <BrokenPage error={this.state.error} />; }
}

export function PageGuard({ children }: { children: ReactNode }) {
  const at = useStore(({ screen, params }) => `${screen} ${JSON.stringify(params)}`);
  return <Guard at={at}>{children}</Guard>;
}
