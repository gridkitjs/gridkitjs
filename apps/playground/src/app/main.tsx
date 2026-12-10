import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import { OrdersApp } from "./OrdersApp";

const rootElement = document.getElementById("root");

if (!rootElement) {
  throw new Error("Missing #root element, check app.html.");
}

createRoot(rootElement).render(
  <StrictMode>
    <OrdersApp />
  </StrictMode>,
);
