// Starts a window: finds the empty spot in index.html and draws the app there, or the picker.
// src-tauri/tauri.conf.json opens the picker's window at #picker.
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import { Picker } from "./Picker";

const root = document.getElementById("root");
if (!root) throw new Error("index.html has no #root element");

createRoot(root).render(
  <StrictMode>{window.location.hash === "#picker" ? <Picker /> : <App />}</StrictMode>,
);
