import { createRoot } from "react-dom/client";
import "./index.css";
import App from "./App";

// No StrictMode: the WebGL engine owns a single canvas/context and a single
// requestAnimationFrame loop, so double-mounting would create two renderers.
createRoot(document.getElementById("root")!).render(<App />);
