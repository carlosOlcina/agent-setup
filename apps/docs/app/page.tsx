import Link from "next/link";
import { connection } from "next/server";
import { guides } from "../lib/catalog.ts";
import { getMcpUrl, resolvePublicOrigin } from "../lib/mcp-origin.ts";
import { McpConnection } from "../components/mcp-connection";
import styles from "./page.module.css";

export default async function Home() {
  await connection();
  const url = getMcpUrl(resolvePublicOrigin());
  const core = guides.filter((guide) => !guide.id.startsWith("platform-"));
  const platforms = guides.filter((guide) => guide.id.startsWith("platform-"));
  return (
    <main className={styles.container}>
      <section className={styles.hero}>
        <div>
          <p className={styles.eyebrow}>Documentation</p>
          <h1>
            Build with a<br />
            structured workflow.
          </h1>
          <p className={styles.lead}>
            Configure your coding agents with Olcina-IA&apos;s Spec Driven
            Development harness. Explore installation guides, CLI commands and
            platform-specific setup.
          </p>
          <div className={styles.actions}>
            <Link href="/guides/getting-started" className={styles.primary}>
              Get started <span aria-hidden="true">→</span>
            </Link>
            <a href="#connect" className={styles.secondary}>
              Connect MCP
            </a>
          </div>
        </div>
        <div className={styles.terminal}>
          <div className={styles.terminalHeader}>
            <span>Terminal</span>
            <span>Node.js ≥ 24</span>
          </div>
          <pre>
            <code>
              <span className={styles.prompt}>$ </span>npx @carlos-olcina/ia
              init{"\n\n"}
              <span className={styles.prompt}>$ </span>npx @carlos-olcina/ia
              validate
            </code>
          </pre>
          <p>Initialize your project and validate its SDD configuration.</p>
        </div>
      </section>
      <section className={styles.section} aria-labelledby="guides">
        <h2 id="guides">Explore the guides</h2>
        <div className={styles.guideGrid}>
          {core.map((guide) => (
            <Link
              className={styles.guideCard}
              key={guide.id}
              href={`/guides/${guide.id}`}
            >
              <h3>
                {guide.title} <span aria-hidden="true">↗</span>
              </h3>
              <p>{guide.summary}</p>
            </Link>
          ))}
        </div>
      </section>
      <section className={styles.section} aria-labelledby="platforms">
        <h2 id="platforms">Platform setup</h2>
        <p className={styles.sectionIntro}>
          Nine platform configurations covering ten coding-agent tools.
        </p>
        <div className={styles.platformGrid}>
          {platforms.map((guide) => (
            <Link
              className={styles.platformCard}
              key={guide.id}
              href={`/guides/${guide.id}`}
            >
              <span>{guide.title}</span>
              <span aria-hidden="true">↗</span>
            </Link>
          ))}
        </div>
      </section>
      <McpConnection url={url} />
    </main>
  );
}
