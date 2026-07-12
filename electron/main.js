import { join } from "node:path";
import { app, BrowserWindow, ipcMain, Menu } from "electron";

let mainWindow;

const __dirname = import.meta.dirname;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 400,
    height: 300,
    backgroundColor: "#000",
  });

  mainWindow.loadFile(join(__dirname, "./index.html"));
}

app.on("render-process-gone", (event, webContents, details) => {
  console.log("RENDERER GONE:", details.reason, details.exitCode);
});

app.on("child-process-gone", (event, details) => {
  console.log(
    "CHILD PROCESS GONE:",
    details.type,
    details.reason,
    details.exitCode,
  );
});

app.whenReady().then(() => {
  Menu.setApplicationMenu(null);
  createWindow();

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});
