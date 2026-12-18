import styles from "../app/page.module.css";

export function McpConnection({ url }: { readonly url: string }) {
  const examples = [
    {
      title: "Codex",
      instructions: "Run in your terminal, then verify the connection.",
      code: `codex mcp add olcinaDocs --url ${url}\ncodex mcp list`,
    },
    {
      title: "Claude Code",
      instructions: "Use the Streamable HTTP transport.",
      code: `claude mcp add --transport http olcinaDocs ${url}\nclaude mcp list`,
    },
    {
      title: "Cursor",
      instructions:
        "Add to .cursor/mcp.json and enable the server in Cursor settings.",
      code: JSON.stringify({ mcpServers: { olcinaDocs: { url } } }, null, 2),
    },
    {
      title: "VS Code · GitHub Copilot",
      instructions:
        "Use MCP: Add Server, select HTTP and choose a scope, or add this to the workspace .mcp.json.",
      code: JSON.stringify(
        { mcpServers: { olcinaDocs: { type: "http", url, tools: ["*"] } } },
        null,
        2,
      ),
    },
  ];
  return (
    <section id="connect" className={styles.connect}>
      <h2>Connect your coding agent</h2>
      <p>
        Access setup guides and reference material directly through the Model
        Context Protocol.
      </p>
      <div className={styles.endpoint}>
        <span className={styles.indicator} aria-hidden="true" />
        <div>
          <span className={styles.label}>MCP endpoint · Streamable HTTP</span>
          <code>{url}</code>
        </div>
      </div>
      <div className={styles.connectionGrid}>
        {examples.map((example) => (
          <article className={styles.connectionCard} key={example.title}>
            <h3>{example.title}</h3>
            <p>{example.instructions}</p>
            <pre>
              <code>{example.code}</code>
            </pre>
          </article>
        ))}
      </div>
      <details className={styles.alternative}>
        <summary>VS Code editor-managed configuration</summary>
        <p>
          To use the editor-managed configuration, add this to .vscode/mcp.json.
        </p>
        <pre>
          <code>
            {JSON.stringify(
              { servers: { olcinaDocs: { type: "http", url } } },
              null,
              2,
            )}
          </code>
        </pre>
      </details>
      <p className={styles.note}>
        Try asking: “Using Olcina-IA documentation, how do I install the Codex
        harness?” The MCP provides guidance; apply the documented CLI commands
        in your project to install the harness.
      </p>
    </section>
  );
}
