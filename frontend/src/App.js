import "@/App.css";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { Toaster } from "@/components/ui/sonner";
import HomePage from "@/pages/HomePage";
import EventFormPage from "@/pages/EventFormPage";
import EventDashboard from "@/pages/EventDashboard";
import InvitationPage from "@/pages/InvitationPage";
import PublicCreatePage from "@/pages/PublicCreatePage";

function App() {
  return (
    <div className="App grain-bg min-h-screen">
      <Toaster position="top-center" richColors />
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/create" element={<PublicCreatePage />} />
          <Route path="/create/:accessToken" element={<PublicCreatePage />} />
          <Route path="/event/new" element={<EventFormPage />} />
          <Route path="/event/:eventSlug/edit" element={<EventFormPage />} />
          <Route path="/event/:eventSlug" element={<EventDashboard />} />
          <Route path="/invitation/:uniqueLink" element={<InvitationPage />} />
        </Routes>
      </BrowserRouter>
    </div>
  );
}

export default App;
