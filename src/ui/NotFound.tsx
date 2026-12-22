import { Button } from "./Button.tsx";
import { Page } from "./Page.tsx";

export function NotFound() {
  return (
    <Page title="Page not found">
      <div className="stack">
        <h1 className="title">This page does not exist.</h1>
        <p>The link may be mistyped, or the page may have been deleted.</p>
        <Button to="/">Go to the start</Button>
      </div>
    </Page>
  );
}
