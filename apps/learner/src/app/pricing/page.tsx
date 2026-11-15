import PublicShell from "../../components/PublicShell";
import PricingPlans from "../../components/PricingPlans";

export const metadata = {
  title: "Pricing",
  description:
    "Cohort Learn access plans in GHS, paid by mobile money or card, with free access that never expires.",
};

export default function Pricing() {
  return (
    <PublicShell>
      <PricingPlans />
    </PublicShell>
  );
}
