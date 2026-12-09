import AppShell from "../../components/AppShell";
import LinguaFlow from "../../LinguaFlow";

export const instant = false;

export default async function LessonWorkspacePage({ params }: { params: Promise<{ lessonId: string }> }) {
  const { lessonId } = await params;
  return <AppShell><div className="learn-page"><LinguaFlow lessonId={lessonId} /></div></AppShell>;
}
