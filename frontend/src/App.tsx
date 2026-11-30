import { MemoraProvider, useMemora } from "./state/MemoraContext";
import AppLayout from "./layouts/AppLayout";
import LoginPage from "./pages/LoginPage";
import RegisterPage from "./pages/RegisterPage";
import CapsulesPage from "./pages/CapsulesPage";
import CapsuleDetailsPage from "./pages/CapsuleDetailsPage";
import InvitationsPage from "./pages/InvitationsPage";
import SettingsPage from "./pages/SettingsPage";
import EmailLinkPage from "./pages/EmailLinkPage";
import CapsuleDialogs from "./components/CapsuleDialogs";
import Toast from "./components/Toast";

function MemoraApp() {
  const { ar, lang, auth, authLoading, page, capsule, emailLink } = useMemora();
  return (
    <div className="app" dir={ar ? "rtl" : "ltr"} lang={lang}>
      {emailLink ? (
        <EmailLinkPage />
      ) : authLoading ? (
        <div>Loading...</div>
      ) : auth === "login" ? (
        <LoginPage />
      ) : auth === "register" ? (
        <RegisterPage />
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
