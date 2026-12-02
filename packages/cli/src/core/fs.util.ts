import fs from "node:fs";

export function isExistingFile(filePath: string): boolean {
  try {
    return fs.existsSync(filePath) && fs.statSync(filePath).isFile();
  } catch {
    return false;
  }
}

export function isExistingDirectory(dirPath: string): boolean {
  try {
    return fs.existsSync(dirPath) && fs.statSync(dirPath).isDirectory();
  } catch {
    return false;
  }
}

export function readTextIfFile(filePath: string): string | undefined {
  if (!isExistingFile(filePath)) {
    return undefined;
  }
  try {
    return fs.readFileSync(filePath, "utf8");
  } catch {
    return undefined;
  }
}
