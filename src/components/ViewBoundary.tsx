import { Component, type ReactNode } from "react";
import { TriangleAlert } from "lucide-react";
import { State } from "./ui";

/** One view failing to render says so, in place, instead of blanking the page. */
export class ViewBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state: { error: Error | null } = { error: null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  render() {
    if (this.state.error) {
      return (
        <State icon={<TriangleAlert size={22} />} tone="error" title="This screen could not be shown">
          <p>{this.state.error.message}</p>
          <p className="muted small">The other screens still work. Reload the page to try this one again.</p>
        </State>
      );
    }
    return this.props.children;
  }
}
