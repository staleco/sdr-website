import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import styles from "./LegalDocument.module.css";

interface Section {
  id: string;
  heading: string;
  paragraphs: string[];
}

// Legal copy uses a title, a summary and named sections of plain paragraphs.
// Only allowlisted contact addresses become links. Never render HTML from the document.
function readDocument(source: string) {
  const [title, summary, ...blocks] = source.trim().split(/\r?\n\s*\r?\n/);
  if (!title?.startsWith("# ") || !summary) throw new Error("Missing legal document header");

  const sections: Section[] = [];
  for (const block of blocks) {
    if (block.startsWith("## ")) {
      const heading = block.slice(3);
      const id = heading.toLowerCase().replace(/[^a-z0-9]+/g, "-");
      sections.push({ id, heading, paragraphs: [] });
    } else {
      const section = sections.at(-1);
      if (!section) throw new Error("Missing legal section heading");
      section.paragraphs.push(block);
    }
  }
  return { title: title.slice(2), summary, sections };
}

function paragraphText(text: string) {
  return text.split(/\b((?:support|hello)@sdr\.staleco\.com)\b/g).map((part, index) =>
    index % 2 === 0 ? (
      part
    ) : (
      <a href={`mailto:${part}`} key={part}>
        {part}
      </a>
    ),
  );
}

function Contents({ sections }: { sections: Section[] }) {
  const links = sections.map(({ id, heading }) => (
    <a href={`#${id}`} key={id}>
      {heading}
    </a>
  ));
  return (
    <nav aria-label="On this page" className={styles.contents}>
      <div className={styles.rail}>
        <strong>On this page</strong>
        {links}
      </div>
      <details className={styles.disclosure}>
        <summary>On this page</summary>
        {links}
      </details>
    </nav>
  );
}

export function LegalDocument({ source, children }: { source: string; children?: ReactNode }) {
  const { title, summary, sections } = readDocument(source);
  const split = title.lastIndexOf(" ");
  return (
    <article id="policy" className={styles.document}>
      <header>
        <h1>
          {title.slice(0, split)} <strong>{title.slice(split + 1)}</strong>
        </h1>
        <p>{summary}</p>
      </header>
      <nav aria-label="Legal" className={styles.policies}>
        <Link to="/privacy">Privacy</Link>
        <Link to="/terms">Terms</Link>
        <Link to="/cookies">Cookies</Link>
      </nav>
      <div className={styles.layout}>
        <Contents sections={sections} />
        <div className={styles.reading}>
          {children}
          {sections.map(({ id, heading, paragraphs }) => (
            <section key={id} aria-labelledby={id}>
              <h2 id={id}>{heading}</h2>
              {paragraphs.map((paragraph) => (
                <p key={paragraph}>{paragraphText(paragraph)}</p>
              ))}
            </section>
          ))}
        </div>
      </div>
      <footer>
        <Link to="/cookies">Cookie policy</Link>
        <a href="#policy">Back to top ↑</a>
      </footer>
    </article>
  );
}
