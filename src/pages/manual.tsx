import fs from "fs";
import path from "path";
import Link from "next/link";
import type { GetStaticProps } from "next";
import ReactMarkdown from "react-markdown";

type ManualProps = {
  content: string;
};

export const getStaticProps: GetStaticProps<ManualProps> = async () => {
  const mdPath = path.join(process.cwd(), "docs", "USER_MANUAL.md");
  const content = fs.readFileSync(mdPath, "utf8");
  return { props: { content } };
};

export default function Manual({ content }: ManualProps) {
  return (
    <main className="page manual-page">
      <nav className="manual-nav">
        <Link href="/">← Back to MiMEP</Link>
      </nav>
      <article className="manual-prose card">
        <ReactMarkdown>{content}</ReactMarkdown>
      </article>
    </main>
  );
}
