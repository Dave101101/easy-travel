import { Component, type ReactNode } from 'react';
import { Container, ErrorState } from './ui';

export class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) {
    return { error };
  }
  componentDidCatch(error: Error) {
    console.error(error);
  }
  render() {
    if (this.state.error)
      return (
        <Container className="py-20">
          <ErrorState
            title="This page could not be displayed"
            message={`${this.state.error.message}. Other pages still work. Reloading usually fixes temporary problems.`}
            onRetry={() => {
              this.setState({ error: null });
              location.reload();
            }}
          />
        </Container>
      );
    return this.props.children;
  }
}
