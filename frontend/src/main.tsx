import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Building, LayoutDashboard, SquareKanban, Tag, Users } from "lucide-react";
import { useEffect } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Link, Route, Routes, useLocation, useNavigationType } from "react-router";
import { PageHead } from "@/components/page";
import { type Section, Sidebar } from "@/components/sidebar";
import { TopBar } from "@/components/top-bar";
import { UserMenu } from "@/components/user-menu";
import { SignedIn } from "@/components/sign-in";
import { Toaster } from "@/components/ui/sonner";
import { ContactPage } from "@/crm/contacts/contact-page";
import { ContactsPage } from "@/crm/contacts/contacts-page";
import { DashboardPage } from "@/crm/dashboard/dashboard-page";
import { DealPage } from "@/crm/deals/deal-page";
import { DealsPage } from "@/crm/deals/deals-page";
import { OrganizationPage } from "@/crm/organizations/organization-page";
import { OrganizationsPage } from "@/crm/organizations/organizations-page";
import { PipelinePage } from "@/crm/pipeline/pipeline-page";
import { SearchBox } from "@/crm/search/search-box";
import { useSignIn } from "@/lib/auth";
import { followDevice } from "@/lib/mode";
import "@/styles.css";

const sections: Section[] = [
  { name: "Dashboard", path: "/", icon: LayoutDashboard },
  { name: "Organizations", path: "/organizations", icon: Building },
  { name: "Contacts", path: "/contacts", icon: Users },
  { name: "Deals", path: "/deals", icon: Tag },
  { name: "Pipeline", path: "/pipeline", icon: SquareKanban },
];

// "always", so a lost connection shows its message rather than waiting quietly for the connection to return.
const client = new QueryClient({ defaultOptions: { queries: { networkMode: "always", retry: 1 } } });

// While System is chosen, the page follows the device's light or dark setting as it changes.
followDevice();

function SignedInMenu() {
  const signedIn = useSignIn();
  return signedIn.state === "signed-in" && <UserMenu user={signedIn.user} />;
}

/** Opens each new page at its top. The browser itself handles going back. */
function StartAtTop() {
  const { pathname } = useLocation();
  const going = useNavigationType();
  useEffect(() => {
    if (going !== "POP") window.scrollTo(0, 0);
  }, [pathname, going]);
  return null;
}

function NotFound() {
  return (
    <>
      <PageHead title="Page not found" />
      <Link to="/" className="text-cerulean-text hover:underline">
        Go to the dashboard
      </Link>
    </>
  );
}

createRoot(document.getElementById("root")!).render(
  <QueryClientProvider client={client}>
    {/* Without transitions, the search box keeps up with typing while the web address holds its text. */}
    <BrowserRouter useTransitions={false}>
      <SignedIn>
        <StartAtTop />
        <div className="grid grid-cols-[224px_minmax(0,1fr)]">
          <Sidebar sections={sections} />
          <main className="min-w-0 px-8 pb-10">
            <TopBar search={<SearchBox />} menu={<SignedInMenu />} />
            <Routes>
              <Route path="/" element={<DashboardPage />} />
              <Route path="/organizations" element={<OrganizationsPage />} />
              <Route path="/organizations/:id" element={<OrganizationPage />} />
              <Route path="/contacts" element={<ContactsPage />} />
              <Route path="/contacts/:id" element={<ContactPage />} />
              <Route path="/deals" element={<DealsPage />} />
              <Route path="/deals/:id" element={<DealPage />} />
              <Route path="/pipeline" element={<PipelinePage />} />
              <Route path="*" element={<NotFound />} />
            </Routes>
          </main>
        </div>
      </SignedIn>
      <Toaster />
    </BrowserRouter>
  </QueryClientProvider>,
);
