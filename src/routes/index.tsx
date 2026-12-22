import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { AuthPage } from "@/components/AuthPage";
import { useUser } from "@/lib/auth";
import { validateClassSearch } from "@/lib/classSearch";
import { accountHome } from "@/lib/accountAccess";
import { normalizeJoinCode, savePendingJoin } from "@/lib/invite";

export const Route = createFileRoute("/")({
  validateSearch: (search: Record<string, unknown>) => {
    const join = normalizeJoinCode(search["join"]);
    return { ...validateClassSearch(search), ...(join ? { join } : {}) };
  },
  head: () => ({ meta: [
    { title: "EduReport Ghana — School Management & GES SBA Report Cards" },
    { name: "description", content: "EduReport Ghana by JA EduTech Solutions (founded by Justice Atideku): offline-first school management, GES SBA assessments and A4 terminal report cards for KG 1 to Basic 9." },
    { property: "og:title", content: "EduReport Ghana by JA EduTech Solutions" },
    { property: "og:description", content: "Automated school report card generation, SBA scaling, and learner record management for Ghanaian educators. Developed by JA EduTech Solutions." },
    { property: "og:type", content: "website" },
    { property: "og:site_name", content: "JA EduTech Solutions" },
    { property: "og:url", content: "https://edureportghana.com" },
    { property: "og:image", content: "https://edureportghana.com/icon-512.png" },
    { property: "og:image:width", content: "512" },
    { property: "og:image:height", content: "512" },
    { property: "og:image:alt", content: "EduReport Ghana app icon" },
    { name: "twitter:card", content: "summary" },
    { name: "twitter:title", content: "EduReport Ghana - JA EduTech Solutions" },
    { name: "twitter:description", content: "Automated terminal reporting and SBA tools for Ghanaian basic schools by JA EduTech Solutions." },
    { name: "twitter:image", content: "https://edureportghana.com/icon-512.png" },
    { name: "author", content: "JA EduTech Solutions, Justice Atideku" },
  ], links: [{ rel: "canonical", href: "https://edureportghana.com/" }], scripts: [{ type: "application/ld+json", children: JSON.stringify({ "@context": "https://schema.org", "@graph": [
    { "@type": "Organization", "@id": "https://edureportghana.com/#organization", name: "JA EduTech Solutions", url: "https://edureportghana.com", logo: "https://edureportghana.com/logo.png", founder: { "@type": "Person", name: "Justice Atideku" }, sameAs: ["https://www.linkedin.com/company/ja-edutech-solutions"] },
    { "@type": "SoftwareApplication", name: "EduReport Ghana", url: "https://edureportghana.com/", image: "https://edureportghana.com/icon-512.png", applicationCategory: "EducationalApplication", operatingSystem: "Web, Android", description: "Automated school report card generation, SBA scaling, and learner record management for Ghanaian basic schools.", author: { "@id": "https://edureportghana.com/#organization" }, publisher: { "@id": "https://edureportghana.com/#organization" } },
  ] }) }] }),
  component: Welcome,
});

function Welcome() {
  const { user } = useUser();
  const search = Route.useSearch();
  const join = search.join;
  const navigate = useNavigate();
  // Remember an invite before leaving this page so sign-up, email verification and sign-in all keep it.
  useEffect(() => { if (join) savePendingJoin(join); }, [join]);
  useEffect(() => {
    if (!user) return;
    const { join: invite, ...rest } = search;
    if (invite) savePendingJoin(invite);
    void navigate({ to: accountHome, search: rest, replace: true });
  }, [user, navigate, search]);
  if (user) return <div role="status" className="flex min-h-screen items-center justify-center bg-background text-primary">Opening School Details…</div>;
  return <AuthPage inviteCode={join} />;
}