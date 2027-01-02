import { createFileRoute, Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/terms")({
  head: () => ({ meta: [
    { title: "Terms & Conditions — EduReport Ghana" },
    { name: "description", content: "The simple rules for using EduReport Ghana: accounts, school records, licences, payments and refunds." },
    { property: "og:title", content: "Terms & Conditions — EduReport Ghana" },
    { property: "og:description", content: "Plain-English terms for teachers and schools using EduReport Ghana, including the refund rule." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
    { property: "og:url", content: "https://edureportghana.com/terms" },
  ], links: [{ rel: "canonical", href: "https://edureportghana.com/terms" }] }),
  component: TermsPage,
});

const h2 = "text-lg font-bold";
const list = "mt-2 list-disc space-y-1 pl-5";
const mail = <a href="mailto:support@edureportghana.com" className="break-words font-semibold text-primary underline">support@edureportghana.com</a>;

function TermsPage() {
  return <div className="min-h-screen bg-background">
    <header className="border-b border-border bg-primary text-primary-foreground"><div className="mx-auto flex max-w-3xl items-center gap-3 px-5 py-5"><img src="/icon-192.png" alt="EduReport logo" width={48} height={48} className="rounded-md" /><p className="font-display text-lg font-bold">EduReport Ghana</p></div></header>
    <main className="mx-auto max-w-3xl px-5 py-8"><h1 className="text-3xl font-bold">Terms &amp; Conditions</h1><p className="mt-2 text-sm text-muted-foreground">Last updated: 2 January 2027</p>
      <p className="mt-6 text-base leading-relaxed">Welcome to EduReport Ghana. By creating an account or using the app, you agree to these terms. If you do not agree, please do not use the app.</p>
      <div className="mt-8 space-y-7 text-base leading-relaxed">
        <section><h2 className={h2}>1. Who runs EduReport Ghana</h2><p className="mt-2">EduReport Ghana is provided by JA EduTech Solutions, South Tongu, Ghana. Support email: {mail}. Phone / WhatsApp: 0530887628.</p></section>
        <section><h2 className={h2}>2. Who can use the app</h2><p className="mt-2">EduReport Ghana is made for teachers, headteachers and authorised school staff. It is not for learners or children to create their own accounts.</p></section>
        <section><h2 className={h2}>3. Your account</h2><ul className={list}>
          <li>Keep your email and password private. You are responsible for what happens under your account.</li>
          <li>Use correct details when creating your account or setting up a school.</li>
          <li>Sign out when using a shared phone or computer.</li>
        </ul></section>
        <section><h2 className={h2}>4. School records and permissions</h2><ul className={list}>
          <li>Your school owns its learner and school records.</li>
          <li>If you enter learner details, you confirm that you have your school's permission to do so.</li>
          <li>The headteacher manages the school's staff list, including inviting teachers, assigning classes and removing teachers who no longer work at the school.</li>
          <li>A removed teacher cannot rejoin the school unless the headteacher or EduReport support adds them back.</li>
        </ul></section>
        <section><h2 className={h2}>5. Devices, photos and backups</h2><ul className={list}>
          <li>Working records are saved on your device and, when connected to School Cloud, shared with your school's authorised members.</li>
          <li>Learner photos, school logos, signatures and stamps stay on your device only.</li>
          <li>EduReport keeps automatic rolling backups of School Cloud records to help protect against accidental loss. Schools should also download their own backups and look after printed reports.</li>
        </ul></section>
        <section><h2 className={h2}>6. Licences, printing and payments</h2><ul className={list}>
          <li>EduReport offers 1-term and 1-year (3-term) School Cloud licences for printing and saving reports.</li>
          <li>A 1-term licence prints and saves reports until its expiry date and is locked to the first term you print in.</li>
          <li>A 1-year licence prints and saves reports across the terms of that period until its expiry date.</li>
          <li>When a licence expires you can still view your records, but printing and saving are locked until the licence is renewed.</li>
          <li>Payments, including mobile money, are handled by Paystack. EduReport checks each payment reference before a licence is activated.</li>
        </ul></section>
        <section><h2 className={h2}>7. Refunds</h2><ul className={list}>
          <li>A payment is refunded only if you were charged more than once (a duplicate payment), or if a payment went through but the licence failed to activate.</li>
          <li>Once a licence is properly activated, the payment is not refundable.</li>
          <li>For a duplicate payment or failed activation, contact {mail} or 0530887628 with your payment details. Once checked and confirmed, refunds are processed within 3 working days.</li>
        </ul></section>
        <section><h2 className={h2}>8. Rules for using the app</h2><p className="mt-2">Please do not:</p><ul className={list}>
          <li>Share school invite codes with people outside your staff.</li>
          <li>Try to open another school's records.</li>
          <li>Try to get around licence checks, payments or security features.</li>
          <li>Upload harmful content or use the app for anything unlawful.</li>
        </ul><p className="mt-2">We may suspend or limit accounts that break these rules.</p></section>
        <section><h2 className={h2}>9. Practice questions and study materials</h2><p className="mt-2">Revision quizzes and Q&amp;A packs in EduReport are original practice materials made for learning. They are not official WAEC examination papers.</p></section>
        <section><h2 className={h2}>10. Availability and responsibility</h2><ul className={list}>
          <li>We work hard to keep EduReport Ghana running smoothly, but we cannot promise that it will never be interrupted.</li>
          <li>We are not responsible for records lost because a device was damaged, stolen or had its browser storage cleared, or because of files users shared outside the app.</li>
          <li>Where the law allows, our responsibility is limited to the amount paid for your current licence.</li>
        </ul></section>
        <section><h2 className={h2}>11. Changes to these terms</h2><p className="mt-2">We may update these terms as EduReport Ghana grows. When we do, we will change the date at the top of this page. Continuing to use the app means you accept the updated terms.</p></section>
        <section><h2 className={h2}>12. Law and contact</h2><p className="mt-2">These terms are governed by the laws of Ghana. For any question about them, email {mail}, call or WhatsApp 0530887628, or visit www.edureportghana.com. How we handle information is explained in the <Link to="/privacy" className="font-semibold text-primary underline">Privacy Policy</Link>.</p></section>
      </div><Button asChild variant="outline" className="mt-8"><Link to="/auth">Back to EduReport</Link></Button>
    </main>
  </div>;
}
