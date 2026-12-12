import { Legal } from "@/components/gp/legal";

export const metadata = { title: "Privacy · GrindPal", description: "What GrindPal stores, why, who can see it, and how to download or delete it." };

export default function Privacy() {
  return (
    <Legal title="Privacy" updated="12 December 2026" lede="GrindPal is a study app for secondary students, made for the GlenTech Summit I AI Hackathon. We keep as little as we can, and you can take it all with you or delete it at any time.">
      <h2>The short version</h2>
      <ul>
        <li>We store your study data so the app works: subjects, homework, exams, notes, flashcards, test scores and study time.</li>
        <li>Photos and voice recordings are read and then thrown away. We don&apos;t keep them.</li>
        <li>We don&apos;t sell data, show ads or use tracking cookies.</li>
        <li>Parents and teachers see only totals, and only after you give them a code.</li>
        <li>Settings → Download my data gives you everything. Delete my account removes it all.</li>
      </ul>

      <h2>What we store</h2>
      <ul>
        <li><b>Account:</b> email address, display name, grade or level, and your time zone. If you sign in with Google, we get your email and name from Google, never your password.</li>
        <li><b>Study data you add:</b> subjects, timetable, syllabus chapters, homework, exams, notes, flashcards, goals and past-paper marks.</li>
        <li><b>Activity:</b> focus sessions (start, end, minutes), test scores and answers, flashcard reviews, points and rewards.</li>
        <li><b>AI answers:</b> saved so the same question isn&apos;t paid for twice, and so you can find them again in &quot;Saved by Pal&quot;.</li>
      </ul>

      <h2>Photos, screenshots and your voice</h2>
      <ul>
        <li>Diary pages, syllabus photos and class-chat screenshots are uploaded, read once by an AI model, and deleted straight after. Only the text you confirm is saved.</li>
        <li>When you use the mic, the recording goes to our server, is turned into text, and is not stored. If our server can&apos;t do it, your browser&apos;s own speech recognition may be used instead, which your browser maker handles.</li>
        <li>Please don&apos;t photograph faces, ID cards or anyone else&apos;s private messages.</li>
      </ul>

      <h2>Who processes data for us</h2>
      <ul>
        <li><b>Supabase</b> stores the database and handles sign-in. Every table is locked so you can only reach your own rows.</li>
        <li><b>Vercel</b> runs the website.</li>
        <li><b>AI providers</b> (through OpenRouter, Groq, Google Gemini, Cerebras, Mistral or GitHub Models) receive only what a feature needs: your question, note, photo or recording, plus a short study profile such as your level and subjects. They never get your email or password, and your browser never talks to them directly.</li>
      </ul>

      <h2>Who can see your data</h2>
      <ul>
        <li><b>You.</b></li>
        <li><b>A parent or teacher you link</b> with a one-time code sees totals only: study time, focus sessions, homework done, test dates, grades and chapter progress. Not your notes, diary text or chats with Pal. You can unlink them in Settings.</li>
        <li><b>Friends</b> see your points and study time, never your tasks, notes or marks.</li>
      </ul>

      <h2>Cookies</h2>
      <p>One sign-in cookie keeps you logged in. Your display settings (such as reduced motion, or Pal&apos;s tips switched off) are saved in your browser. No analytics or advertising cookies.</p>

      <h2>Students under 16</h2>
      <p>GrindPal is made for school students. If you&apos;re under 16, ask a parent or guardian before you sign up and show them this page. A parent can ask for their child&apos;s account to be deleted.</p>

      <h2>Your choices</h2>
      <ul>
        <li><b>See and download:</b> Settings → Download my data.</li>
        <li><b>Correct:</b> edit anything in the app.</li>
        <li><b>Delete:</b> Settings → Delete my account removes your account and everything in it.</li>
        <li><b>Turn things off:</b> skip photos and type instead, don&apos;t use the mic, and unlink parents or friends at any time.</li>
      </ul>

      <h2>Changes and contact</h2>
      <p>GrindPal is a student hackathon project. If this page changes, we&apos;ll update the date at the top. For questions, contact the GrindPal team through the GlenTech Summit organisers.</p>
    </Legal>
  );
}
