import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import { LookupPlayground } from "./LookupPlayground";

const rootElement = document.getElementById("root");

if (!rootElement) {
  throw new Error("Missing #root element, check lookup.html.");
}

createRoot(rootElement).render(
  <StrictMode>
    <LookupPlayground />
  </StrictMode>,
);
