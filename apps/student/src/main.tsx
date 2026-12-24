import { ToastProvider } from "@lms/ui";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App.js";
import { text } from "./lib/messages.js";
import { SessionProvider } from "./lib/session.js";
import "@lms/ui/styles.css";
import "./styles.css";

const root = document.getElementById("root");
if (!root) throw new Error("Root element #root not found");

createRoot(root).render(
  <StrictMode>
    <ToastProvider closeLabel={text.common.close}>
      <SessionProvider>
        <App />
      </SessionProvider>
    </ToastProvider>
  </StrictMode>,
);
