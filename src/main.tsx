import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import { browser, startAuth } from "./auth/start";
import { registerServiceWorker } from "./sw-register";
import "./styles.css";

const root = document.getElementById("root");
if (!root) throw new Error("index.html has no #root");
if (window.top !== window.self) {
  // A page that signs in is not shown inside another site's frame.
  root.textContent = "Open this page on its own, not inside another.";
} else {
  const auth = startAuth(browser());
  createRoot(root).render(
    <StrictMode>
      <App auth={auth} />
    </StrictMode>,
  );
  registerServiceWorker();
}
