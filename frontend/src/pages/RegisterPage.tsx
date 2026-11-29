import AuthLayout from "../layouts/AuthLayout";
import AuthForm from "../components/AuthForm";
import FormHeading from "../components/FormHeading";
import { useMemora } from "../state/MemoraContext";

export default function RegisterPage() {
  const { t } = useMemora();
  return (
    <AuthLayout>
      <FormHeading
        eyebrow={t("A LITTLE SPACE FOR WHAT MATTERS", "مساحة صغيرة لما يهم")}
        heading={t("Make room for memories.", "اترك مساحة للذكريات.")}
        description={t(
          "Some things are worth keeping for later.",
          "بعض الأشياء تستحق أن نحتفظ بها للمستقبل.",
        )}
      />
      <AuthForm mode="register" />
    </AuthLayout>
  );
}
