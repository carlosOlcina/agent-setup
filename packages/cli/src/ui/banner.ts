import pc from "picocolors";
import { PACKAGE_NAME, PACKAGE_VERSION } from "../const/index.js";

export type Colorizer = ReturnType<typeof pc.createColors>;

export function createColorizer(enabled = true): Colorizer {
  return pc.createColors(enabled);
}

export function formatBanner(options?: { readonly color?: boolean }): string {
  const c = createColorizer(options?.color ?? true);
  const badge = c.bgCyan(c.black(` ${PACKAGE_NAME} `));
  const version = c.dim(`v${PACKAGE_VERSION} (provisional)`);
  const tagline = c.cyan("Multi-Platform SDD Harness CLI");
  return `${badge} ${version} ${c.dim("—")} ${tagline}`;
}
