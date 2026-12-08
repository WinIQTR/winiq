import { AdminMembersManager } from "@/components/admin-members-manager";
import { AdminMetric, AdminPageHeader } from "@/components/admin-ui";
import { PageShell } from "@/components/page-shell";
import { requireAdmin } from "@/lib/auth-session";
import { prisma } from "@/lib/prisma";
import { getMembershipPaymentSettings } from "@/lib/membership-payment-settings";

export default async function AdminMembersPage() {
  await requireAdmin();
  const paymentSettings = getMembershipPaymentSettings();
  const [members, upgradeRequests, prices] = await Promise.all([prisma.appUser.findMany({
    where: { role: "MEMBER" },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      name: true,
      email: true,
      plan: true,
      status: true,
      membershipEndsAt: true,
      createdAt: true,
      _count: { select: { sessions: true } },
    },
  }), prisma.membershipUpgradeRequest.findMany({
    where: { status: { in: ["PENDING", "CONTACTED"] } },
    orderBy: { createdAt: "asc" },
    select: {
      id: true,
      currentPlan: true,
      requestedPlan: true,
      status: true,
      memberNote: true,
      createdAt: true,
      user: { select: { name: true, email: true } },
    },
  }), prisma.membershipPlanPrice.findMany({ orderBy: { plan: "asc" } })]);

  return (
    <PageShell>
      <AdminPageHeader
        eyebrow="MEMBERSHIP CONTROL"
        title="Üye yönetimi"
        subtitle="Kullanıcı erişimleri, paketler ve oturumlar tek merkezden yönetilir."
        actions={[
          {
            href: "/admin/members/preview?plan=BASIC",
            label: "Üye arayüzlerini kontrol et",
          },
        ]}
        metric={
          <AdminMetric
            value={members.length}
            label={`${upgradeRequests.length} yükseltme bekliyor`}
            tone={upgradeRequests.length > 0 ? "warn" : "accent"}
          />
        }
      >
        <span className="mode-badge">ADMIN ONLY</span>
      </AdminPageHeader>
      <AdminMembersManager members={members.map((member) => ({
        id: member.id,
        name: member.name,
        email: member.email,
        plan: member.plan,
        status: member.status,
        membershipEndsAt: member.membershipEndsAt?.toISOString() ?? null,
        createdAt: member.createdAt.toISOString(),
        sessionCount: member._count.sessions,
      }))} upgradeRequests={upgradeRequests.map((request) => ({
        id: request.id,
        userName: request.user.name,
        userEmail: request.user.email,
        currentPlan: request.currentPlan,
        requestedPlan: request.requestedPlan,
        status: request.status,
        memberNote: request.memberNote,
        createdAt: request.createdAt.toISOString(),
      }))} prices={prices.map((price) => ({
        plan: price.plan,
        priceTry: price.priceTryCents / 100,
        priceEur: price.priceEurCents / 100,
      }))} paymentSettings={paymentSettings} />
    </PageShell>
  );
}
