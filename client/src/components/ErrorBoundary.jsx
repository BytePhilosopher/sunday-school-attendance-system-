import { Component } from 'react';

// Shows a friendly screen instead of a blank page if something in the UI crashes.
export default class ErrorBoundary extends Component {
  state = { error: null };

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error(error, info.componentStack);
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="crash">
        <h1>ችግር ተፈጥሯል</h1>
        <p>ያልተጠበቀ ስህተት ተከስቷል። ገጹን እንደገና ይጫኑ፤ ችግሩ ከቀጠለ ለአስተዳዳሪው ያሳውቁ።</p>
        <button className="btn btn-primary" onClick={() => window.location.reload()}>
          ገጹን እንደገና ጫን
        </button>
      </div>
    );
  }
}
