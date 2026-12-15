import Link from "next/link";
import { Legal } from "@/components/gp/legal";

export const metadata = { title: "Terms · GrindPal", description: "The simple rules for using GrindPal." };

export default function Terms() {
  return (
    <Legal title="Terms of use" updated="12 December 2026" lede="The simple rules for using GrindPal. By making an account you agree to them.">
      <h2>What GrindPal is</h2>
      <p>A free study space made by students for the GlenTech Summit I AI Hackathon. It&apos;s a demo project, so features may change, break or be switched off, and we can&apos;t promise it will always be available.</p>

      <h2>AI can make mistakes</h2>
      <ul>
        <li>Quizzes, summaries, plans, diary reading and Pal&apos;s answers can be wrong. Every live AI answer is labelled.</li>
        <li>Check anything important with your teacher, textbook or official syllabus. Don&apos;t rely on GrindPal for exam dates or marks without checking.</li>
        <li>Study and well-being tips are general. GrindPal doesn&apos;t give medical advice. If you&apos;re struggling, talk to a trusted adult.</li>
      </ul>

      <h2>Using it fairly</h2>
      <ul>
        <li>Use GrindPal to learn, not to hand in AI-written work as your own. Follow your school&apos;s rules on AI.</li>
        <li>Only upload things you&apos;re allowed to share: no one else&apos;s private messages, photos of people, or copyrighted papers you don&apos;t have access to.</li>
        <li>Don&apos;t try to break the app, get into other accounts, or use up the AI allowance on purpose.</li>
        <li>Be kind to friends you connect with.</li>
      </ul>

      <h2>Your account</h2>
      <ul>
        <li>Keep your password to yourself. If you&apos;re under 16, ask a parent or guardian first.</li>
        <li>Your notes and study data stay yours. You can download or delete them at any time (see <Link href="/privacy">Privacy</Link>).</li>
        <li>Each account has a daily AI allowance so the free service stays fair for everyone.</li>
        <li>We may suspend accounts that break these rules.</li>
      </ul>

      <h2>No guarantees</h2>
      <p>GrindPal is provided as it is, without warranties. As far as the law allows, the team isn&apos;t responsible for lost data, missed deadlines or exam results. Keep your own copy of anything important.</p>

      <h2>Credits</h2>
      <p>Open-source parts and assets we didn&apos;t make are credited on <Link href="/about">How it works &amp; AI</Link>.</p>
    </Legal>
  );
}
