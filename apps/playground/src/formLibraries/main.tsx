import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import { FormLibrariesPlayground } from "./FormLibrariesPlayground";

const rootElement = document.getElementById("root");

if (!rootElement) {
  throw new Error("Missing #root element, check form-libraries.html.");
}

createRoot(rootElement).render(
  <StrictMode>
    <FormLibrariesPlayground />
  </StrictMode>,
);
