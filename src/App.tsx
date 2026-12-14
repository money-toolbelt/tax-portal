export function App() {
  return (
    <main className="page">
      <h1>Tax portal</h1>
      <p>
        A tax workspace that runs in your browser. You sign in with Google, the page reads your own tax data from your
        own Google Drive, and the estimate is computed here, in the page. There is no server: these are fixed files, and
        your data goes only between your browser and Google.
      </p>
      <p>
        It is being built. The plan is in{" "}
        <a href="https://github.com/money-toolbelt/tax-portal/blob/main/docs/plan.md">docs/plan.md</a>.
      </p>
      <Footer />
    </main>
  );
}

export function Footer() {
  return (
    <footer className="foot">
      <a href="privacy.html">Privacy policy</a> · <a href="https://github.com/money-toolbelt/tax-portal">Source</a>
    </footer>
  );
}
