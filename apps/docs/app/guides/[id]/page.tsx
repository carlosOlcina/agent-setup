import { notFound } from "next/navigation";
import { GuideArticle } from "../../../components/guide-article";
import { getGuide, guides } from "../../../lib/catalog.ts";

interface GuidePageProps {
  readonly params: Promise<{ id: string }>;
}

export function generateStaticParams() {
  return guides.map(({ id }) => ({ id }));
}

export async function generateMetadata({ params }: GuidePageProps) {
  const guide = getGuide((await params).id);
  if (!guide) return {};
  return { title: guide.title, description: guide.summary };
}

export default async function GuidePage({ params }: GuidePageProps) {
  const guide = getGuide((await params).id);
  if (!guide) notFound();
  return (
    <main>
      <GuideArticle guide={guide} />
    </main>
  );
}
