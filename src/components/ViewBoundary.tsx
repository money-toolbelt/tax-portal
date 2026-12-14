import { Component, type ReactNode } from "react";
import { Notice } from "./ui";

/** One view failing to render says so, in place, instead of blanking the page. */
export class ViewBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state: { error: Error | null } = { error: null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  render() {
    if (this.state.error) {
      return (
        <Notice title="This view could not be shown">
          <p>{this.state.error.message}</p>
          <p className="muted small">The other views still work. Reload the page to try this one again.</p>
        </Notice>
      );
    }
    return this.props.children;
  }
}
