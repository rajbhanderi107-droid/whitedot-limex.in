/* One page failing must not take the whole portal down with it. Without this
 * a single bad record blanked every screen; now the menu stays, the page says
 * what happened, and moving to another page clears it (keyed by the path). */
import { Component, type ErrorInfo, type ReactNode } from "react";
import { AlertTriangle, RotateCcw } from "lucide-react";

export class PageErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) { return { error }; }
  componentDidCatch(error: Error, info: ErrorInfo) { console.error("Portal page failed", error, info.componentStack); }
  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="wd-page wd-page-failed" role="alert" data-testid="page-failed">
        <AlertTriangle size={26} />
        <h1>This page could not open</h1>
        <p>Your saved work is safe. Try again, or use the menu to open another page.</p>
        <button type="button" className="wd-primary-btn" onClick={() => this.setState({ error: null })}><RotateCcw size={14} /> Try again</button>
        <button type="button" className="wd-ghost-btn" onClick={() => location.reload()}>Reload the portal</button>
        <small>{this.state.error.message}</small>
      </div>
    );
  }
}
