import { MemoraProvider, useMemora } from "./state/MemoraContext";
import AppLayout from "./layouts/AppLayout";
import LoginPage from "./pages/LoginPage";
import RegisterPage from "./pages/RegisterPage";
import CapsulesPage from "./pages/CapsulesPage";
import CapsuleDetailsPage from "./pages/CapsuleDetailsPage";
import InvitationsPage from "./pages/InvitationsPage";
import SettingsPage from "./pages/SettingsPage";
import VerifyEmailPage from "./pages/VerifyEmailPage";
import ResetPasswordPage from "./pages/ResetPasswordPage";
import ForgotPasswordPage from "./pages/ForgotPasswordPage";
import CapsuleDialogs from "./components/CapsuleDialogs";
import Toast from "./components/Toast";

function MemoraApp() {
  const { ar, lang, auth, authLoading, page, capsule, emailLink } = useMemora();
  return (
    <div className="app" dir={ar ? "rtl" : "ltr"} lang={lang}>
      {emailLink ? (
        emailLink.type === "verify-email" ? (
          <VerifyEmailPage token={emailLink.token} />
        ) : (
          <ResetPasswordPage token={emailLink.token} />
        )
      ) : authLoading ? (
        <div>Loading...</div>
      ) : auth === "login" ? (
        <LoginPage />
      ) : auth === "register" ? (
        <RegisterPage />
      ) : auth === "forgot" ? (
        <ForgotPasswordPage />
      ) : (
        <AppLayout>
          {page === "capsules" && (capsule ? <CapsuleDetailsPage /> : <CapsulesPage />)}
          {page === "invitations" && <InvitationsPage />}
          {page === "settings" && <SettingsPage />}
        </AppLayout>
      )}
      <CapsuleDialogs />
      <Toast />
    </div>
  );
}

export default function App() {
  return (
    <MemoraProvider>
      <MemoraApp />
    </MemoraProvider>
  );
}
