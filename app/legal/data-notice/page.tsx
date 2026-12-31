import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Data Handling Notice | NexTradeFinX",
  description: "Pre-release explanation of how the current NexTradeFinX preview handles practice data and AI prompts."
};

export default function DataNoticePage() {
  return (
    <main className="legalPage">
      <a href="/" className="legalBack">← NexTradeFinX home</a>
      <p className="legalEyebrow">NEXTRADEFINX · PRE-RELEASE NOTICE</p>
      <h1>Data handling notice</h1>
      <p className="legalLead">This notice explains the limited data handling visible in the current preview. It is not a final customer privacy policy.</p>

      <section>
        <h2>Practice journal</h2>
        <p>The current NexSim practice journal is saved in your browser's local storage. It is not synchronised to a server, does not create a verified customer account, and can be edited or lost if browser storage is changed or cleared. Avoid using a shared or public device for private practice notes.</p>
      </section>
      <section>
        <h2>NexAI prompts</h2>
        <p>When the NexAI endpoint is available, the question and selected language are sent to the configured AI model gateway to generate a response. The application requests a provider setting that disallows prompt training. This setting does not, by itself, establish the provider's complete retention, security, location or subprocessors terms; those must be reviewed before customer launch.</p>
      </section>
      <section>
        <h2>Abuse and usage tagging</h2>
        <p>The current server code derives a short hash from request IP metadata for AI usage tagging. It does not put the raw IP address in the explicit AI user-tag field. Hosting, network and AI service providers may separately process connection metadata under their own policies. The current request limiter is best-effort per runtime and is not a shared, account-level quota system.</p>
      </section>
      <section>
        <h2>Do not submit sensitive information</h2>
        <p>Do not enter passwords, one-time codes, bank details, identity numbers, broker credentials, account access tokens or other sensitive personal information into NexAI prompts or practice notes. The current preview is not commissioned for sensitive customer records.</p>
      </section>
      <section>
        <h2>Accounts, storage and launch readiness</h2>
        <p>Server-side customer accounts, cross-device synchronisation, the IZAKHONO-owned database connection, identity controls, retention schedules, deletion workflows and a complete processor inventory have not yet been commissioned. Do not treat this preview as a production financial account or store customer data in it.</p>
      </section>
      <p className="legalFootnote">Before commercial launch, IZAKHONO AFRICA (PTY) LTD must approve a complete privacy policy, lawful processing basis, retention schedule, data-subject request process, security controls and processor agreements for the jurisdictions served.</p>
    </main>
  );
}
