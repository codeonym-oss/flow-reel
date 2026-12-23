import "@fontsource-variable/instrument-sans/wdth.css";
import "@fontsource/jetbrains-mono/latin-400.css";
import "@fontsource/jetbrains-mono/latin-500.css";
import "./studio.css";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./app.tsx";
import { applyStoredTheme } from "./theme.ts";

applyStoredTheme();

createRoot(document.getElementById("app")!).render(<StrictMode><App /></StrictMode>);
