import Link from "next/link";
import type { Guide } from "../lib/interfaces/guide.interface.ts";
import { DOCS_PATH } from "../lib/const/index.ts";
import styles from "../app/page.module.css";

export function GuideArticle({ guide }: { readonly guide: Guide }) {
  return (
    <article className={styles.guideArticle}>
      <Link href="/" className={styles.back}>
        ← All documentation
      </Link>
      <h1>{guide.title}</h1>
      <p className={styles.lead}>{guide.summary}</p>
      {guide.sections.map((section) => (
        <section key={section.heading}>
          <h2>{section.heading}</h2>
          {section.blocks.map((block) => {
            switch (block.type) {
              case "paragraph":
                return <p key={block.text}>{block.text}</p>;
              case "code":
                return (
                  <pre key={block.text}>
                    <code>{block.text}</code>
                  </pre>
                );
              case "link":
                return (
                  <Link
                    key={block.href}
                    href={block.href.slice(DOCS_PATH.length)}
                    className={styles.textLink}
                  >
                    {block.label} →
                  </Link>
                );
            }
          })}
        </section>
      ))}
    </article>
  );
}
